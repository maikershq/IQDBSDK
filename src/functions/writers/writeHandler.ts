import {sendTx} from "../../utils/solana-tx";
import {initializeRoot, updateTable} from "./initialize";
import {getCtx, getProgram, getProvider} from "../../utils/anchorItems";
import {pdaInstructionTable, pdaRoot, pdaTable, pdaTargetTxRef, pdaTxRef} from "../../provider/pda.provider";
import {deriveSeedBytes} from "../../utils/seed";
import {buildCreateTableTx, buildCreateExtTableTx} from "./table";
import {buildWriteRowTx, buildPushDbInstructionTx} from "./insertRow";
import {buildInstructionPayload} from "../../utils/json";
import {
    Transaction,
} from "@solana/web3.js";
import type { CreateTableResult, UpdateTableListResult } from "../types/types";
import {readTableMeta} from "../readers/readHandlerfunction";

export async function createTable(tableName: string, columnNames: string[], idCol?: string, extKeys: string[] = []): Promise<CreateTableResult> {
    const provider = getProvider();
    const {connection} = provider;
    const signer = provider.wallet;
    const keypair = (signer as any).payer;
    const signerPk = signer.publicKey;

    const rootPda = pdaRoot(signerPk);
    const tableSeedBytes = deriveSeedBytes(tableName);
    const tablePda = pdaTable(rootPda, tableSeedBytes);


    const rootInfo = await connection.getAccountInfo(rootPda);
    let initSignature: string | undefined;
    let initialized = false;

    if (!rootInfo) {
        const initTx = await initializeRoot(signerPk);
        initSignature = await sendTx(connection, initTx, keypair);
        initialized = true;
    }


    const resolvedIdCol = (idCol ?? columnNames[0] ?? "").trim();
    if (!resolvedIdCol) {
        throw new Error("id_col is required: provide explicitly or include at least one column to default to the first column.");
    }

    const crtTx = await buildCreateTableTx(signerPk, tableName, columnNames, {
        idColumn: resolvedIdCol,
        extKeys: extKeys
    });
    const createSignature = await sendTx(connection, crtTx, keypair);

    return {
        initialized,
        initSignature,
        createSignature,
        root: rootPda,
        table: tablePda,
    };
}

export async function createExtTable(
    baseTableName: string,
    rowId: string,
    extKey: string,
    extColumns: string[],
    idCol?: string,
    extKeysForExt: string[] = []
): Promise<CreateTableResult> {
    const provider = getProvider();
    const {connection} = provider;
    const signer = provider.wallet;
    const keypair = (signer as any).payer;
    const signerPk = signer.publicKey;

    const rootPda = pdaRoot(signerPk);

    const rootInfo = await connection.getAccountInfo(rootPda);
    let initSignature: string | undefined;
    let initialized = false;

    if (!rootInfo) {
        const initTx = await initializeRoot(signerPk);
        initSignature = await sendTx(connection, initTx, keypair);
        initialized = true;
    }

    const extTableName = `${baseTableName}/${rowId}/${extKey}`;
    const tableSeedBytes = deriveSeedBytes(extTableName);
    const tablePda = pdaTable(rootPda, tableSeedBytes);


    const resolvedIdCol = (idCol ?? extColumns[0] ?? "").trim();
    if (!resolvedIdCol) {
        throw new Error("id_col is required for extension table: provide explicitly or include at least one column to default to the first column.");
    }

    const crtTx = await buildCreateExtTableTx(signerPk, rootPda, extTableName, extColumns, resolvedIdCol, (extKeysForExt ?? []));
    const createSignature = await sendTx(connection, crtTx, keypair);

    return {
        initialized,
        initSignature,
        createSignature,
        root: rootPda,
        table: tablePda,
    };
}

export async function ensureRoot() {
    const {connection, signerPk, keypair, rootPda} = getCtx();
    console.log("== Ensure Root ==");
    const info = await connection.getAccountInfo(rootPda);
    if (info) {
        console.log(`Root exists. Skip init: ${rootPda.toBase58()}`);
        return;
    }
    const initTx = await initializeRoot(signerPk);
    const sig = await sendTx(connection, initTx, keypair);
    console.log("initialize_root tx:", sig);
}

/**
 * 1) Ensure table (single line usage): await ensureTable("IQTeams", ["name","gender"], "name")
 */
export async function ensureTable(tableName: string, columns: string[], idCol: string) {
    const {connection, rootPda} = getCtx();
    console.log(`== Ensure Table: ${tableName} ==`);
    const seed = deriveSeedBytes(tableName);
    const tablePda = pdaTable(rootPda, seed);
    const info = await connection.getAccountInfo(tablePda);
    if (info) {
        console.log(`${tableName} already exists. Skip create.`);
        return;
    }
    const res = await createTable(tableName, columns, idCol);
    console.log("createTable result:", {
        initialized: res.initialized,
        initSignature: res.initSignature,
        createSignature: res.createSignature,
        root: res.root.toBase58(),
        table: res.table.toBase58(),
    });
}

export async function ensureExtTable(base: string, rowId: string, extKey: string, columns: string[], idCol: string) {
    const {connection, rootPda} = getCtx();
    const extName = `${base}/${rowId}/${extKey}`;
    console.log(`== Ensure Ext Table: ${extName} ==`);
    const seed = deriveSeedBytes(extName);
    const tablePda = pdaTable(rootPda, seed);
    const info = await connection.getAccountInfo(tablePda);

    if (info) {
        console.log(`${extName} already exists. Skip create.`);
    } else {
        const res = await createExtTable(base, rowId, extKey, columns, idCol);
        console.log("createExtTable result:", {
            initialized: res.initialized,
            initSignature: res.initSignature,
            createSignature: res.createSignature,
            root: res.root.toBase58(),
            table: res.table.toBase58(),
        });
    }
    try {
        const baseMeta = await readTableMeta(base);
        const baseColumns = baseMeta.columns;
        const baseIdCol = baseMeta.idCol || baseColumns[0] || idCol;
        const currentExt = baseMeta.extKeys || [];
        if (baseColumns.length === 0 || !baseIdCol) {
            console.log(`Skip updating base ext_keys: missing columns or id_col for '${base}'.`);
        } else if (!currentExt.includes(extKey)) {
            const updatedExt = [...currentExt, extKey];
            const upd = await updateTable(base, baseColumns, baseIdCol, updatedExt);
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
export async function writeRow(tableName: string, rowJson: string) {
    const {connection, signerPk, keypair, rootPda, txRefPda} = getCtx();
    const seed = deriveSeedBytes(tableName);
    const tablePda = pdaTable(rootPda, seed);
    const tx = await buildWriteRowTx(signerPk, rootPda, tablePda, txRefPda, tableName, rowJson);
    const sig = await sendTx(connection, tx, keypair);
    console.log(`${tableName} write_row tx:`, sig);
}

export async function pushInstruction(tableName: string, targetTxSig: string, beforeStr: string, afterStr: string) {
    const {connection, signerPk, keypair, rootPda} = getCtx();
    const instructionTable = pdaInstructionTable(rootPda, deriveSeedBytes(tableName));
    const txRef = pdaTxRef(signerPk);
    const targetTxRef = pdaTargetTxRef(signerPk);

    const contentJson = buildInstructionPayload(beforeStr, afterStr);

    const tx = await buildPushDbInstructionTx(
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

export async function updateTableList(tableNames: string[]): Promise<UpdateTableListResult> {
    const provider = getProvider();
    const {connection} = provider;
    const signer = provider.wallet;
    const keypair = (signer as any).payer;
    const signerPk = signer.publicKey;

    const rootPda = pdaRoot(signerPk);
    const program = getProgram();


    const methods = (program as any).methods as Record<string, any>;
    const candidates = [
        "update_root_table_list",
        "updateRootTableList",
        "update_root_table_names",
        "updateRootTableNames",
        "update_root",
        "updateRoot",
        "set_table_names",
        "setTableNames",
        "update_tables",
        "updateTables",
        "updateRootTables",
    ];

    const fn =
        candidates.map((n) => methods?.[n]).find(Boolean);

    if (!fn) {
        throw new Error(
            `Instruction for updating root table list not found. Tried: ${candidates.join(", ")}`
        );
    }

    let ix;
    const seedBuffers = tableNames.map((s) => Buffer.from(deriveSeedBytes(s)));
    try {
        ix = await fn(seedBuffers)
            .accounts({
                root: rootPda,
                signer: signerPk,
            })
            .instruction();
    } catch (e) {
        ix = await fn(tableNames)
            .accounts({
                root: rootPda,
                signer: signerPk,
            })
            .instruction();
    }

    const tx = new Transaction({feePayer: signerPk});
    tx.add(ix);

    const signature = await sendTx(connection, tx, keypair);
    return {signature, root: rootPda};
}
