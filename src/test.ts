import { sendAndConfirmTransaction, Connection, PublicKey, Transaction } from "@solana/web3.js";
import { IQDB } from "./IQDB";
import { writeRow } from "./functions/writers/insertRow";
import { readTxRefPretty } from "./functions/readers/reader";

import { getProvider } from "./utils/anchorItems";
import { deriveSeedBytes } from "./utils/seed";
import { pdaRoot, pdaTable, pdaTxRef } from "./provider/pda.provider";

// 간단 출력 유틸
function pretty(obj: any) {
    return JSON.stringify(obj, null, 2);
}

async function sendTx(connection: Connection, tx: Transaction, keypair: any) {
    return await sendAndConfirmTransaction(connection, tx, [keypair]);
}

/**
 * 내부 컨텍스트 수집
 */
function getCtx() {
    const provider = getProvider();
    const { connection } = provider;
    const signer = provider.wallet;
    const keypair = (signer as any).payer;
    const signerPk: PublicKey = signer.publicKey;
    const rootPda = pdaRoot(signerPk);
    const txRefPda = pdaTxRef(signerPk);
    return { provider, connection, signer, keypair, signerPk, rootPda, txRefPda };
}

/**
 * 0) 루트/TxRef 초기화: 이미 있으면 스킵
 */
async function ensureRoot() {
    const { connection, signerPk, keypair, rootPda } = getCtx();
    console.log("== Ensure Root ==");
    const info = await connection.getAccountInfo(rootPda);
    if (info) {
        console.log(`Root exists. Skip init: ${rootPda.toBase58()}`);
        return;
    }
    const { initializeRoot } = await import("./functions/writers/initialize");
    const initTx = await initializeRoot(signerPk);
    const sig = await sendTx(connection, initTx, keypair);
    console.log("initialize_root tx:", sig);
}

/**
 * 1) 테이블 보장 (한 줄 사용): await ensureTable("IQTeams", ["name","gender"], "name")
 */
async function ensureTable(tableName: string, columns: string[], idCol: string) {
    const { connection, rootPda } = getCtx();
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
 * 2) 확장 테이블 보장 (한 줄 사용): await ensureExtTable("IQTeams","Zo","SNS", ["name","handle"], "name")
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
        return;
    }
    const res = await IQDB.createExtTable(base, rowId, extKey, columns, idCol);
    console.log("createExtTable result:", {
        initialized: res.initialized,
        initSignature: res.initSignature,
        createSignature: res.createSignature,
        root: res.root.toBase58(),
        table: res.table.toBase58(),
    });
}

/**
 * 3) 행 쓰기 (한 줄 사용): await writeRowSimple("IQTeams", "{ name:'Zo', gender:'girl' }")
 */
async function writeRowSimple(tableName: string, rowJson: string) {
    const { connection, signerPk, keypair, rootPda, txRefPda } = getCtx();
    const seed = deriveSeedBytes(tableName);
    const tablePda = pdaTable(rootPda, seed);
    const tx = await writeRow(signerPk, rootPda, tablePda, txRefPda, tableName, rowJson);
    const sig = await sendTx(connection, tx, keypair);
    console.log(`${tableName} write_row tx:`, sig);
}

/**
 * 4) 읽기 (한 줄 사용): await readPrettySimple()
 */
async function readPrettySimple() {
    const { signerPk } = getCtx();
    console.log("== Read & Print ==");
    try {
        await readTxRefPretty({
            idlPath: "./target/idl/idl.json",
            userPubkey: signerPk.toBase58(),
            maxTx: 100,
            perTableLimit: 50,
        });
    } catch (e) {
        console.error(e);
    }
}

async function main() {
    // 각 단계는 한 줄로 주석 처리 쉽게 변경 가능
    await ensureRoot();
    await ensureTable("IQTeams", ["name", "gender"], "name");
    await writeRowSimple("IQTeams", `{ name:'Zo', gender:'girl' }`);
    await writeRowSimple("IQTeams", `{ name:'spacebun', gender:'guy' }`);
    await ensureExtTable("IQTeams", "Zo", "SNS", ["name", "handle"], "name");
    await writeRowSimple("IQTeams/Zo/SNS", `{ name:'Zo', handle:'X,@im_zo_sol' }`);
    await readPrettySimple();
}

main().catch((e) => {
    console.error(e);
    process.exit(1);
});