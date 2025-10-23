// src/Lprovider/pdaprovider.ts
import { PublicKey } from "@solana/web3.js";
import { configs } from "../configs";
import { deriveSeedBytes } from "../utils/seed";

const PROGRAM_ID = new PublicKey(configs.programId);
// PDA helpers calculated with program id from IDL (must match on-chain seeds)
// function pdaRootDyn(programId: PublicKey, signer: PublicKey) {
//     return PublicKey.findProgramAddressSync(
//         [Buffer.from('iqdb-root'), programId.toBuffer(), signer.toBuffer()],
//         programId
//     )[0]
// }
function pdaTxRefDyn(programId: PublicKey, signer: PublicKey) {
    return PublicKey.findProgramAddressSync(
        [Buffer.from('iqdb-txref'), programId.toBuffer(), signer.toBuffer()],
        programId
    )[0]
}
function pdaTargetTxRefDyn(programId: PublicKey, signer: PublicKey) {
    return PublicKey.findProgramAddressSync(
        [Buffer.from('iqdb-txref'), programId.toBuffer(), signer.toBuffer(), Buffer.from('target')],
        programId
    )[0]
}
function pdaTableDyn(programId: PublicKey, rootPk: PublicKey, tableName: string) {
    const tableSeed = deriveSeedBytes(tableName)
    return PublicKey.findProgramAddressSync(
        [Buffer.from('iqdb-table'), programId.toBuffer(), rootPk.toBuffer(), Buffer.from(tableSeed)],
        programId
    )[0]
}
function pdaInstructionTableDyn(programId: PublicKey, rootPk: PublicKey, tableName: string) {
    const tableSeed = deriveSeedBytes(tableName)
    return PublicKey.findProgramAddressSync(
        [
            Buffer.from('iqdb-table'),
            programId.toBuffer(),
            rootPk.toBuffer(),
            Buffer.from(tableSeed),
            Buffer.from('instruction'),
        ],
        programId
    )[0]
}

function pdaExtTableDyn(programId: PublicKey, rootPk: PublicKey, tableName: string) {
    const tableNameBytes = deriveSeedBytes(tableName)
    return PublicKey.findProgramAddressSync(
        [
            Buffer.from('iqdb-table'),
            programId.toBuffer(),
            rootPk.toBuffer(),
            Buffer.from(tableNameBytes),
        ],
        programId
    )[0]
}

function pdaExtInstructionTableDyn(programId: PublicKey, rootPk: PublicKey, tableName: string) {
    const tableNameBytes = deriveSeedBytes(tableName)
    return PublicKey.findProgramAddressSync(
        [
            Buffer.from('iqdb-table'),
            programId.toBuffer(),
            rootPk.toBuffer(),
            Buffer.from(tableNameBytes),
            Buffer.from('instruction'),
        ],
        programId
    )[0]
}
export function pdaRoot(signer: PublicKey) {
  return PublicKey.findProgramAddressSync(
    [Buffer.from(configs.rootSeed), PROGRAM_ID.toBuffer(), signer.toBuffer()],
    PROGRAM_ID
  )[0];
}

export function pdaTxRef(signer: PublicKey) {
  return PublicKey.findProgramAddressSync(
    [Buffer.from(configs.txRefSeed), PROGRAM_ID.toBuffer(), signer.toBuffer()],
    PROGRAM_ID
  )[0];
}

export function pdaTargetTxRef(signer: PublicKey) {
  return PublicKey.findProgramAddressSync(
    [
      Buffer.from(configs.txRefSeed),
      PROGRAM_ID.toBuffer(),
      signer.toBuffer(),
      Buffer.from(configs.targetSeed),
    ],
    PROGRAM_ID
  )[0];
}

function ensureSeedBytes(input: string | Uint8Array): Uint8Array {
  if (typeof input === "string") {
    return deriveSeedBytes(input);
  }
  return input;
}

export function pdaTable(root: PublicKey, tableName: string | Uint8Array) {
  const tableSeed = ensureSeedBytes(tableName);
  return PublicKey.findProgramAddressSync(
    [
      Buffer.from(configs.tableSeed),
      PROGRAM_ID.toBuffer(),
      root.toBuffer(),
      Buffer.from(tableSeed),
    ],
    PROGRAM_ID
  )[0];
}

export function pdaInstructionTable(root: PublicKey, tableName: string | Uint8Array) {
  const tableSeed = ensureSeedBytes(tableName);
  return PublicKey.findProgramAddressSync(
    [
      Buffer.from(configs.tableSeed),
      PROGRAM_ID.toBuffer(),
      root.toBuffer(),
      Buffer.from(tableSeed),
      Buffer.from(configs.instructionSeed),
    ],
    PROGRAM_ID
  )[0];
}

/**
 * pdaExternalRecord
 *  tableSeed, PROGRAM_ID, root, baseTableName, idValue, extTableName
 */
export function pdaExternalRecord(
  root: PublicKey,
  baseTableSeed: string | Uint8Array,
  idValueBytes: Uint8Array,
  extTableSeed: string | Uint8Array
) {
  return PublicKey.findProgramAddressSync(
    [
      Buffer.from(configs.tableSeed),
      PROGRAM_ID.toBuffer(),
      root.toBuffer(),
      Buffer.from(ensureSeedBytes(baseTableSeed)),
      Buffer.from(idValueBytes),
      Buffer.from(ensureSeedBytes(extTableSeed)),
    ],
    PROGRAM_ID
  )[0];
}

/**
 * pdaExternalRecordFromStrings
 */
export function pdaExternalRecordFromStrings(
  root: PublicKey,
  baseTableName: string,
  idValue: string,
  extTableName: string
) {
  const baseSeed = ensureSeedBytes(baseTableName);
  const extSeed = ensureSeedBytes(extTableName);
  return pdaExternalRecord(
    root,
    baseSeed,
    Buffer.from(idValue, "utf8"),
    extSeed
  );
}

export function pdaExtTable(root: PublicKey, tableName: string | Uint8Array) {
  const tableSeed = ensureSeedBytes(tableName);
  return PublicKey.findProgramAddressSync(
    [
      Buffer.from(configs.tableSeed),
      PROGRAM_ID.toBuffer(),
      root.toBuffer(),
      Buffer.from(tableSeed),
    ],
    PROGRAM_ID
  )[0];
}
