
import { Connection, PublicKey, ConfirmedSignatureInfo } from "@solana/web3.js";

import { configs, constants } from "../../configs";
import { pdaRoot, pdaTable, pdaInstructionTable } from "../../provider/pda.provider";

// utils
import { loadIdlFromFile } from "../../utils/idl";
import { toStr } from "../../utils/bytes";
import { makeAccountsCoder, makeIxCoder } from "../../utils/coders";
import { fetchAndDecode } from "../../utils/accounts";
import { Row, tryParseJsonLoose } from "../../utils/json";
import { getSignaturesFor, decodeAllIxsFromTx } from "../../utils/solana-tx";

export async function searchTableByName({
    idlPath,
    userPubkey,
    programIdStr,
    tableName,
    maxTx = 100
}: {
    idlPath: string;
    userPubkey: string;
    programIdStr?: string;
    tableName: string;
    maxTx?: number;
}) {
    const idl = loadIdlFromFile(idlPath);
    const accCoder = makeAccountsCoder(idl);
    const ixCoder = makeIxCoder(idl);
    const connection = new Connection(configs.network, "confirmed");

    const user = new PublicKey(userPubkey);
    const programId = new PublicKey(programIdStr || (constants?.iqDataBaseContractId ?? configs.programId));

    // derive PDAs directly from root and table name
    const rootPda = pdaRoot(user);
    const seed = new TextEncoder().encode(tableName);
    const tablePda = pdaTable(rootPda, seed);
    const instPda = pdaInstructionTable(rootPda, seed);

    // ensure table account exists; if not, throw
    const tableInfo = await connection.getAccountInfo(tablePda);
    if (!tableInfo) {
        throw new Error(`Table PDA not found for name '${tableName}': ${tablePda.toBase58()}`);
    }

    // read columns from table account (best-effort)
    let columns: string[] = [];
    try {
        const decoded = await fetchAndDecode<any>(connection, accCoder, tablePda, "Table");
        columns = decoded ? (decoded.column_names ?? []).map((v: any) => toStr(v)) : [];
    } catch {
        columns = [];
    }

    const targets: PublicKey[] = [tablePda, ...(instPda ? [instPda] : [])];

    const signatureLists = await Promise.all(targets.map(addr => getSignaturesFor(addr, connection, maxTx)));
    const sigMap = new Map<string, ConfirmedSignatureInfo>();
    for (const list of signatureLists) {
        for (const s of list) {
            if (!sigMap.has(s.signature)) sigMap.set(s.signature, s);
        }
    }
    const sigs = Array.from(sigMap.values()).sort((a, b) => (b.blockTime || 0) - (a.blockTime || 0)).slice(0, maxTx);

    const rows: Row[] = [];
    const instructionRows: Row[] = [];
    const programIdB58 = programId.toBase58();

    for (const s of sigs) {
        const tx = await connection.getTransaction(s.signature, { maxSupportedTransactionVersion: 0 });
        if (!tx) continue;
        const decoded = decodeAllIxsFromTx(tx as any, programIdB58, ixCoder);
        for (const d of decoded) {
            try {
                if (d.name === "write_data") {
                    const nameInIx = toStr(d.data.table_name ?? d.data[0]);
                    if (nameInIx !== tableName) continue;
                    const payloadStr = toStr(d.data.row_json_tx ?? d.data[1]);
                    rows.push(tryParseJsonLoose(payloadStr));
                } else if (d.name === "database_instruction") {
                    const nameInIx = toStr(d.data.table_name ?? d.data[0]);
                    if (nameInIx !== tableName) continue;
                    const contentStr = toStr(d.data.contentJsonTx ?? d.data.content_json_tx ?? d.data[3]);
                    instructionRows.push(tryParseJsonLoose(contentStr));
                }
            } catch {
                // skip decode errors for this tx
            }
        }
    }

    return {
        tableName,
        columns,
        tablePda,
        instPda,
        rows,
        instructionRows
    };
}

// Search rows for a table by scanning transactions on its table PDA (and instruction PDA if present)
export async function getTableColumns({
    idlPath,
    userPubkey,
    programIdStr,
    tableName,
    maxTx = 100
}: {
    idlPath: string;
    userPubkey: string;
    programIdStr?: string;
    tableName: string;
    maxTx?: number;
}) {
    const idl = loadIdlFromFile(idlPath);
    const accCoder = makeAccountsCoder(idl);
    const connection = new Connection(configs.network, "confirmed");

    const user = new PublicKey(userPubkey);

    // derive PDAs directly from root and table name
    const rootPda = pdaRoot(user);
    const seed = new TextEncoder().encode(tableName);
    const tablePda = pdaTable(rootPda, seed);
    const instPda = pdaInstructionTable(rootPda, seed);

    // ensure table account exists; if not, throw
    const tableInfo = await connection.getAccountInfo(tablePda);
    if (!tableInfo) {
        throw new Error(`Table PDA not found for name '${tableName}': ${tablePda.toBase58()}`);
    }

    // read columns from table account (best-effort)
    let columns: string[] = [];
    try {
        const decoded = await fetchAndDecode<any>(connection, accCoder, tablePda, "Table");
        columns = decoded ? (decoded.column_names ?? []).map((v: any) => toStr(v)) : [];
    } catch {
        columns = [];
    }

    return {
        tableName,
        columns,
        tablePda
    };
}

// async function main() {
//     const provider = anchor.AnchorProvider.local();
//     const wallet = provider.wallet;
//     const userPubkey = wallet.publicKey.toBase58();
//     console.log("///////////////////////////IQDATABASE///////////////////////////");
//     console.log("user: ", userPubkey);
//
//     const search = await searchTableByName({
//         idlPath: "./target/idl/idl.json",
//         userPubkey,
//         tableName: "spacebun_table",
//         maxTx: 100
//     });
//     console.log(`Table: ${search.tableName}`);
//     console.log(`PDA: ${search.tablePda.toBase58()}`);
//     console.log(`Columns: ${search.columns.join(", ")}`);
//     console.log(`Rows: ${search.rows.map(row => JSON.stringify(row)).join("\n")}`);
//     console.log(`Instruction PDA: ${search.instPda?.toBase58()}`);
//     console.log(`Instruction Rows: ${search.instructionRows.map(row => JSON.stringify(row)).join("\n")}`);
// }
//
// if (require.main === module) {
//     main().catch((e) => {
//         console.error(e);
//         process.exit(1);
//     });
// }