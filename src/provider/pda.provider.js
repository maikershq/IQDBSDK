"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.pdaRoot = pdaRoot;
exports.pdaTxRef = pdaTxRef;
exports.pdaTargetTxRef = pdaTargetTxRef;
exports.pdaTable = pdaTable;
exports.pdaInstructionTable = pdaInstructionTable;
exports.pdaExternalRecord = pdaExternalRecord;
exports.pdaExternalRecordFromStrings = pdaExternalRecordFromStrings;
exports.pdaExtTable = pdaExtTable;
// src/Lprovider/pdaprovider.ts
const web3_js_1 = require("@solana/web3.js");
const configs_1 = require("../configs");
const seed_1 = require("../utils/seed");
const PROGRAM_ID = new web3_js_1.PublicKey(configs_1.configs.programId);
// PDA helpers calculated with program id from IDL (must match on-chain seeds)
// function pdaRootDyn(programId: PublicKey, signer: PublicKey) {
//     return PublicKey.findProgramAddressSync(
//         [Buffer.from('iqdb-root'), programId.toBuffer(), signer.toBuffer()],
//         programId
//     )[0]
// }
function pdaTxRefDyn(programId, signer) {
    return web3_js_1.PublicKey.findProgramAddressSync([Buffer.from('iqdb-txref'), programId.toBuffer(), signer.toBuffer()], programId)[0];
}
function pdaTargetTxRefDyn(programId, signer) {
    return web3_js_1.PublicKey.findProgramAddressSync([Buffer.from('iqdb-txref'), programId.toBuffer(), signer.toBuffer(), Buffer.from('target')], programId)[0];
}
function pdaTableDyn(programId, rootPk, tableName) {
    const tableSeed = (0, seed_1.deriveSeedBytes)(tableName);
    return web3_js_1.PublicKey.findProgramAddressSync([Buffer.from('iqdb-table'), programId.toBuffer(), rootPk.toBuffer(), Buffer.from(tableSeed)], programId)[0];
}
function pdaInstructionTableDyn(programId, rootPk, tableName) {
    const tableSeed = (0, seed_1.deriveSeedBytes)(tableName);
    return web3_js_1.PublicKey.findProgramAddressSync([
        Buffer.from('iqdb-table'),
        programId.toBuffer(),
        rootPk.toBuffer(),
        Buffer.from(tableSeed),
        Buffer.from('instruction'),
    ], programId)[0];
}
function pdaExtTableDyn(programId, rootPk, tableName) {
    const tableNameBytes = (0, seed_1.deriveSeedBytes)(tableName);
    return web3_js_1.PublicKey.findProgramAddressSync([
        Buffer.from('iqdb-table'),
        programId.toBuffer(),
        rootPk.toBuffer(),
        Buffer.from(tableNameBytes),
    ], programId)[0];
}
function pdaExtInstructionTableDyn(programId, rootPk, tableName) {
    const tableNameBytes = (0, seed_1.deriveSeedBytes)(tableName);
    return web3_js_1.PublicKey.findProgramAddressSync([
        Buffer.from('iqdb-table'),
        programId.toBuffer(),
        rootPk.toBuffer(),
        Buffer.from(tableNameBytes),
        Buffer.from('instruction'),
    ], programId)[0];
}
function pdaRoot(signer) {
    return web3_js_1.PublicKey.findProgramAddressSync([Buffer.from(configs_1.configs.rootSeed), PROGRAM_ID.toBuffer(), signer.toBuffer()], PROGRAM_ID)[0];
}
function pdaTxRef(signer) {
    return web3_js_1.PublicKey.findProgramAddressSync([Buffer.from(configs_1.configs.txRefSeed), PROGRAM_ID.toBuffer(), signer.toBuffer()], PROGRAM_ID)[0];
}
function pdaTargetTxRef(signer) {
    return web3_js_1.PublicKey.findProgramAddressSync([
        Buffer.from(configs_1.configs.txRefSeed),
        PROGRAM_ID.toBuffer(),
        signer.toBuffer(),
        Buffer.from(configs_1.configs.targetSeed),
    ], PROGRAM_ID)[0];
}
function ensureSeedBytes(input) {
    if (typeof input === "string") {
        return (0, seed_1.deriveSeedBytes)(input);
    }
    return input;
}
function pdaTable(root, tableName) {
    const tableSeed = ensureSeedBytes(tableName);
    return web3_js_1.PublicKey.findProgramAddressSync([
        Buffer.from(configs_1.configs.tableSeed),
        PROGRAM_ID.toBuffer(),
        root.toBuffer(),
        Buffer.from(tableSeed),
    ], PROGRAM_ID)[0];
}
function pdaInstructionTable(root, tableName) {
    const tableSeed = ensureSeedBytes(tableName);
    return web3_js_1.PublicKey.findProgramAddressSync([
        Buffer.from(configs_1.configs.tableSeed),
        PROGRAM_ID.toBuffer(),
        root.toBuffer(),
        Buffer.from(tableSeed),
        Buffer.from(configs_1.configs.instructionSeed),
    ], PROGRAM_ID)[0];
}
/**
 * pdaExternalRecord
 *  tableSeed, PROGRAM_ID, root, baseTableName, idValue, extTableName
 */
function pdaExternalRecord(root, baseTableSeed, idValueBytes, extTableSeed) {
    return web3_js_1.PublicKey.findProgramAddressSync([
        Buffer.from(configs_1.configs.tableSeed),
        PROGRAM_ID.toBuffer(),
        root.toBuffer(),
        Buffer.from(ensureSeedBytes(baseTableSeed)),
        Buffer.from(idValueBytes),
        Buffer.from(ensureSeedBytes(extTableSeed)),
    ], PROGRAM_ID)[0];
}
/**
 * pdaExternalRecordFromStrings
 */
function pdaExternalRecordFromStrings(root, baseTableName, idValue, extTableName) {
    const baseSeed = ensureSeedBytes(baseTableName);
    const extSeed = ensureSeedBytes(extTableName);
    return pdaExternalRecord(root, baseSeed, Buffer.from(idValue, "utf8"), extSeed);
}
function pdaExtTable(root, tableName) {
    const tableSeed = ensureSeedBytes(tableName);
    return web3_js_1.PublicKey.findProgramAddressSync([
        Buffer.from(configs_1.configs.tableSeed),
        PROGRAM_ID.toBuffer(),
        root.toBuffer(),
        Buffer.from(tableSeed),
    ], PROGRAM_ID)[0];
}
