import {isValidTableAccountData, loadIdlFromFile} from "../../utils/idl";
import {getCtx} from "../../utils/anchorItems";
import {deriveSeedBytes} from "../../utils/seed";
import { BorshAccountsCoder } from "@coral-xyz/anchor";
import {pdaTable} from "../../provider/pda.provider";
import {toStr} from "../../utils/bytes";

export async function listRootTables(): Promise<{ name: string; seedHex: string }[]> {
    const {connection, signerPk, rootPda} = getCtx();

    const idl = loadIdlFromFile("../../../target/idl/idl.json");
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
export async function readTableMeta(tableName: string): Promise<{ idCol?: string; extKeys: string[]; columns: string[] }> {
    const { connection, rootPda } = getCtx();

    const idl = loadIdlFromFile("../../../target/idl/idl.json");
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
