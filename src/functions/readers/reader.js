"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.readRootAndTables = readRootAndTables;
exports.collectRowsFromTxRef = collectRowsFromTxRef;
exports.searchTableByName = searchTableByName;
exports.getTableColumns = getTableColumns;
exports.readRowsByTable = readRowsByTable;
exports.readRowsByTableWithExt = readRowsByTableWithExt;
const web3_js_1 = require("@solana/web3.js");
const buffer_1 = require("buffer");
const configs_1 = require("../../configs");
const pda_provider_1 = require("../../provider/pda.provider");
// utils
const idl_1 = require("../../utils/idl");
const bytes_1 = require("../../utils/bytes");
const coders_1 = require("../../utils/coders");
const accounts_1 = require("../../utils/accounts");
const json_1 = require("../../utils/json");
const solana_tx_1 = require("../../utils/solana-tx");
const seed_1 = require("../../utils/seed");
const toHex = (value) => buffer_1.Buffer.from((0, bytes_1.toU8)(value)).toString("hex");
/* ---------------------- root / table reading ---------------------- */
async function readRootAndTables(connection, coder, user) {
    const rootPda = (0, pda_provider_1.pdaRoot)(user);
    const root = await (0, accounts_1.fetchAndDecode)(connection, coder, rootPda, "Root");
    const rawSeeds = root ? (root.table_seeds ?? root.tableSeeds ?? root.table_names ?? []) : [];
    const rawGlobalSeeds = root ? (root.global_table_seeds ?? root.globalTableSeeds ?? root.global_table_names ?? []) : [];
    const tableSeeds = rawSeeds.map((v) => toHex(v));
    const globalTableSeeds = rawGlobalSeeds.map((v) => toHex(v));
    return { tableSeeds, globalTableSeeds };
}
/* ---------------------- txref scan & instruction decode ---------------------- */
async function collectRowsFromTxRef(connection, programId, ixCoder, txRefPda, maxCount) {
    const programIdB58 = programId.toBase58();
    const sigs = await (0, solana_tx_1.getSignaturesFor)(txRefPda, connection, maxCount);
    const byTable = {};
    for (const s of sigs) {
        const tx = await connection.getTransaction(s.signature, { maxSupportedTransactionVersion: 0 });
        if (!tx)
            continue;
        const decoded = (0, solana_tx_1.decodeAllIxsFromTx)(tx, programIdB58, ixCoder);
        for (const d of decoded) {
            try {
                if (d.name === "write_data") {
                    const tableName = (0, bytes_1.toStr)(d.data.table_name ?? d.data[1]);
                    const payloadStr = (0, bytes_1.toStr)(d.data.row_json_tx ?? d.data.rowJsonTx ?? d.data[2]);
                    const row = (0, json_1.tryParseJsonLoose)(payloadStr);
                    (0, json_1.pushRow)(byTable, tableName, row);
                }
                else if (d.name === "database_instruction") {
                    const tableName = (0, bytes_1.toStr)(d.data.table_name ?? d.data[1]);
                    const contentStr = (0, bytes_1.toStr)(d.data.contentJsonTx ?? d.data.content_json_tx ?? d.data[3]);
                    const row = (0, json_1.tryParseJsonLoose)(contentStr);
                    (0, json_1.pushRow)(byTable, tableName, row);
                }
            }
            catch {
                // ignore malformed
            }
        }
    }
    return byTable;
}
/* ---------------------- pretty print ---------------------- */
function printTables(titleOrder, tablesMeta, rowsByTable, limitPerTable) {
    for (const t of titleOrder) {
        const meta = tablesMeta[t] || { columns: [], tablePda: null, instPda: null };
        const columns = meta.columns;
        const rows = rowsByTable[t] || [];
        console.log(`${t} { columns: ${JSON.stringify(columns)} }`);
        console.log(`L rows`);
        const max = limitPerTable ? Math.min(limitPerTable, rows.length) : rows.length;
        for (let i = 0; i < max; i++) {
            const r = rows[i];
            const pretty = Object.entries(r).map(([k, v]) => {
                if (typeof v === "string")
                    return `${k}:'${v}'`;
                return `${k}:${JSON.stringify(v)}`;
            }).join(", ");
            console.log(`  { ${pretty} }`);
        }
    }
}
// Search rows for a table by scanning transactions on its table PDA (and instruction PDA if present)
async function searchTableByName({ idlPath, userPubkey, programIdStr, tableName, tableSeed, maxTx = 100 }) {
    if (!tableName && !tableSeed) {
        throw new Error("Either tableName or tableSeed must be provided");
    }
    const idl = (0, idl_1.loadIdlFromFile)(idlPath);
    const accCoder = (0, coders_1.makeAccountsCoder)(idl);
    const ixCoder = (0, coders_1.makeIxCoder)(idl);
    const connection = new web3_js_1.Connection(configs_1.configs.network, "confirmed");
    const user = new web3_js_1.PublicKey(userPubkey);
    const programId = new web3_js_1.PublicKey(programIdStr || (configs_1.constants?.iqDataBaseContractId ?? configs_1.configs.programId));
    const seedHex = tableSeed ? (0, seed_1.deriveSeedHex)(tableSeed) : (0, seed_1.deriveSeedHex)(tableName);
    const seedBytes = (0, seed_1.deriveSeedBytes)(seedHex);
    const rootPda = (0, pda_provider_1.pdaRoot)(user);
    const tablePda = (0, pda_provider_1.pdaTable)(rootPda, seedBytes);
    const instPda = (0, pda_provider_1.pdaInstructionTable)(rootPda, seedBytes);
    const tableInfo = await connection.getAccountInfo(tablePda);
    if (!tableInfo) {
        throw new Error(`Table PDA not found for seed '${seedHex}': ${tablePda.toBase58()}`);
    }
    const instTableInfo = await connection.getAccountInfo(instPda);
    if (!instTableInfo) {
        throw new Error(`Instruction table PDA not found for seed '${seedHex}': ${instPda.toBase58()}`);
    }
    let columns = [];
    let idCol;
    let extKeys = [];
    let resolvedName = tableName ?? seedHex;
    try {
        const decoded = await (0, accounts_1.fetchAndDecode)(connection, accCoder, tablePda, "Table");
        columns = decoded ? (decoded.column_names ?? []).map((v) => (0, bytes_1.toStr)(v)) : [];
        idCol = decoded?.id_col ? (0, bytes_1.toStr)(decoded.id_col) : undefined;
        extKeys = Array.isArray(decoded?.ext_keys) ? decoded.ext_keys.map((v) => (0, bytes_1.toStr)(v)) : [];
        if (decoded?.name) {
            const decodedName = (0, bytes_1.toStr)(decoded.name);
            if (decodedName)
                resolvedName = decodedName;
        }
    }
    catch {
        columns = [];
        idCol = undefined;
        extKeys = [];
    }
    const targets = [tablePda];
    const instruTargets = [...(instPda ? [instPda] : [])];
    const programIdB58 = programId.toBase58();
    const sigContentRows = [];
    const signatureLists = await Promise.all(targets.map(addr => (0, solana_tx_1.getSignaturesFor)(addr, connection, maxTx)));
    const sigMap = new Map();
    for (const list of signatureLists) {
        for (const s of list) {
            if (!sigMap.has(s.signature))
                sigMap.set(s.signature, s);
        }
    }
    const sigs = Array.from(sigMap.values()).sort((a, b) => (b.blockTime || 0) - (a.blockTime || 0)).slice(0, maxTx);
    const rows = [];
    for (const s of sigs) {
        const tx = await connection.getTransaction(s.signature, { maxSupportedTransactionVersion: 0 });
        if (!tx)
            continue;
        const decoded = (0, solana_tx_1.decodeAllIxsFromTx)(tx, programIdB58, ixCoder);
        for (const d of decoded) {
            try {
                if (d.name === "write_data") {
                    const seedInIx = toHex(d.data.table_seed ?? d.data[0]);
                    if (seedInIx !== seedHex)
                        continue;
                    const nameInIx = (0, bytes_1.toStr)(d.data.table_name ?? d.data[1]);
                    if (nameInIx)
                        resolvedName = nameInIx;
                    const payloadStr = (0, bytes_1.toStr)(d.data.row_json_tx ?? d.data.rowJsonTx ?? d.data[2]);
                    const sigContentObj = {
                        signature: s.signature,
                        content: (0, json_1.tryParseJsonLoose)(payloadStr)
                    };
                    sigContentRows.push(sigContentObj);
                    rows.push((0, json_1.tryParseJsonLoose)(payloadStr));
                }
                else if (d.name === "database_instruction") {
                    const seedInIx = toHex(d.data.table_seed ?? d.data[0]);
                    if (seedInIx !== seedHex)
                        continue;
                    const nameInIx = (0, bytes_1.toStr)(d.data.table_name ?? d.data[1]);
                    if (nameInIx)
                        resolvedName = nameInIx;
                    const contentStr = (0, bytes_1.toStr)(d.data.contentJsonTx ?? d.data.content_json_tx ?? d.data[3]);
                    rows.push((0, json_1.tryParseJsonLoose)(contentStr));
                }
            }
            catch {
                // skip decode errors for this tx
            }
        }
    }
    const targetContent = [];
    const instruSignatureLists = await Promise.all(instruTargets.map(addr => (0, solana_tx_1.getSignaturesFor)(addr, connection, maxTx)));
    const instruSigMap = new Map();
    for (const list of instruSignatureLists) {
        for (const s of list) {
            if (!instruSigMap.has(s.signature))
                instruSigMap.set(s.signature, s);
        }
    }
    const instruSigs = Array.from(instruSigMap.values()).sort((a, b) => (b.blockTime || 0) - (a.blockTime || 0)).slice(0, maxTx);
    const instruRows = [];
    for (const s of instruSigs) {
        const tx = await connection.getTransaction(s.signature, { maxSupportedTransactionVersion: 0 });
        if (!tx)
            continue;
        const decoded = (0, solana_tx_1.decodeAllIxsFromTx)(tx, programIdB58, ixCoder);
        for (const d of decoded) {
            try {
                if (d.name === "database_instruction") {
                    const seedInIx = toHex(d.data.table_seed ?? d.data[0]);
                    if (seedInIx !== seedHex)
                        continue;
                    const nameInIx = (0, bytes_1.toStr)(d.data.table_name ?? d.data[1]);
                    if (nameInIx)
                        resolvedName = nameInIx;
                    const contentStr = (0, bytes_1.toStr)(d.data.contentJsonTx ?? d.data.content_json_tx ?? d.data[3]);
                    const targetInIx = (0, bytes_1.toStr)(d.data.target_tx ?? d.data[2]);
                    const targetsRowsObj = {
                        signature: targetInIx,
                        content: (0, json_1.tryParseJsonLoose)(contentStr)
                    };
                    targetContent.push(targetsRowsObj);
                    instruRows.push((0, json_1.tryParseJsonLoose)(contentStr));
                }
            }
            catch {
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
async function getTableColumns({ idlPath, userPubkey, programIdStr, tableName, tableSeed, maxTx = 100 }) {
    if (!tableName && !tableSeed) {
        throw new Error("Either tableName or tableSeed must be provided");
    }
    const idl = (0, idl_1.loadIdlFromFile)(idlPath);
    const accCoder = (0, coders_1.makeAccountsCoder)(idl);
    const connection = new web3_js_1.Connection(configs_1.configs.network, "confirmed");
    const user = new web3_js_1.PublicKey(userPubkey);
    const seedHex = tableSeed ? (0, seed_1.deriveSeedHex)(tableSeed) : (0, seed_1.deriveSeedHex)(tableName);
    const seedBytes = (0, seed_1.deriveSeedBytes)(seedHex);
    const rootPda = (0, pda_provider_1.pdaRoot)(user);
    const tablePda = (0, pda_provider_1.pdaTable)(rootPda, seedBytes);
    const tableInfo = await connection.getAccountInfo(tablePda);
    if (!tableInfo) {
        throw new Error(`Table PDA not found for seed '${seedHex}': ${tablePda.toBase58()}`);
    }
    let columns = [];
    let resolvedName = tableName ?? seedHex;
    try {
        const decoded = await (0, accounts_1.fetchAndDecode)(connection, accCoder, tablePda, "Table");
        columns = decoded ? (decoded.column_names ?? []).map((v) => (0, bytes_1.toStr)(v)) : [];
        if (decoded?.name) {
            const decodedName = (0, bytes_1.toStr)(decoded.name);
            if (decodedName)
                resolvedName = decodedName;
        }
    }
    catch {
        columns = [];
    }
    return {
        tableName: resolvedName,
        tableSeed: seedHex,
        columns,
        tablePda
    };
}
async function readRowsByTable({ idlPath, userPubkey, programIdStr, tableName, maxTx = 100, perTableLimit, }) {
    const idl = (0, idl_1.loadIdlFromFile)(idlPath);
    const ixCoder = (0, coders_1.makeIxCoder)(idl);
    const connection = new web3_js_1.Connection(configs_1.configs.network, "confirmed");
    const user = new web3_js_1.PublicKey(userPubkey);
    const programId = new web3_js_1.PublicKey(programIdStr || (configs_1.constants?.iqDataBaseContractId ?? configs_1.configs.programId));
    const rootPda = (0, pda_provider_1.pdaRoot)(user);
    const tableSeedBytes = (0, seed_1.deriveSeedBytes)(tableName);
    const targetSeedHex = buffer_1.Buffer.from(tableSeedBytes).toString("hex");
    const tablePda = (0, pda_provider_1.pdaTable)(rootPda, tableSeedBytes);
    const instPda = (0, pda_provider_1.pdaInstructionTable)(rootPda, tableSeedBytes);
    const lists = await Promise.all([tablePda, instPda].map((addr) => (0, solana_tx_1.getSignaturesFor)(addr, connection, maxTx)));
    const sigMap = new Map();
    for (const list of lists) {
        for (const s of list) {
            if (!sigMap.has(s.signature))
                sigMap.set(s.signature, s);
        }
    }
    const sigs = Array.from(sigMap.values())
        .sort((a, b) => (b.blockTime || 0) - (a.blockTime || 0))
        .slice(0, maxTx);
    const programIdB58 = programId.toBase58();
    const writeRows = [];
    const instructionMap = new Map();
    // 헬퍼: 배열 형태 입력을 컬럼-값 객체로 변환
    const entriesToRow = (entries) => {
        const out = {};
        for (const entry of entries) {
            if (!entry || typeof entry !== "object")
                continue;
            const column = entry.column ??
                entry.col ??
                entry.key ??
                entry.name ??
                null;
            if (!column)
                continue;
            const data = entry.data ??
                entry.value ??
                entry.val ??
                entry.dataJson ??
                entry.data_json ??
                null;
            out[String(column)] = data;
        }
        return out;
    };
    const parseInstructionContent = (raw) => {
        const input = raw ?? "";
        const trimmed = input.trim();
        if (!trimmed)
            return { __delete: true };
        if (/^\s*\[/.test(trimmed)) {
            try {
                const parsed = JSON.parse(trimmed);
                if (Array.isArray(parsed)) {
                    return entriesToRow(parsed);
                }
            }
            catch {
                // ignore
            }
        }
        const loose = (0, json_1.tryParseJsonLoose)(input);
        if (loose && typeof loose === "object") {
            if (Array.isArray(loose.updates))
                return entriesToRow(loose.updates);
            if (Array.isArray(loose.rows))
                return entriesToRow(loose.rows);
            if (Array.isArray(loose.data))
                return entriesToRow(loose.data);
        }
        return loose;
    };
    const shouldDelete = (override) => {
        if (!override || typeof override !== "object")
            return false;
        const lower = (val) => (typeof val === "string" ? val.toLowerCase() : "");
        return (override.delete === true ||
            override.deleted === true ||
            override.__delete === true ||
            lower(override.action) === "delete" ||
            lower(override.mode) === "delete" ||
            lower(override.op) === "delete" ||
            lower(override.type) === "delete" ||
            lower(override.status) === "deleted");
    };
    // 트랜잭션 디코드
    for (const s of sigs) {
        const tx = await connection.getTransaction(s.signature, { maxSupportedTransactionVersion: 0 });
        if (!tx)
            continue;
        const decoded = (0, solana_tx_1.decodeAllIxsFromTx)(tx, programIdB58, ixCoder);
        for (const d of decoded) {
            try {
                if (d.name === "write_data" || d.name === "writeData") {
                    const seedHex = toHex(d.data.table_seed ?? d.data[0]);
                    if (seedHex !== targetSeedHex)
                        continue;
                    const payloadStr = (0, bytes_1.toStr)(d.data.row_json_tx ?? d.data.rowJsonTx ?? d.data[2]);
                    writeRows.push({ signature: s.signature, row: (0, json_1.tryParseJsonLoose)(payloadStr) });
                }
                else if (d.name === "database_instruction" || d.name === "databaseInstruction") {
                    const seedHex = toHex(d.data.table_seed ?? d.data[0]);
                    if (seedHex !== targetSeedHex)
                        continue;
                    const targetSig = (0, bytes_1.toStr)(d.data.target_tx ?? d.data[2] ?? d.data[1]);
                    if (!targetSig || instructionMap.has(targetSig))
                        continue;
                    const contentStr = (0, bytes_1.toStr)(d.data.content_json_tx ?? d.data.contentJsonTx ?? d.data[3]);
                    instructionMap.set(targetSig, parseInstructionContent(contentStr));
                }
            }
            catch {
                // skip decode errors
            }
        }
    }
    // 오버레이 병합 + 각 Row에 txid(__txSignature) 부착
    const attachHiddenMeta = (row, signature) => {
        const clone = row && typeof row === "object" ? { ...row } : {};
        try {
            Object.defineProperty(clone, "__txSignature", {
                value: signature,
                enumerable: false,
                configurable: true,
                writable: false,
            });
        }
        catch {
            clone.__txSignature = signature;
        }
        return clone;
    };
    const out = [];
    for (const { signature, row } of writeRows) {
        const override = instructionMap.get(signature);
        if (!override) {
            out.push(attachHiddenMeta(row, signature));
            continue;
        }
        if (shouldDelete(override))
            continue;
        const baseClone = row && typeof row === "object" ? { ...row } : {};
        if (typeof override !== "object") {
            if (override != null)
                baseClone.value = override;
            out.push(attachHiddenMeta(baseClone, signature));
            continue;
        }
        for (const [k, v] of Object.entries(override)) {
            if (v === undefined) {
                delete baseClone[k];
            }
            else {
                baseClone[k] = v;
            }
        }
        out.push(attachHiddenMeta(baseClone, signature));
    }
    return perTableLimit ? out.slice(0, perTableLimit) : out;
}
async function readRowsByTableWithExt({ idlPath, userPubkey, programIdStr, tableName, maxTx = 100, perTableLimit, }) {
    // 1) Fetch metadata (idCol, extKeys)
    const s = await searchTableByName({
        idlPath,
        userPubkey,
        programIdStr,
        tableName,
        maxTx,
    });
    const resolvedName = s.tableName; // Actual table name (use the readable name if available instead of hash)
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
    const extTargets = [];
    if (idCol && extKeys.length > 0) {
        for (const r of baseRows) {
            const rowIdVal = r?.[idCol];
            if (rowIdVal == null)
                continue;
            const rowIdStr = String(rowIdVal);
            for (const ek of extKeys) {
                extTargets.push({ name: `${resolvedName}/${rowIdStr}/${ek}`, rowId: rowIdStr, extKey: ek });
            }
        }
    }
    // 4) Read extension tables
    const extResults = [];
    await Promise.all(extTargets.map(async (t) => {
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
                seedHex: (0, seed_1.deriveSeedHex)(t.name),
                extKey: t.extKey,
                rowId: t.rowId,
                rows: rows,
            });
        }
        catch {
            // Skip if the extension table doesn’t exist
        }
    }));
    // 5) Group rows by rowId
    const groupedByRowId = {};
    for (const r of baseRows) {
        const rowId = idCol ? String(r[idCol]) : r.__txSignature || "unknown";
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
            rows: baseRows,
        },
        ext: extResults,
        groupedByRowId,
    };
}
