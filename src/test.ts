import {sendAndConfirmTransaction, Connection, PublicKey, Transaction} from "@solana/web3.js";
import {IQDB} from "./IQDB";
import {writeRow, pushDbInstruction} from "./functions/writers/insertRow";
import {readRowsByTable, readTxRefPretty} from "./functions/readers/reader";

import {getProvider} from "./utils/anchorItems";
import {deriveSeedBytes} from "./utils/seed";
import {pdaRoot, pdaTable, pdaTxRef, pdaInstructionTable, pdaTargetTxRef} from "./provider/pda.provider";
import {BorshAccountsCoder} from "@coral-xyz/anchor";
import {loadIdlFromFile} from "./utils/idl";
import {toStr} from "./utils/bytes";
import {createInterface} from "readline/promises";
import process from "process";
import {asciiart} from "./asciiart";
import { tryParseJsonLoose } from "./utils/json";
import { createHash } from "crypto";

/**
 * Anchor account discriminator for Table: sha256("account:Table").slice(0,8)
 */
const TABLE_DISCRIMINATOR: Buffer = createHash("sha256")
    .update("account:Table")
    .digest()
    .subarray(0, 8);

/**
 * Check whether raw account data looks like a valid Table account
 */
function isValidTableAccountData(data?: Buffer | null): boolean {
    if (!data || data.length < 8) return false;
    const disc = data.subarray(0, 8);
    return disc.equals(TABLE_DISCRIMINATOR);
}


// Simple pretty util
function pretty(obj: any) {
    return JSON.stringify(obj, null, 2);
}

async function sendTx(connection: Connection, tx: Transaction, keypair: any) {
    return await sendAndConfirmTransaction(connection, tx, [keypair]);
}

/**
 * Collect internal context
 */
function getCtx() {
    const provider = getProvider();
    const {connection} = provider;
    const signer = provider.wallet;
    const keypair = (signer as any).payer;
    const signerPk: PublicKey = signer.publicKey;
    const rootPda = pdaRoot(signerPk);
    const txRefPda = pdaTxRef(signerPk);
    return {provider, connection, signer, keypair, signerPk, rootPda, txRefPda};
}

/**
 * 0) Initialize Root/TxRef: skip if already exists
 */
async function ensureRoot() {
    const {connection, signerPk, keypair, rootPda} = getCtx();
    console.log("== Ensure Root ==");
    const info = await connection.getAccountInfo(rootPda);
    if (info) {
        console.log(`Root exists. Skip init: ${rootPda.toBase58()}`);
        return;
    }
    const {initializeRoot} = await import("./functions/writers/initialize");
    const initTx = await initializeRoot(signerPk);
    const sig = await sendTx(connection, initTx, keypair);
    console.log("initialize_root tx:", sig);
}

/**
 * 1) Ensure table (single line usage): await ensureTable("IQTeams", ["name","gender"], "name")
 */
async function ensureTable(tableName: string, columns: string[], idCol: string) {
    const {connection, rootPda} = getCtx();
    console.log(`== Ensure Table: ${tableName} ==`);
    const seed = deriveSeedBytes(tableName);
    const tablePda = pdaTable(rootPda, seed);
    const info = await connection.getAccountInfo(tablePda);
    if (info) {
        console.log(`${tableName} already exists. Skip create.`);
        return;
    }
    const res = await IQDB.createTable(tableName, columns, idCol);
    console.log("createTable result:", {
        initialized: res.initialized,
        initSignature: res.initSignature,
        createSignature: res.createSignature,
        root: res.root.toBase58(),
        table: res.table.toBase58(),
    });
}

/**
 * 2) Ensure extension table (single line usage): await ensureExtTable("IQTeams","Zo","SNS", ["name","handle"], "name")
 * - After creating/confirming extension table, ensure extKey is included in the base table's ext_keys (add only if missing)
 */
async function ensureExtTable(base: string, rowId: string, extKey: string, columns: string[], idCol: string) {
    const { connection, rootPda } = getCtx();
    const extName = `${base}/${rowId}/${extKey}`;
    console.log(`== Ensure Ext Table: ${extName} ==`);
    const seed = deriveSeedBytes(extName);
    const tablePda = pdaTable(rootPda, seed);
    const info = await connection.getAccountInfo(tablePda);

    if (info) {
        console.log(`${extName} already exists. Skip create.`);
    } else {
        const res = await IQDB.createExtTable(base, rowId, extKey, columns, idCol);
        console.log("createExtTable result:", {
            initialized: res.initialized,
            initSignature: res.initSignature,
            createSignature: res.createSignature,
            root: res.root.toBase58(),
            table: res.table.toBase58(),
        });
    }

    // 부모 테이블의 ext_keys에 extKey 포함 보장
    try {
        const baseMeta = await readTableMeta(base);
        const baseColumns = baseMeta.columns;
        const baseIdCol = baseMeta.idCol || baseColumns[0] || idCol;
        const currentExt = baseMeta.extKeys || [];
        if (baseColumns.length === 0 || !baseIdCol) {
            console.log(`Skip updating base ext_keys: missing columns or id_col for '${base}'.`);
        } else if (!currentExt.includes(extKey)) {
            const updatedExt = [...currentExt, extKey];
            const upd = await IQDB.updateTableColumns(base, baseColumns, baseIdCol, updatedExt);
            console.log(`Updated '${base}' ext_keys -> [${updatedExt.join(", ")}] (sig: ${upd.signature})`);
        }
    } catch (e: any) {
        console.log(`Warning: failed to ensure base ext_keys for '${base}': ${e?.message || e}`);
    }

    return extName;
}

/**
 * 3) Write row (single line usage): await writeRowSimple("IQTeams", "{ name:'Zo', gender:'girl' }")
 */
async function writeRowSimple(tableName: string, rowJson: string) {
    const {connection, signerPk, keypair, rootPda, txRefPda} = getCtx();
    const seed = deriveSeedBytes(tableName);
    const tablePda = pdaTable(rootPda, seed);
    const tx = await writeRow(signerPk, rootPda, tablePda, txRefPda, tableName, rowJson);
    const sig = await sendTx(connection, tx, keypair);
    console.log(`${tableName} write_row tx:`, sig);
}

/**
 * Create payload for Update/Delete payload
 * - when afterStr is ('') means Delete → send contentJson as empty string ( empty string marked __delete process in reader)
 * - for update only check difference of before/after and create contentJson(JSON String)
 */
function buildInstructionPayload(beforeStr: string, afterStr: string): string {
    const trimmed = (afterStr ?? "").trim();
    if (trimmed.length === 0) {
        // delete
        return ""; // reader's parseInstructionContent process this with  __delete
    }
    const before = tryParseJsonLoose(beforeStr || "{}");
    const after = tryParseJsonLoose(afterStr || "{}");
    const payload: Record<string, any> = {};
    const keys = new Set<string>([...Object.keys(before || {}), ...Object.keys(after || {})]);
    for (const k of keys) {
        const bv = (before as any)?.[k];
        const av = (after as any)?.[k];
        if (JSON.stringify(bv) !== JSON.stringify(av)) {
            payload[k] = av;
        }
    }
    return JSON.stringify(payload);
}

/**
 * 3.5) Send database instruction one line
 * Examples:
 *  - Update: await pushInstructionSimple("CatFood", "<targetTxSig>", "{ name:'fish', price:300 }", "{ name:'fish', price:350 }")
 *  - Delete:     await pushInstructionSimple("CatFood", "<targetTxSig>", "{ name:'fish', price:300 }", "")
 */
async function pushInstructionSimple(tableName: string, targetTxSig: string, beforeStr: string, afterStr: string) {
    const { connection, signerPk, keypair, rootPda } = getCtx();
    const instructionTable = pdaInstructionTable(rootPda, deriveSeedBytes(tableName));
    const txRef = pdaTxRef(signerPk);
    const targetTxRef = pdaTargetTxRef(signerPk);

    const contentJson = buildInstructionPayload(beforeStr, afterStr);

    const tx = await pushDbInstruction(
        signerPk,
        rootPda,
        instructionTable,
        txRef,
        targetTxRef,
        tableName,
        targetTxSig,
        contentJson
    );
    const sig = await sendTx(connection, tx, keypair);
    console.log(`database_instruction (${contentJson ? "update" : "delete"}) tx:`, sig);
    return sig;
}

/**
 * 4) List root tables
 */
async function listRootTables(): Promise<{ name: string; seedHex: string }[]> {
    const {connection, signerPk, rootPda} = getCtx();
    const idl = loadIdlFromFile("./target/idl/idl.json");
    const coder = new BorshAccountsCoder(idl);
    const info = await connection.getAccountInfo(rootPda);
    if (!info) return [];
    const decoded: any = coder.decode("Root", info.data);
    const rawSeeds: any[] = decoded?.table_seeds ?? decoded?.tableSeeds ?? [];
    const out: { name: string; seedHex: string }[] = [];
    for (const raw of rawSeeds) {
        try {
            const seedBytes = new Uint8Array((raw?.data ?? raw) as any);
            const tablePda = pdaTable(rootPda, seedBytes);
            const tInfo = await connection.getAccountInfo(tablePda);
            if (!tInfo || !isValidTableAccountData(tInfo.data)) {
                // Not a valid Table account (possibly orphan/half-initialized); skip
                continue;
            }
            try {
                const tDec: any = coder.decode("Table", tInfo.data);
                const nm = toStr(tDec?.name ?? "");
                const seedHex = Buffer.from(seedBytes).toString("hex");
                out.push({name: nm || seedHex, seedHex});
            } catch (e: any) {
                // Guard against RangeError/invalid decode; skip this PDA
                // console.warn("Skip invalid Table PDA:", tablePda.toBase58(), e?.message || e);
                continue;
            }
        } catch {
            // skip
        }
    }
    return out;
}

/**
 * Read table meta (columns, id_col, ext_keys)
 * - decode columns
 * - fallback id_col to the first column if missing
 */
async function readTableMeta(tableName: string): Promise<{ idCol?: string; extKeys: string[]; columns: string[] }> {
    const { connection, rootPda } = getCtx();
    const idl = loadIdlFromFile("./target/idl/idl.json");
    const coder = new BorshAccountsCoder(idl);
    const seed = deriveSeedBytes(tableName);
    const tablePda = pdaTable(rootPda, seed);
    const info = await connection.getAccountInfo(tablePda);
    if (!info || !isValidTableAccountData(info.data)) {
        return { idCol: undefined, extKeys: [], columns: [] };
    }

    try {
        const dec: any = coder.decode("Table", info.data);
        const columns: string[] = Array.isArray(dec?.column_names)
            ? dec.column_names.map((v: any) => toStr(v)).filter(Boolean)
            : [];
        let idCol = dec?.id_col ? toStr(dec.id_col) : undefined;
        if ((!idCol || idCol.length === 0) && columns.length > 0) {
            idCol = columns[0];
        }
        const extKeys = Array.isArray(dec?.ext_keys)
            ? dec.ext_keys.map((v: any) => toStr(v)).filter(Boolean)
            : [];

        return { idCol, extKeys, columns };
    } catch (e: any) {
        // Guard decode failure: return empty meta
        // console.warn("readTableMeta: invalid Table data for", tablePda.toBase58(), e?.message || e);
        return { idCol: undefined, extKeys: [], columns: [] };
    }
}

/**
 * Query and print child (extension) tables
 */
async function printChildExtRowsIfAny(baseName: string, rowId: string, extKeys: string[]) {
    if (!extKeys || extKeys.length === 0) return;
    console.log(extKeys)
    const {signerPk} = getCtx();
    for (const ek of extKeys) {
        const extName = `${baseName}/${rowId}/${ek}`;
        const childRows = await readRowsByTable({
            idlPath: "./target/idl/idl.json",
            userPubkey: signerPk.toBase58(),
            tableName: extName,
            maxTx: 100,
        });

        if (childRows && childRows.length > 0) {
            console.log(`  - ${extName} (${childRows.length})`);
            for (const cr of childRows) {
                console.log("    ", pretty(cr));
            }
        }
    }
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



function colorGreen(s: string): string {
    return `\x1b[32m${s}\x1b[0m`;
}


/**
 * Create Row preview String
 *
 */
function buildRowPreview(row: any, idCol?: string, maxLen = 120): string {
    const idPart = idCol && row && row[idCol] != null ? `(${idCol}:${String(row[idCol])}) ` : "";
    // 한 줄 JSON 요약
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

/**
 * Row 리스트에서 선택 UI 표시 후 선택된 Row와 txid 반환
 * - readRowsByTable가 각 Row에 __txSignature를 부착했다고 가정
 */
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

/**
 * simple input prompt
 */
async function promptInput(question: string): Promise<string> {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    try {
        const ans = await rl.question(question);
        return ans ?? "";
    } finally {
        rl.close();
    }
}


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

/**
 * Row edit loop : select col → enter value → Done/Cancel
 */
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

/**
 * Picked menu (Update/Delete/Quit)
 */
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
            await pushInstructionSimple(tableName, txid, JSON.stringify(chosenRow), JSON.stringify(updated));
            console.log("Update instruction sent.");
        } catch (e: any) {
            console.error("Failed to send update instruction:", e?.message || e);
        }
    } else if (menu[idx] === "Delete") {
        try {
            await pushInstructionSimple(tableName, txid, JSON.stringify(chosenRow), "");
            console.log("Delete instruction sent.");
        } catch (e: any) {
            console.error("Failed to send delete instruction:", e?.message || e);
        }
    } else {
        // Quit
        console.log("Quit without changes.");
    }
}

async function startReaders() {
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

    // Uncomment to print child extension rows 
    // const rowId = idCol ? row?.[idCol] : undefined;
    // if (rowId != null) {
    //     await printChildExtRowsIfAny(selectedName, String(rowId), extKeys);
    // }
}

async function main() {
    // //  Example of init
    // run one by the wallet
    //
    // await console.log(colorGreen(asciiart));
    //  await ensureRoot();

   //  //  Example of make the table
   //  await ensureTable("IQTeamList", ["name", "gender"], "name");
   // //
   //  // Example of Write Row Data
   //   await writeRowSimple("IQTeamList", `{ name:'zo', gender:'girl' }`);
   //   await writeRowSimple("IQTeamList", `{ name:'g', gender:'guy' }`);
   //  await writeRowSimple("IQTeamList", `{ name:'0sum', gender:'guy' }`);
   //  await writeRowSimple("IQTeamList", `{ name:'spacebun', gender:'guy' }`);
   //
   // // // Example of Write ExtTable
   //  const extName = await ensureExtT   //  //  Example of make the table
    //    //  await ensureTable("IQTeamList", ["name", "gender"], "name");
    //    // //
    //    //  // Example of Write Row Data
    //    //   await writeRowSimple("IQTeamList", `{ name:'zo', gender:'girl' }`);
    //    //   await writeRowSimple("IQTeamList", `{ name:'g', gender:'guy' }`);
    //    //  await writeRowSimple("IQTeamList", `{ name:'0sum', gender:'guy' }`);
    //    //  await writeRowSimple("IQTeamList", `{ name:'spacebun', gender:'guy' }`);
    //    //
    //    // // // Example of Write ExtTable
    //    //  const extName = await ensureExtTable("IQTeamList", "zo", "phone", ["number"], "number");
    //    //  await writeRowSimple(extName, `{ number:'010-1234-5678' }`);
    //    //able("IQTeamList", "zo", "phone", ["number"], "number");
   //  await writeRowSimple(extName, `{ number:'010-1234-5678' }`);
   //


  // const targetTxSig = "3LmZN1g2JRgGbksjCzznrGaFRcdQ7NtHHMHfd591AcpKbJHY8jzE9XXU3CduYpT9GaKgrhq19jyeJnWbfMXZSY5R";
   // await pushInstructionSimple("CatFood", targetTxSig, `{ name:'apple', price:10 }`, `{ name:'apple', price:6900 }`); // Update
  // await pushInstructionSimple("CatFood", targetTxSig, `{ name:'fish', price:350 }`, ""); // Delete

    await startReaders();
}

main().catch((e) => {
    console.error(e);
    process.exit(1);
});