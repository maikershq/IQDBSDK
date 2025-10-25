"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createTable = createTable;
exports.createExtTable = createExtTable;
exports.ensureRoot = ensureRoot;
exports.ensureTable = ensureTable;
exports.ensureExtTable = ensureExtTable;
exports.writeRow = writeRow;
exports.pushInstruction = pushInstruction;
exports.updateTableList = updateTableList;
const solana_tx_1 = require("../../utils/solana-tx");
const initialize_1 = require("./initialize");
const anchorItems_1 = require("../../utils/anchorItems");
const pda_provider_1 = require("../../provider/pda.provider");
const seed_1 = require("../../utils/seed");
const table_1 = require("./table");
const insertRow_1 = require("./insertRow");
const json_1 = require("../../utils/json");
const web3_js_1 = require("@solana/web3.js");
const readHandlerfunction_1 = require("../readers/readHandlerfunction");
async function createTable(tableName, columnNames, idCol, extKeys = []) {
    const provider = (0, anchorItems_1.getProvider)();
    const { connection } = provider;
    const signer = provider.wallet;
    const keypair = signer.payer;
    const signerPk = signer.publicKey;
    const rootPda = (0, pda_provider_1.pdaRoot)(signerPk);
    const tableSeedBytes = (0, seed_1.deriveSeedBytes)(tableName);
    const tablePda = (0, pda_provider_1.pdaTable)(rootPda, tableSeedBytes);
    const rootInfo = await connection.getAccountInfo(rootPda);
    let initSignature;
    let initialized = false;
    if (!rootInfo) {
        const initTx = await (0, initialize_1.initializeRoot)(signerPk);
        initSignature = await (0, solana_tx_1.sendTx)(connection, initTx, keypair);
        initialized = true;
    }
    const resolvedIdCol = (idCol ?? columnNames[0] ?? "").trim();
    if (!resolvedIdCol) {
        throw new Error("id_col is required: provide explicitly or include at least one column to default to the first column.");
    }
    const crtTx = await (0, table_1.buildCreateTableTx)(signerPk, tableName, columnNames, {
        idColumn: resolvedIdCol,
        extKeys: extKeys
    });
    const createSignature = await (0, solana_tx_1.sendTx)(connection, crtTx, keypair);
    return {
        initialized,
        initSignature,
        createSignature,
        root: rootPda,
        table: tablePda,
    };
}
async function createExtTable(baseTableName, rowId, extKey, extColumns, idCol, extKeysForExt = []) {
    const provider = (0, anchorItems_1.getProvider)();
    const { connection } = provider;
    const signer = provider.wallet;
    const keypair = signer.payer;
    const signerPk = signer.publicKey;
    const rootPda = (0, pda_provider_1.pdaRoot)(signerPk);
    const rootInfo = await connection.getAccountInfo(rootPda);
    let initSignature;
    let initialized = false;
    if (!rootInfo) {
        const initTx = await (0, initialize_1.initializeRoot)(signerPk);
        initSignature = await (0, solana_tx_1.sendTx)(connection, initTx, keypair);
        initialized = true;
    }
    const extTableName = `${baseTableName}/${rowId}/${extKey}`;
    const tableSeedBytes = (0, seed_1.deriveSeedBytes)(extTableName);
    const tablePda = (0, pda_provider_1.pdaTable)(rootPda, tableSeedBytes);
    const resolvedIdCol = (idCol ?? extColumns[0] ?? "").trim();
    if (!resolvedIdCol) {
        throw new Error("id_col is required for extension table: provide explicitly or include at least one column to default to the first column.");
    }
    const crtTx = await (0, table_1.buildCreateExtTableTx)(signerPk, rootPda, extTableName, extColumns, resolvedIdCol, (extKeysForExt ?? []));
    const createSignature = await (0, solana_tx_1.sendTx)(connection, crtTx, keypair);
    return {
        initialized,
        initSignature,
        createSignature,
        root: rootPda,
        table: tablePda,
    };
}
async function ensureRoot() {
    const { connection, signerPk, keypair, rootPda } = (0, anchorItems_1.getCtx)();
    console.log("== Ensure Root ==");
    const info = await connection.getAccountInfo(rootPda);
    if (info) {
        console.log(`Root exists. Skip init: ${rootPda.toBase58()}`);
        return;
    }
    const initTx = await (0, initialize_1.initializeRoot)(signerPk);
    const sig = await (0, solana_tx_1.sendTx)(connection, initTx, keypair);
    console.log("initialize_root tx:", sig);
}
/**
 * 1) Ensure table (single line usage): await ensureTable("IQTeams", ["name","gender"], "name")
 */
async function ensureTable(tableName, columns, idCol) {
    const { connection, rootPda } = (0, anchorItems_1.getCtx)();
    console.log(`== Ensure Table: ${tableName} ==`);
    const seed = (0, seed_1.deriveSeedBytes)(tableName);
    const tablePda = (0, pda_provider_1.pdaTable)(rootPda, seed);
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
async function ensureExtTable(base, rowId, extKey, columns, idCol) {
    const { connection, rootPda } = (0, anchorItems_1.getCtx)();
    const extName = `${base}/${rowId}/${extKey}`;
    console.log(`== Ensure Ext Table: ${extName} ==`);
    const seed = (0, seed_1.deriveSeedBytes)(extName);
    const tablePda = (0, pda_provider_1.pdaTable)(rootPda, seed);
    const info = await connection.getAccountInfo(tablePda);
    if (info) {
        console.log(`${extName} already exists. Skip create.`);
    }
    else {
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
        const baseMeta = await (0, readHandlerfunction_1.readTableMeta)(base);
        const baseColumns = baseMeta.columns;
        const baseIdCol = baseMeta.idCol || baseColumns[0] || idCol;
        const currentExt = baseMeta.extKeys || [];
        if (baseColumns.length === 0 || !baseIdCol) {
            console.log(`Skip updating base ext_keys: missing columns or id_col for '${base}'.`);
        }
        else if (!currentExt.includes(extKey)) {
            const updatedExt = [...currentExt, extKey];
            const upd = await (0, initialize_1.updateTable)(base, baseColumns, baseIdCol, updatedExt);
            console.log(`Updated '${base}' ext_keys -> [${updatedExt.join(", ")}] (sig: ${upd.signature})`);
        }
    }
    catch (e) {
        console.log(`Warning: failed to ensure base ext_keys for '${base}': ${e?.message || e}`);
    }
    return extName;
}
/**
 * 3) Write row (single line usage): await writeRowSimple("IQTeams", "{ name:'Zo', gender:'girl' }")
 */
async function writeRow(tableName, rowJson) {
    const { connection, signerPk, keypair, rootPda, txRefPda } = (0, anchorItems_1.getCtx)();
    const seed = (0, seed_1.deriveSeedBytes)(tableName);
    const tablePda = (0, pda_provider_1.pdaTable)(rootPda, seed);
    const tx = await (0, insertRow_1.buildWriteRowTx)(signerPk, rootPda, tablePda, txRefPda, tableName, rowJson);
    const sig = await (0, solana_tx_1.sendTx)(connection, tx, keypair);
    console.log(`${tableName} write_row tx:`, sig);
}
async function pushInstruction(tableName, targetTxSig, beforeStr, afterStr) {
    const { connection, signerPk, keypair, rootPda } = (0, anchorItems_1.getCtx)();
    const instructionTable = (0, pda_provider_1.pdaInstructionTable)(rootPda, (0, seed_1.deriveSeedBytes)(tableName));
    const txRef = (0, pda_provider_1.pdaTxRef)(signerPk);
    const targetTxRef = (0, pda_provider_1.pdaTargetTxRef)(signerPk);
    const contentJson = (0, json_1.buildInstructionPayload)(beforeStr, afterStr);
    const tx = await (0, insertRow_1.buildPushDbInstructionTx)(signerPk, rootPda, instructionTable, txRef, targetTxRef, tableName, targetTxSig, contentJson);
    const sig = await (0, solana_tx_1.sendTx)(connection, tx, keypair);
    console.log(`database_instruction (${contentJson ? "update" : "delete"}) tx:`, sig);
    return sig;
}
async function updateTableList(tableNames) {
    const provider = (0, anchorItems_1.getProvider)();
    const { connection } = provider;
    const signer = provider.wallet;
    const keypair = signer.payer;
    const signerPk = signer.publicKey;
    const rootPda = (0, pda_provider_1.pdaRoot)(signerPk);
    const program = (0, anchorItems_1.getProgram)();
    const methods = program.methods;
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
    const fn = candidates.map((n) => methods?.[n]).find(Boolean);
    if (!fn) {
        throw new Error(`Instruction for updating root table list not found. Tried: ${candidates.join(", ")}`);
    }
    let ix;
    const seedBuffers = tableNames.map((s) => Buffer.from((0, seed_1.deriveSeedBytes)(s)));
    try {
        ix = await fn(seedBuffers)
            .accounts({
            root: rootPda,
            signer: signerPk,
        })
            .instruction();
    }
    catch (e) {
        ix = await fn(tableNames)
            .accounts({
            root: rootPda,
            signer: signerPk,
        })
            .instruction();
    }
    const tx = new web3_js_1.Transaction({ feePayer: signerPk });
    tx.add(ix);
    const signature = await (0, solana_tx_1.sendTx)(connection, tx, keypair);
    return { signature, root: rootPda };
}
