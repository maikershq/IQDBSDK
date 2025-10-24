import {pretty} from "./src/utils/json";
import {createInterface} from "readline/promises";
import {getCtx} from "./src/utils/anchorItems";
import {listRootTables,pushInstruction, readRowsByTable,readTableMeta} from "./src";

function buildRowPreview(row: any, idCol?: string, maxLen = 120): string {
    const idPart = idCol && row && row[idCol] != null ? `(${idCol}:${String(row[idCol])}) ` : "";

    let body = "";
    try {
        body = JSON.stringify(row);
    } catch {
        body = pretty(row);
    }
    body = body.replace(/\r?\n/g, " ").replace(/\s{2,}/g, " ").trim();
    if (body.length > maxLen) body = body.slice(0, maxLen - 3) + "...";
    return `${idPart}${body}`;
}
export function colorGreen(s: string): string {
    return `\x1b[32m${s}\x1b[0m`;
}
/**
 * Interactive selector for lists using Arrow keys
 * - returns: selected index (null if cancelled)
 */
async function selectFromListInteractive(options: string[], title = "Choose table (↑/↓, Enter):"): Promise<number | null> {
    if (!options || options.length === 0) return null;

    const stdin = process.stdin;
    const stdout = process.stdout;
    let idx = 0;
    let resolved = false;

    // title이 여러 줄일 수 있으므로 줄 수를 동적으로 계산
    const getTitleLines = (t: string) => t.replace(/\r\n/g, "\n").split("\n");
    let lastBlockLines = 0;
    let firstRender = true;

    const render = () => {
        const titleLines = getTitleLines(title);

        // 이전 블록만큼만 위로 올려서 라인 단위로 지우기
        if (!firstRender && lastBlockLines > 0) {
            stdout.write(`\x1b[${lastBlockLines}A`);
        }

        // 1) 제목: 줄 단위로 클리어 + 출력
        for (const line of titleLines) {
            stdout.write("\x1b[2K");
            stdout.write(line + "\n");
        }

        // 2) 옵션들
        for (let i = 0; i < options.length; i++) {
            const prefix = i === idx ? "> " : "  ";
            stdout.write("\x1b[2K");
            stdout.write(`${prefix}${options[i]}\n`);
        }

        // 3) 빈 줄 + 힌트
        stdout.write("\x1b[2K\n");
        stdout.write("\x1b[2KUse ↑/↓ to move, Enter to select, Ctrl+C to exit.\n");

        // 이번에 그린 블록 줄 수를 저장 (제목줄 + 옵션줄 + 공백 + 힌트)
        lastBlockLines = titleLines.length + options.length + 2;
        firstRender = false;
    };

    return await new Promise<number | null>((resolve) => {
        const onData = (key: Buffer) => {
            const s = key.toString("utf8");
            if (s === "\u0003") {
                // Ctrl+C
                cleanup();
                process.exit(0);
            } else if (s === "\r" || s === "\n") {
                // Enter
                const selected = idx;
                cleanup();
                resolve(selected);
            } else if (s === "\u001b[A") {
                // Up
                idx = (idx - 1 + options.length) % options.length;
                render();
            } else if (s === "\u001b[B") {
                // Down
                idx = (idx + 1) % options.length;
                render();
            }
        };

        const cleanup = () => {
            if (resolved) return;
            resolved = true;
            stdin.off("data", onData);
            try { stdin.setRawMode?.(false); } catch {}
            // 화면/커서 상태는 그대로 두기 (요청 사항)
            stdin.pause();
        };

        try { stdin.setRawMode?.(true); } catch {}
        stdin.resume();
        stdin.on("data", onData);
        render();
    });
}

async function selectRowTxFromRows(rows: any[], idCol?: string): Promise<{ txid: string; row: any } | null> {
    if (!rows || rows.length === 0) return null;
    const options = rows.map((r, i) => `[${i}] ${buildRowPreview(r, idCol)}`);
    const idx = await selectFromListInteractive(options, "Choose row (↑/↓, Enter):");
    if (idx == null || idx < 0 || idx >= rows.length) return null;
    const chosen = rows[idx];
    const txid = (chosen as any).__txSignature || null;
    if (!txid) {
        console.log("No tx signature attached for this row.");
        return null;
    }
    return { txid, row: chosen };
}
async function promptInput(question: string): Promise<string> {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    try {
        const ans = await rl.question(question);
        return ans ?? "";
    } finally {
        rl.close();
    }
}
//Terminal Function
function parseInputValue(input: string): any {
    const t = input.trim();
    if (t.length === 0) return "";
    if (/^(true|false)$/i.test(t)) return /^true$/i.test(t);
    if (/^null$/i.test(t)) return null;
    if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t);
    try {
        // JSON
        if ((t.startsWith("{") && t.endsWith("}")) || (t.startsWith("[") && t.endsWith("]"))) {
            return JSON.parse(t);
        }
    } catch {}
    return input;
}
async function editRowInteractive(baseRow: any, columns: string[], idCol?: string): Promise<any | null> {
    const editableCols = columns.filter(c => c); // 전부 허용
    let working = { ...(baseRow || {}) };
    while (true) {
        const opts = [...editableCols.map(c => `Edit: ${c} (current: ${JSON.stringify(working[c])})`), "Done (send update)", "Cancel"];
        const idx = await selectFromListInteractive(
            opts,
            `Current data: ${buildRowPreview(working, idCol, 200)}\nChoose the column you want to edit (↑/↓, Enter):`
        );
        if (idx == null) return null;
        if (idx === opts.length - 1) {
            // Cancel
            return null;
        }
        if (idx === opts.length - 2) {
            // Done
            return working;
        }
        const col = editableCols[idx];
        const ans = await promptInput(`New value for '${col}' (leave empty to keep current): `);
        if (ans.trim().length === 0) {
            // keep current
        } else {
            working[col] = parseInputValue(ans);
        }
    }
}
async function manageRowMenu(tableName: string, chosenRow: any, txid: string, idCol: string | undefined, columns: string[]) {
    console.log(`Selected row txid: ${txid}`);
    const menu = ["Update", "Delete", "Quit"];
    const idx = await selectFromListInteractive(menu, "Do you want to manage this?");
    if (idx == null) return;

    if (menu[idx] === "Update") {
        const updated = await editRowInteractive(chosenRow, columns, idCol);
        if (!updated) {
            console.log("Update canceled.");
            return;
        }
        // send instruction (before -> chosenRow, after -> updated)
        try {
            await pushInstruction(tableName, txid, JSON.stringify(chosenRow), JSON.stringify(updated));
            console.log("Update instruction sent.");
        } catch (e: any) {
            console.error("Failed to send update instruction:", e?.message || e);
        }
    } else if (menu[idx] === "Delete") {
        try {
            await pushInstruction(tableName, txid, JSON.stringify(chosenRow), "");
            console.log("Delete instruction sent.");
        } catch (e: any) {
            console.error("Failed to send delete instruction:", e?.message || e);
        }
    } else {
        // Quit
        console.log("Quit without changes.");
    }
}

export async function startReaders() {
    const {signerPk} = getCtx();
    console.log("== Read & Print ==");

    const tables = await listRootTables();
    if (!tables || tables.length === 0) {
        console.log("No tables found in root.");
        return;
    }

    const names = tables.map(t => t.name);
    const selIdx = await selectFromListInteractive(names, "Choose table (↑/↓, Enter):");
    if (selIdx == null || selIdx < 0 || selIdx >= names.length) {
        console.log("Invalid selection. Abort.");
        return;
    }
    const selectedName = names[selIdx];
    console.log(`\n== Read Rows for: ${selectedName} ==`);
    const rows = await readRowsByTable({

        idlPath: "./target/idl/idl.json",
        userPubkey: signerPk.toBase58(),
        tableName: selectedName,
        maxTx: 100,
    });
    const meta = await readTableMeta(selectedName);
    const idCol = meta.idCol;
    const extKeys = meta.extKeys || [];

    if (!rows || rows.length === 0) {
        console.log("(no rows)");
        return;
    }

    // Select a row → obtain txid + row
    const selection = await selectRowTxFromRows(rows, idCol);
    if (!selection) return;
    const { txid, row } = selection;

    // Run manage menu
    await manageRowMenu(selectedName, row, txid, idCol, meta.columns);


}
