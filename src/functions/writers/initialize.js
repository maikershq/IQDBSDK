"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.initializeRoot = initializeRoot;
exports.updateTable = updateTable;
const pda_provider_1 = require("../../provider/pda.provider");
const anchorItems_1 = require("../../utils/anchorItems");
const web3_js_1 = require("@solana/web3.js");
const seed_1 = require("../../utils/seed");
const bytes_1 = require("../../utils/bytes");
const table_1 = require("./table");
const solana_tx_1 = require("../../utils/solana-tx");
const enc = new TextEncoder();
/**
 * initializeRootWeb
 * - Initialize root/txRef PDAs for the wallet owner
 */
async function initializeRoot(signer) {
    const rootPda = (0, pda_provider_1.pdaRoot)(signer);
    const txRefPda = (0, pda_provider_1.pdaTxRef)(signer);
    const targetTxRefPda = (0, pda_provider_1.pdaTargetTxRef)(signer);
    const program = await (0, anchorItems_1.getProgram)();
    // Resolve method name dynamically (camelCase or snake_case)
    const methods = program.methods;
    const init = methods?.initializeRoot ?? methods?.initialize_root;
    if (!init) {
        throw new Error('Instruction "initializeRoot" (or initialize_root) not found in IDL');
    }
    const ix = await init()
        .accounts({
        root: rootPda,
        tx_ref: txRefPda,
        target_tx_ref: targetTxRefPda,
        signer,
        system_program: web3_js_1.SystemProgram.programId,
    })
        .instruction();
    const tx = new web3_js_1.Transaction({ feePayer: signer });
    tx.add(ix);
    return tx;
}
async function updateTable(tableName, columnNames, idCol, extKeys = []) {
    const provider = (0, anchorItems_1.getProvider)();
    const { connection } = provider;
    const signer = provider.wallet;
    const keypair = signer.payer;
    const signerPk = signer.publicKey;
    const rootPda = (0, pda_provider_1.pdaRoot)(signerPk);
    const tableSeedBytes = (0, seed_1.deriveSeedBytes)(tableName);
    const tablePda = (0, pda_provider_1.pdaTable)(rootPda, tableSeedBytes);
    const tableInfo = await connection.getAccountInfo(tablePda);
    if (!tableInfo) {
        const program = (0, anchorItems_1.getProgram)();
        try {
            const rootAcc = program.account.root?.fetchNullable
                ? // @ts-ignore
                    await program.account.root.fetchNullable(rootPda)
                : await program.account.root.fetch(rootPda);
            const rawSeeds = Array.isArray(rootAcc?.table_seeds)
                ? rootAcc.table_seeds
                : Array.isArray(rootAcc?.tableSeeds)
                    ? rootAcc.tableSeeds
                    : [];
            let existingNames = [];
            if (rawSeeds.length > 0) {
                existingNames = await Promise.all(rawSeeds.map(async (seed) => {
                    const seedBytes = (0, bytes_1.toU8)(seed);
                    const seedHex = Buffer.from(seedBytes).toString("hex");
                    try {
                        const tablePk = (0, pda_provider_1.pdaTable)(rootPda, seedBytes);
                        const tableAcc = await program.account?.table?.fetch?.(tablePk);
                        const decodedName = tableAcc?.name ? (0, bytes_1.toStr)(tableAcc.name) : undefined;
                        return decodedName || seedHex;
                    }
                    catch {
                        return seedHex;
                    }
                }));
            }
            else {
                existingNames = Array.isArray(rootAcc?.table_names)
                    ? rootAcc.table_names.map((v) => (0, bytes_1.toStr)(v))
                    : Array.isArray(rootAcc?.tableNames)
                        ? rootAcc.tableNames.map((v) => (0, bytes_1.toStr)(v))
                        : [];
            }
            throw new Error(`Table '${tableName}' does not exist. Existing tables in root: [${existingNames.join(", ")}]`);
        }
        catch (e) {
            throw new Error(`Table '${tableName}' does not exist and root account could not be decoded.`);
        }
    }
    const resolvedIdCol = (idCol ?? columnNames[0] ?? "").trim();
    if (!resolvedIdCol) {
        throw new Error("id_col is required when updating: provide explicitly or include at least one column to default to the first column.");
    }
    const updTx = await (0, table_1.buildUpdateTableTx)(signerPk, rootPda, tableName, columnNames, resolvedIdCol, extKeys ?? []);
    const signature = await (0, solana_tx_1.sendTx)(connection, updTx, keypair);
    return { signature, root: rootPda, table: tablePda };
}
