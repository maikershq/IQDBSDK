"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildUpdateTableTx = buildUpdateTableTx;
exports.buildCreateTableTx = buildCreateTableTx;
exports.buildCreateExtTableTx = buildCreateExtTableTx;
const web3_js_1 = require("@solana/web3.js");
const pda_provider_1 = require("../../provider/pda.provider");
const anchorItems_1 = require("../../utils/anchorItems");
const seed_1 = require("../../utils/seed");
async function buildUpdateTableTx(signer, root, tableName, columnNames, idCol, extKeys = []) {
    const program = await (0, anchorItems_1.getProgram)();
    // PDAs
    const tableSeedBytes = (0, seed_1.deriveSeedBytes)(tableName);
    const table = (0, pda_provider_1.pdaTable)(root, tableSeedBytes);
    // Resolve method name variants from IDL
    const methods = program.methods;
    const upd = methods?.update_table ??
        methods?.updateTable ??
        methods?.updateTableColumns ??
        methods?.update_table_columns ??
        methods?.setTableColumns ??
        methods?.set_table_columns ??
        methods?.updateColumns ??
        methods?.update_columns;
    if (!upd) {
        throw new Error("Instruction for updating columns not found (tried: update_table/updateTable/updateTableColumns/update_table_columns/setTableColumns/set_table_columns/updateColumns/update_columns)");
    }
    // Args
    const tableSeedBuf = Buffer.from(tableSeedBytes);
    const tableNameBuf = Buffer.from(tableName, "utf8");
    const columnBufs = columnNames.map((s) => Buffer.from(s, "utf8"));
    const resolvedIdCol = (idCol ?? columnNames[0] ?? "").trim();
    if (!resolvedIdCol) {
        throw new Error("id_col is required when updating: provide explicitly or include at least one column to default to the first column.");
    }
    const idColBuf = Buffer.from(resolvedIdCol, "utf8");
    const extBufs = (extKeys || []).map((s) => Buffer.from(s, "utf8"));
    // Instruction
    const ix = await upd(tableSeedBuf, tableNameBuf, columnBufs, idColBuf, extBufs)
        .accounts({
        root,
        table,
        signer,
    })
        .instruction();
    const tx = new web3_js_1.Transaction({ feePayer: signer });
    tx.add(ix);
    return tx;
}
async function buildCreateTableTx(signer, tableName, columnNames, options) {
    const program = await (0, anchorItems_1.getProgram)();
    const root = (0, pda_provider_1.pdaRoot)(signer);
    const table = (0, pda_provider_1.pdaTable)(root, tableName);
    const instTable = (0, pda_provider_1.pdaInstructionTable)(root, tableName);
    const methods = program.methods;
    const create = methods?.create_table ?? methods?.createTable;
    if (!create) {
        throw new Error('Instruction "create_table" not found in IDL');
    }
    const tableSeed = (0, seed_1.deriveSeedBytes)(tableName);
    const tableSeedBuf = Buffer.from(tableSeed);
    const nameBuf = Buffer.from(tableName, 'utf8');
    const colBufs = columnNames.map((s) => Buffer.from(s, 'utf8'));
    const idOpt = options?.idColumn;
    const idName = typeof idOpt === 'string'
        ? idOpt
        : typeof idOpt === 'number' && columnNames[idOpt]
            ? columnNames[idOpt]
            : columnNames[0];
    if (!idName)
        throw new Error('idColumn is required to create table');
    const idColBuf = Buffer.from(idName, 'utf8');
    const extKeys = options?.extKeys ?? [];
    const extKeysBufs = extKeys.map((s) => Buffer.from(String(s), 'utf8'));
    const ix = await create(tableSeedBuf, nameBuf, colBufs, idColBuf, extKeysBufs)
        .accounts({
        root,
        signer,
        table,
        instruction_table: instTable,
        system_program: web3_js_1.SystemProgram.programId,
    })
        .instruction();
    const tx = new web3_js_1.Transaction({ feePayer: signer });
    tx.add(ix);
    return tx;
}
async function buildCreateExtTableTx(signer, root, tableName, columnNames, idCol, extKeys = []) {
    const tableSeedBytes = (0, seed_1.deriveSeedBytes)(tableName);
    const table = (0, pda_provider_1.pdaTable)(root, tableSeedBytes);
    const instructionTable = (0, pda_provider_1.pdaInstructionTable)(root, tableSeedBytes);
    const tableSeedBuf = Buffer.from(tableSeedBytes);
    const tableNameBuf = Buffer.from(tableName, "utf8");
    const columnBufs = columnNames.map((s) => Buffer.from(s, "utf8"));
    const resolvedIdCol = (idCol ?? columnNames[0] ?? "").trim();
    if (!resolvedIdCol) {
        throw new Error("id_col is required for extension table: provide explicitly or include at least one column to default to the first column.");
    }
    const idColBuf = Buffer.from(resolvedIdCol, "utf8");
    const extBufs = (extKeys || []).map((s) => Buffer.from(s, "utf8"));
    const program = await (0, anchorItems_1.getProgram)();
    const methods = program.methods;
    const createExt = methods?.createExtTable ?? methods?.create_ext_table;
    if (!createExt) {
        throw new Error("Instruction for creating extension table not found (tried: createExtTable/create_ext_table)");
    }
    const ix = await createExt(tableSeedBuf, tableNameBuf, columnBufs, idColBuf, extBufs)
        .accounts({
        signer,
        root,
        table,
        instruction_table: instructionTable,
        system_program: web3_js_1.SystemProgram.programId,
    })
        .instruction();
    const tx = new web3_js_1.Transaction({ feePayer: signer });
    tx.add(ix);
    return tx;
}
