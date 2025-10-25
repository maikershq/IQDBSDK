"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.listRootTables = listRootTables;
exports.readTableMeta = readTableMeta;
const idl_1 = require("../../utils/idl");
const anchorItems_1 = require("../../utils/anchorItems");
const seed_1 = require("../../utils/seed");
const anchor_1 = require("@coral-xyz/anchor");
const pda_provider_1 = require("../../provider/pda.provider");
const bytes_1 = require("../../utils/bytes");
async function listRootTables() {
    const { connection, signerPk, rootPda } = (0, anchorItems_1.getCtx)();
    const idl = (0, idl_1.loadIdlFromFile)("./target/idl/idl.json");
    const coder = new anchor_1.BorshAccountsCoder(idl);
    const info = await connection.getAccountInfo(rootPda);
    if (!info)
        return [];
    const decoded = coder.decode("Root", info.data);
    const rawSeeds = decoded?.table_seeds ?? decoded?.tableSeeds ?? [];
    const out = [];
    for (const raw of rawSeeds) {
        try {
            const seedBytes = new Uint8Array((raw?.data ?? raw));
            const tablePda = (0, pda_provider_1.pdaTable)(rootPda, seedBytes);
            const tInfo = await connection.getAccountInfo(tablePda);
            if (!tInfo || !(0, idl_1.isValidTableAccountData)(tInfo.data)) {
                // Not a valid Table account (possibly orphan/half-initialized); skip
                continue;
            }
            try {
                const tDec = coder.decode("Table", tInfo.data);
                const nm = (0, bytes_1.toStr)(tDec?.name ?? "");
                const seedHex = Buffer.from(seedBytes).toString("hex");
                out.push({ name: nm || seedHex, seedHex });
            }
            catch (e) {
                // Guard against RangeError/invalid decode; skip this PDA
                // console.warn("Skip invalid Table PDA:", tablePda.toBase58(), e?.message || e);
                continue;
            }
        }
        catch {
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
async function readTableMeta(tableName) {
    const { connection, rootPda } = (0, anchorItems_1.getCtx)();
    const idl = (0, idl_1.loadIdlFromFile)("./target/idl/idl.json");
    const coder = new anchor_1.BorshAccountsCoder(idl);
    const seed = (0, seed_1.deriveSeedBytes)(tableName);
    const tablePda = (0, pda_provider_1.pdaTable)(rootPda, seed);
    const info = await connection.getAccountInfo(tablePda);
    if (!info || !(0, idl_1.isValidTableAccountData)(info.data)) {
        return { idCol: undefined, extKeys: [], columns: [] };
    }
    try {
        const dec = coder.decode("Table", info.data);
        const columns = Array.isArray(dec?.column_names)
            ? dec.column_names.map((v) => (0, bytes_1.toStr)(v)).filter(Boolean)
            : [];
        let idCol = dec?.id_col ? (0, bytes_1.toStr)(dec.id_col) : undefined;
        if ((!idCol || idCol.length === 0) && columns.length > 0) {
            idCol = columns[0];
        }
        const extKeys = Array.isArray(dec?.ext_keys)
            ? dec.ext_keys.map((v) => (0, bytes_1.toStr)(v)).filter(Boolean)
            : [];
        return { idCol, extKeys, columns };
    }
    catch (e) {
        // Guard decode failure: return empty meta
        // console.warn("readTableMeta: invalid Table data for", tablePda.toBase58(), e?.message || e);
        return { idCol: undefined, extKeys: [], columns: [] };
    }
}
