import * as anchor from "@coral-xyz/anchor";
import { BorshAccountsCoder, BorshInstructionCoder } from "@coral-xyz/anchor";
import { Connection, PublicKey, ConfirmedSignatureInfo } from "@solana/web3.js";
import { Buffer } from "buffer";

import { configs, constants } from "../../configs";
import { pdaRoot, pdaTable, pdaInstructionTable } from "../../provider/pda.provider";

// utils
import { loadIdlFromFile } from "../../utils/idl";
import { toStr, toU8 } from "../../utils/bytes";
import { makeAccountsCoder, makeIxCoder } from "../../utils/coders";
import { fetchAndDecode } from "../../utils/accounts";
import { Row, tryParseJsonLoose, pushRow } from "../../utils/json";
import { getSignaturesFor, decodeAllIxsFromTx } from "../../utils/solana-tx";
import { deriveSeedBytes, deriveSeedHex } from "../../utils/seed";
import {ExtTableInfo, ReadRowsWithExtResult, RowWithMeta} from "../types/types";

const toHex = (value: any) => Buffer.from(toU8(value)).toString("hex");

/* ---------------------- root / table reading ---------------------- */
export async function readRootAndTables(
    connection: Connection,
    coder: BorshAccountsCoder,
    user: PublicKey
) {
    const rootPda = pdaRoot(user);
    const root = await fetchAndDecode<any>(connection, coder, rootPda, "Root");
    const rawSeeds = root ? (root.table_seeds ?? root.tableSeeds ?? root.table_names ?? []) : [];
    const rawGlobalSeeds = root ? (root.global_table_seeds ?? root.globalTableSeeds ?? root.global_table_names ?? []) : [];
    const tableSeeds: string[] = rawSeeds.map((v: any) => toHex(v));
    const globalTableSeeds: string[] = rawGlobalSeeds.map((v: any) => toHex(v));
    return { tableSeeds, globalTableSeeds };
}

/* ---------------------- txref scan & instruction decode ---------------------- */
export async function collectRowsFromTxRef(
    connection: Connection,
    programId: PublicKey,
    ixCoder: BorshInstructionCoder,
    txRefPda: PublicKey,
    maxCount: number
): Promise<Record<string, Row[]>> {
    const programIdB58 = programId.toBase58();
    const sigs = await getSignaturesFor(txRefPda, connection, maxCount);
    const byTable: Record<string, Row[]> = {};

    for (const s of sigs) {
        const tx = await connection.getTransaction(s.signature, { maxSupportedTransactionVersion: 0 });
        if (!tx) continue;

        const decoded = decodeAllIxsFromTx(tx as any, programIdB58, ixCoder);
        for (const d of decoded) {
            try {
                if (d.name === "write_data") {
                    const tableName = toStr(d.data.table_name ?? d.data[1]);
                    const payloadStr = toStr(d.data.row_json_tx ?? d.data.rowJsonTx ?? d.data[2]);
                    const row = tryParseJsonLoose(payloadStr);
                    pushRow(byTable, tableName, row);
                } else if (d.name === "database_instruction") {
                    const tableName = toStr(d.data.table_name ?? d.data[1]);
                    const contentStr = toStr(d.data.contentJsonTx ?? d.data.content_json_tx ?? d.data[3]);
                    const row = tryParseJsonLoose(contentStr);
                    pushRow(byTable, tableName, row);
                }
            } catch {
                // ignore malformed
            }
        }
    }

    return byTable;
}

/* ---------------------- pretty print ---------------------- */
function printTables(
    titleOrder: string[],
    tablesMeta: Record<string, { columns: string[], tablePda: PublicKey, instPda: PublicKey | null }>,
    rowsByTable: Record<string, Row[]>,
    limitPerTable?: number
) {
    for (const t of titleOrder) {
        const meta = tablesMeta[t] || { columns: [], tablePda: null as any, instPda: null as any };
        const columns = meta.columns;
        const rows = rowsByTable[t] || [];

        console.log(`${t} { columns: ${JSON.stringify(columns)} }`);
        console.log(`L rows`);
        const max = limitPerTable ? Math.min(limitPerTable, rows.length) : rows.length;
        for (let i = 0; i < max; i++) {
            const r = rows[i];
            const pretty = Object.entries(r).map(([k, v]) => {
                if (typeof v === "string") return `${k}:'${v}'`;
                return `${k}:${JSON.stringify(v)}`;
            }).join(", ");
            console.log(`  { ${pretty} }`);
        }
    }
}

// Search rows for a table by scanning transactions on its table PDA (and instruction PDA if present)
export async function searchTableByName({
    idlPath,
    userPubkey,
    programIdStr,
    tableName,
    tableSeed,
    maxTx = 100
}: {
    idlPath: string;
    userPubkey: string;
    programIdStr?: string;
    tableName?: string;
    tableSeed?: string;
    maxTx?: number;
}) {
    if (!tableName && !tableSeed) {
        throw new Error("Either tableName or tableSeed must be provided");
    }
    const idl = loadIdlFromFile(idlPath);
    const accCoder = makeAccountsCoder(idl);
    const ixCoder = makeIxCoder(idl);
    const connection = new Connection(configs.network, "confirmed");

    const user = new PublicKey(userPubkey);
    const programId = new PublicKey(programIdStr || (constants?.iqDataBaseContractId ?? configs.programId));

    const seedHex = tableSeed ? deriveSeedHex(tableSeed) : deriveSeedHex(tableName!);
    const seedBytes = deriveSeedBytes(seedHex);

    const rootPda = pdaRoot(user);
    const tablePda = pdaTable(rootPda, seedBytes);
    const instPda = pdaInstructionTable(rootPda, seedBytes);

    const tableInfo = await connection.getAccountInfo(tablePda);
    if (!tableInfo) {
        throw new Error(`Table PDA not found for seed '${seedHex}': ${tablePda.toBase58()}`);
    }
    const instTableInfo = await connection.getAccountInfo(instPda);
    if (!instTableInfo) {
        throw new Error(`Instruction table PDA not found for seed '${seedHex}': ${instPda.toBase58()}`);
    }

    let columns: string[] = [];
    let idCol: string | undefined;
    let extKeys: string[] = [];
    let resolvedName = tableName ?? seedHex;
    try {
        const decoded = await fetchAndDecode<any>(connection, accCoder, tablePda, "Table");
        columns = decoded ? (decoded.column_names ?? []).map((v: any) => toStr(v)) : [];
        idCol = decoded?.id_col ? toStr(decoded.id_col) : undefined;
        extKeys = Array.isArray(decoded?.ext_keys) ? decoded.ext_keys.map((v: any) => toStr(v)) : [];
        if (decoded?.name) {
            const decodedName = toStr(decoded.name);
            if (decodedName) resolvedName = decodedName;
        }
    } catch {
        columns = [];
        idCol = undefined;
        extKeys = [];
    }

    const targets: PublicKey[] = [tablePda];
    const instruTargets: PublicKey[] = [...(instPda ? [instPda] : [])];
    const programIdB58 = programId.toBase58();

    interface sigContent {
        signature: string;
        content: any;
    }

    const sigContentRows: sigContent[] = [];

    const signatureLists = await Promise.all(targets.map(addr => getSignaturesFor(addr, connection, maxTx)));
    const sigMap = new Map<string, ConfirmedSignatureInfo>();
    for (const list of signatureLists) {
        for (const s of list) {
            if (!sigMap.has(s.signature)) sigMap.set(s.signature, s);
        }
    }
    const sigs = Array.from(sigMap.values()).sort((a, b) => (b.blockTime || 0) - (a.blockTime || 0)).slice(0, maxTx);

    const rows: Row[] = [];

    for (const s of sigs) {
        const tx = await connection.getTransaction(s.signature, { maxSupportedTransactionVersion: 0 });
        if (!tx) continue;
        const decoded = decodeAllIxsFromTx(tx as any, programIdB58, ixCoder);
        for (const d of decoded) {
            try {
                if (d.name === "write_data") {
                    const seedInIx = toHex(d.data.table_seed ?? d.data[0]);
                    if (seedInIx !== seedHex) continue;
                    const nameInIx = toStr(d.data.table_name ?? d.data[1]);
                    if (nameInIx) resolvedName = nameInIx;
                    const payloadStr = toStr(d.data.row_json_tx ?? d.data.rowJsonTx ?? d.data[2]);

                    const sigContentObj: sigContent = {
                        signature: s.signature,
                        content: tryParseJsonLoose(payloadStr)
                    };
                    sigContentRows.push(sigContentObj);

                    rows.push(tryParseJsonLoose(payloadStr));
                } else if (d.name === "database_instruction") {
                    const seedInIx = toHex(d.data.table_seed ?? d.data[0]);
                    if (seedInIx !== seedHex) continue;
                    const nameInIx = toStr(d.data.table_name ?? d.data[1]);
                    if (nameInIx) resolvedName = nameInIx;
                    const contentStr = toStr(d.data.contentJsonTx ?? d.data.content_json_tx ?? d.data[3]);
                    rows.push(tryParseJsonLoose(contentStr));
                }
            } catch {
                // skip decode errors for this tx
            }
        }
    }

    // handle instruction table rows
    interface instructionRow {
        signature: string;
        content: any;
    }
    const targetContent: instructionRow[] = [];

    const instruSignatureLists = await Promise.all(instruTargets.map(addr => getSignaturesFor(addr, connection, maxTx)));
    const instruSigMap = new Map<string, ConfirmedSignatureInfo>();
    for (const list of instruSignatureLists) {
        for (const s of list) {
            if (!instruSigMap.has(s.signature)) instruSigMap.set(s.signature, s);
        }
    }
    const instruSigs = Array.from(instruSigMap.values()).sort((a, b) => (b.blockTime || 0) - (a.blockTime || 0)).slice(0, maxTx);

    const instruRows: Row[] = [];

    for (const s of instruSigs) {
        const tx = await connection.getTransaction(s.signature, { maxSupportedTransactionVersion: 0 });
        if (!tx) continue;
        const decoded = decodeAllIxsFromTx(tx as any, programIdB58, ixCoder);
        for (const d of decoded) {
            try {
                if (d.name === "database_instruction") {
                    const seedInIx = toHex(d.data.table_seed ?? d.data[0]);
                    if (seedInIx !== seedHex) continue;
                    const nameInIx = toStr(d.data.table_name ?? d.data[1]);
                    if (nameInIx) resolvedName = nameInIx;
                    const contentStr = toStr(d.data.contentJsonTx ?? d.data.content_json_tx ?? d.data[3]);
                    const targetInIx = toStr(d.data.target_tx ?? d.data[2]);
                    const targetsRowsObj: instructionRow = {
                        signature: targetInIx,
                        content: tryParseJsonLoose(contentStr)
                    };
                    targetContent.push(targetsRowsObj);
                    instruRows.push(tryParseJsonLoose(contentStr));
                }
            } catch {
                // skip decode errors for this tx
            }
        }
    }

    return {
        tableName: resolvedName,
        tableSeed: seedHex,
        columns,
        idCol,
        extKeys,
        tablePda,
        instPda,
        rows,
        sigMap,
        instruSigMap,
        targets,
        instruTargets,
        instruRows,
        targetContent,
        sigContentRows
    };
}

export async function getTableColumns({
    idlPath,
    userPubkey,
    programIdStr,
    tableName,
    tableSeed,
    maxTx = 100
}: {
    idlPath: string;
    userPubkey: string;
    programIdStr?: string;
    tableName?: string;
    tableSeed?: string;
    maxTx?: number;
}) {
    if (!tableName && !tableSeed) {
        throw new Error("Either tableName or tableSeed must be provided");
    }
    const idl = loadIdlFromFile(idlPath);
    const accCoder = makeAccountsCoder(idl);
    const connection = new Connection(configs.network, "confirmed");

    const user = new PublicKey(userPubkey);

    const seedHex = tableSeed ? deriveSeedHex(tableSeed) : deriveSeedHex(tableName!);
    const seedBytes = deriveSeedBytes(seedHex);

    const rootPda = pdaRoot(user);
    const tablePda = pdaTable(rootPda, seedBytes);

    const tableInfo = await connection.getAccountInfo(tablePda);
    if (!tableInfo) {
        throw new Error(`Table PDA not found for seed '${seedHex}': ${tablePda.toBase58()}`);
    }

    let columns: string[] = [];
    let resolvedName = tableName ?? seedHex;
    try {
        const decoded = await fetchAndDecode<any>(connection, accCoder, tablePda, "Table");
        columns = decoded ? (decoded.column_names ?? []).map((v: any) => toStr(v)) : [];
        if (decoded?.name) {
            const decodedName = toStr(decoded.name);
            if (decodedName) resolvedName = decodedName;
        }
    } catch {
        columns = [];
    }

    return {
        tableName: resolvedName,
        tableSeed: seedHex,
        columns,
        tablePda
    };
}




export async function readRowsByTable({
    idlPath,
    userPubkey,
    programIdStr,
    tableName,
    maxTx = 100,
    perTableLimit,
}: {
    idlPath: string;
    userPubkey: string;
    programIdStr?: string;
    tableName: string;
    maxTx?: number;
    perTableLimit?: number;
}): Promise<Row[]> {
    const idl = loadIdlFromFile(idlPath);
    const ixCoder = makeIxCoder(idl);
    const connection = new Connection(configs.network, "confirmed");

    const user = new PublicKey(userPubkey);
    const programId = new PublicKey(programIdStr || (constants?.iqDataBaseContractId ?? configs.programId));

    const rootPda = pdaRoot(user);
    const tableSeedBytes = deriveSeedBytes(tableName);
    const targetSeedHex = Buffer.from(tableSeedBytes).toString("hex");
    const tablePda = pdaTable(rootPda, tableSeedBytes);
    const instPda = pdaInstructionTable(rootPda, tableSeedBytes);

    const lists = await Promise.all([tablePda, instPda].map((addr) => getSignaturesFor(addr, connection, maxTx)));
    const sigMap = new Map<string, ConfirmedSignatureInfo>();
    for (const list of lists) {
        for (const s of list) {
            if (!sigMap.has(s.signature)) sigMap.set(s.signature, s);
        }
    }
    const sigs = Array.from(sigMap.values())
        .sort((a, b) => (b.blockTime || 0) - (a.blockTime || 0))
        .slice(0, maxTx);

    const programIdB58 = programId.toBase58();
    type WriteRow = { signature: string; row: Row };
    const writeRows: WriteRow[] = [];
    const instructionMap = new Map<string, Row>();

    // 헬퍼: 배열 형태 입력을 컬럼-값 객체로 변환
    const entriesToRow = (entries: any[]): Row => {
        const out: Row = {};
        for (const entry of entries) {
            if (!entry || typeof entry !== "object") continue;
            const column =
                (entry as any).column ??
                (entry as any).col ??
                (entry as any).key ??
                (entry as any).name ??
                null;
            if (!column) continue;
            const data =
                (entry as any).data ??
                (entry as any).value ??
                (entry as any).val ??
                (entry as any).dataJson ??
                (entry as any).data_json ??
                null;
            out[String(column)] = data;
        }
        return out;
    };


    const parseInstructionContent = (raw: string): Row => {
        const input = raw ?? "";
        const trimmed = input.trim();
        if (!trimmed) return { __delete: true };
        if (/^\s*\[/.test(trimmed)) {
            try {
                const parsed = JSON.parse(trimmed);
                if (Array.isArray(parsed)) {
                    return entriesToRow(parsed);
                }
            } catch {
                // ignore
            }
        }
        const loose = tryParseJsonLoose(input);
        if (loose && typeof loose === "object") {
            if (Array.isArray((loose as any).updates)) return entriesToRow((loose as any).updates);
            if (Array.isArray((loose as any).rows)) return entriesToRow((loose as any).rows);
            if (Array.isArray((loose as any).data)) return entriesToRow((loose as any).data);
        }
        return loose;
    };

    const shouldDelete = (override: Row | undefined): boolean => {
        if (!override || typeof override !== "object") return false;
        const lower = (val: any) => (typeof val === "string" ? val.toLowerCase() : "");
        return (
            (override as any).delete === true ||
            (override as any).deleted === true ||
            (override as any).__delete === true ||
            lower((override as any).action) === "delete" ||
            lower((override as any).mode) === "delete" ||
            lower((override as any).op) === "delete" ||
            lower((override as any).type) === "delete" ||
            lower((override as any).status) === "deleted"
        );
    };

    // 트랜잭션 디코드
    for (const s of sigs) {
        const tx = await connection.getTransaction(s.signature, { maxSupportedTransactionVersion: 0 });
        if (!tx) continue;
        const decoded = decodeAllIxsFromTx(tx as any, programIdB58, ixCoder);
        for (const d of decoded) {
            try {
                if (d.name === "write_data" || d.name === "writeData") {
                    const seedHex = toHex(d.data.table_seed ?? d.data[0]);
                    if (seedHex !== targetSeedHex) continue;
                    const payloadStr = toStr(d.data.row_json_tx ?? d.data.rowJsonTx ?? d.data[2]);
                    writeRows.push({ signature: s.signature, row: tryParseJsonLoose(payloadStr) });
                } else if (d.name === "database_instruction" || d.name === "databaseInstruction") {
                    const seedHex = toHex(d.data.table_seed ?? d.data[0]);
                    if (seedHex !== targetSeedHex) continue;
                    const targetSig = toStr(d.data.target_tx ?? d.data[2] ?? d.data[1]);
                    if (!targetSig || instructionMap.has(targetSig)) continue;
                    const contentStr = toStr(d.data.content_json_tx ?? d.data.contentJsonTx ?? d.data[3]);
                    instructionMap.set(targetSig, parseInstructionContent(contentStr));
                }
            } catch {
                // skip decode errors
            }
        }
    }


    // 오버레이 병합 + 각 Row에 txid(__txSignature) 부착
    const attachHiddenMeta = (row: Row, signature: string): Row => {
        const clone: Row = row && typeof row === "object" ? { ...row } : ({} as Row);
        try {
            Object.defineProperty(clone, "__txSignature", {
                value: signature,
                enumerable: false,
                configurable: true,
                writable: false,
            });
        } catch {
            (clone as any).__txSignature = signature;
        }
        return clone;
    };

    const out: Row[] = [];
    for (const { signature, row } of writeRows) {
        const override = instructionMap.get(signature);
        if (!override) {
            out.push(attachHiddenMeta(row, signature));
            continue;
        }
        if (shouldDelete(override)) continue;

        const baseClone: Row = row && typeof row === "object" ? { ...row } : {};
        if (typeof override !== "object") {
            if (override != null) (baseClone as any).value = override;
            out.push(attachHiddenMeta(baseClone, signature));
            continue;
        }
        for (const [k, v] of Object.entries(override)) {
            if (v === undefined) {
                delete (baseClone as any)[k];
            } else {
                (baseClone as any)[k] = v;
            }
        }
        out.push(attachHiddenMeta(baseClone, signature));
    }

    return perTableLimit ? out.slice(0, perTableLimit) : out;
}


export async function readRowsByTableWithExt({
                                                 idlPath,
                                                 userPubkey,
                                                 programIdStr,
                                                 tableName,
                                                 maxTx = 100,
                                                 perTableLimit,
                                             }: {
    idlPath: string;
    userPubkey: string;
    programIdStr?: string;
    tableName: string;
    maxTx?: number;
    perTableLimit?: number;
}): Promise<ReadRowsWithExtResult> {
    // 1) Fetch metadata (idCol, extKeys)
    const s = await searchTableByName({
        idlPath,
        userPubkey,
        programIdStr,
        tableName,
        maxTx,
    });
    const resolvedName = s.tableName;          // Actual table name (use the readable name if available instead of hash)
    const idCol = s.idCol;
    const extKeys = Array.isArray(s.extKeys) ? s.extKeys : [];

    // 2) Read base rows
    const baseRows = await readRowsByTable({
        idlPath,
        userPubkey,
        programIdStr,
        tableName: resolvedName,
        maxTx,
        perTableLimit,
    });

    // 3) Build target list for extension tables: "<name>/<rowId>/<extKey>"
    const extTargets: Array<{ name: string; rowId: string; extKey: string }> = [];
    if (idCol && extKeys.length > 0) {
        for (const r of baseRows as RowWithMeta[]) {
            const rowIdVal = (r as any)?.[idCol];
            if (rowIdVal == null) continue;
            const rowIdStr = String(rowIdVal);
            for (const ek of extKeys) {
                extTargets.push({ name: `${resolvedName}/${rowIdStr}/${ek}`, rowId: rowIdStr, extKey: ek });
            }
        }
    }

    // 4) Read extension tables
    const extResults: ExtTableInfo[] = [];
    await Promise.all(
        extTargets.map(async (t) => {
            try {
                const rows = await readRowsByTable({
                    idlPath,
                    userPubkey,
                    programIdStr,
                    tableName: t.name,
                    maxTx,
                    perTableLimit,
                });
                extResults.push({
                    name: t.name,
                    seedHex: deriveSeedHex(t.name),
                    extKey: t.extKey,
                    rowId: t.rowId,
                    rows: rows as RowWithMeta[],
                });
            } catch {
                // Skip if the extension table doesn’t exist
            }
        })
    );

    // 5) Group rows by rowId
    const groupedByRowId: Record<string, { base?: RowWithMeta; ext: Record<string, RowWithMeta[]> }> = {};
    for (const r of baseRows as RowWithMeta[]) {
        const rowId = idCol ? String((r as any)[idCol]) : (r as any).__txSignature || "unknown";
        groupedByRowId[rowId] = groupedByRowId[rowId] || { ext: {} };
        groupedByRowId[rowId].base = r;
    }
    for (const e of extResults) {
        groupedByRowId[e.rowId] = groupedByRowId[e.rowId] || { ext: {} };
        groupedByRowId[e.rowId].ext[e.extKey] = groupedByRowId[e.rowId].ext[e.extKey] || [];
        groupedByRowId[e.rowId].ext[e.extKey].push(...e.rows);
    }


    return {
        base: {
            name: resolvedName,
            seedHex: s.tableSeed,
            idCol,
            extKeys,
            rows: baseRows as RowWithMeta[],
        },
        ext: extResults,
        groupedByRowId,
    };
}


