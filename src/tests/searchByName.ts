import * as anchor from "@coral-xyz/anchor";
import { Idl, BorshAccountsCoder, BorshInstructionCoder } from "@coral-xyz/anchor";
import {
    Connection,
    PublicKey,
    ParsedTransactionWithMeta,
    ConfirmedSignatureInfo,
} from "@solana/web3.js";
import fs from "fs";
import path from "path";
import bs58 from "bs58";

import { configs, constants } from "../configs"; // constants.codeInContractId 등에 프로그램ID가 있으면 사용
import { pdaRoot, pdaTable, pdaTxRef, pdaInstructionTable } from "../provider/pda.provider";

/* ---------------------- small utils ---------------------- */
function loadIdlFromFile(idlPath: string): Idl {
    const abs = path.isAbsolute(idlPath) ? idlPath : path.join(process.cwd(), idlPath);
    return JSON.parse(fs.readFileSync(abs, "utf8")) as Idl;
}
const toStr = (u8: any) => {
    try {
        if (typeof u8 === "string") return u8;
        if (u8 instanceof Uint8Array) return new TextDecoder().decode(u8);
        if (Buffer.isBuffer(u8)) return u8.toString("utf8");
        if (Array.isArray(u8)) return Buffer.from(u8).toString("utf8");
        if (u8?.data) return Buffer.from(u8.data).toString("utf8");
        return String(u8 ?? "");
    } catch {
        return String(u8 ?? "");
    }
};
const toU8 = (x: any): Uint8Array => {
    if (x instanceof Uint8Array) return x;
    if (Buffer.isBuffer(x)) return new Uint8Array(x);
    if (Array.isArray(x)) return new Uint8Array(x);
    if (x?.data) return new Uint8Array(x.data);
    return new Uint8Array();
};

/* ---------------------- account decoders ---------------------- */
function makeAccountsCoder(idl: Idl) {
    return new BorshAccountsCoder(idl);
}
function makeIxCoder(idl: Idl) {
    return new BorshInstructionCoder(idl);
}
async function fetchAndDecode<T = any>(
    connection: Connection,
    coder: BorshAccountsCoder,
    pubkey: PublicKey,
    accountName: "Root" | "Table" | "TxRef" | "InstructionTable"
): Promise<T | null> {
    const info = await connection.getAccountInfo(pubkey);
    if (!info) return null;
    return coder.decode(accountName, info.data) as T;
}

/* ---------------------- root / table reading ---------------------- */
async function readRootAndTables(
    connection: Connection,
    coder: BorshAccountsCoder,
    user: PublicKey
) {
    const rootPda = pdaRoot(user);
    const root = await fetchAndDecode<any>(connection, coder, rootPda, "Root");
    const tableNames: string[] = root ? (root.table_names ?? []).map((v: any) => toStr(v)) : [];
    return { tableNames };
}

/* ---------------------- txref scan & instruction decode ---------------------- */
type Row = Record<string, any>;

async function getSignaturesFor(address: PublicKey, connection: Connection, limit: number) {
    const out: ConfirmedSignatureInfo[] = [];
    let before: string | undefined = undefined;

    while (out.length < limit) {
        const chunk = await connection.getSignaturesForAddress(address, { limit: Math.min(1000, limit - out.length), before });
        if (chunk.length === 0) break;
        out.push(...chunk);
        before = chunk[chunk.length - 1].signature;
    }
    return out;
}

function decodeAllIxsFromTx(
    tx: ParsedTransactionWithMeta,
    programIdB58: string,
    ixCoder: BorshInstructionCoder
) {
    const accKeys = tx.transaction?.message?.accountKeys ?? [];
    const out: { name: string, data: any }[] = [];

    // outer
    const outer = tx.transaction?.message?.instructions ?? [];
    // inner
    const innerGroups = tx.meta?.innerInstructions ?? [];
    const inner = innerGroups.flatMap(g => g.instructions ?? []);

    const all = [...outer, ...inner];

    for (const ix of all) {
        // program check
        const pidIndex = (ix as any).programIdIndex;
        const pid = pidIndex != null ? (accKeys[pidIndex]?.pubkey || accKeys[pidIndex]) : (ix as any).programId;
        const pidB58 = typeof (pid as any)?.toBase58 === "function" ? (pid as any).toBase58() : String(pid);
        if (pidB58 !== programIdB58) continue;

        const data = (ix as any).data;
        if (!data) continue;

        try {
            const decoded = ixCoder.decode(typeof data === "string" ? data : bs58.encode(toU8(data)), "base58");
            if (decoded) out.push(decoded);
        } catch {
            // skip if not decodable by this IDL
        }
    }
    return out;
}

function tryParseJsonLoose(s: string): Row {
    if (!s) return {};
    // 허용: { name:'fish', price:100 } 형식 → 쌍따옴표 보정
    let normalized = s.trim();
    if (!/^\s*\{/.test(normalized)) {
        // not an object; return a simple wrapper
        return { value: normalized };
    }
    // replace single quotes with double quotes conservatively
    // (keys/strings) '...'
    normalized = normalized
        .replace(/'([^']*)'/g, (_m, g1) => `"${g1}"`)       // value에 큰따옴표
        .replace(/(\w+)\s*:/g, `"$1":`);

    try {
        return JSON.parse(normalized);
    } catch {
        // 마지막 시도로: 키에 따옴표 없을 때 감싸기 name: → "name":
        try {
            const fixed = normalized.replace(/(\{|,)\s*([A-Za-z0-9_]+)\s*:/g, `$1 "$2":`);
            return JSON.parse(fixed);
        } catch {
            return { raw: s };
        }
    }
}




// Search rows for a table by scanning transactions on its table PDA (and instruction PDA if present)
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
                    console.log("d!!!!! instruction!!!!!!!!!!!!!!", d);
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

    return {
        tableName,
        columns,
        tablePda

    };
}


async function main() {
    // AnchorProvider.local()로 로드된 기본 지갑 사용
    const provider = anchor.AnchorProvider.local();
    const wallet = provider.wallet;
    const userPubkey = wallet.publicKey.toBase58();
    console.log("///////////////////////////IQDATABASE///////////////////////////");
    console.log("user: ", userPubkey);


    // const search = await getTableColumns({
    //     idlPath: "./target/idl/idl.json",  // IDL 파일 경로
    //     userPubkey,                           // 지갑 주소
    //     // programIdStr: "...",                // (선택) 프로그램 ID, 지정하지 않으면 configs 또는 constants에서 로드
    //     tableName: "spacebun_table",                // 검색할 테이블 이름
    //     maxTx: 100                            // 최대 트랜잭션 수 (기본 100)
    // });
    // console.log(`Table: ${search.tableName}`);
    // console.log(`PDA: ${search.tablePda.toBase58()}`);
    // console.log(`Columns: ${search.columns.join(", ")}`);


    const search = await searchTableByName({
        idlPath: "./target/idl/idl.json",  // IDL 파일 경로
        userPubkey,                           // 지갑 주소
        // programIdStr: "...",                // (선택) 프로그램 ID, 지정하지 않으면 configs 또는 constants에서 로드
        tableName: "spacebun_table",                // 검색할 테이블 이름
        maxTx: 100                            // 최대 트랜잭션 수 (기본 100)
    });
    console.log(`Table: ${search.tableName}`);
    console.log(`PDA: ${search.tablePda.toBase58()}`);
    console.log(`Columns: ${search.columns.join(", ")}`);
    console.log(`Rows: ${search.rows.map(row => JSON.stringify(row)).join("\n")}`);
    console.log(`Instruction PDA: ${search.instPda?.toBase58()}`);
    console.log(`Instruction Rows: ${search.instructionRows.map(row => JSON.stringify(row)).join("\n")}`);

}

if (require.main === module) {
    main().catch((e) => {
        console.error(e);
        process.exit(1);
    });
}