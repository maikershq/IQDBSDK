import * as anchor from '@coral-xyz/anchor';
import { AnchorProvider, Program, BorshAccountsCoder, BorshInstructionCoder } from '@coral-xyz/anchor';
import * as _solana_web3_js from '@solana/web3.js';
import { PublicKey, Connection, Transaction } from '@solana/web3.js';
import * as _coral_xyz_anchor_dist_cjs_provider from '@coral-xyz/anchor/dist/cjs/provider';

type Row = Record<string, any>;

type CreateTableResult = {
    initialized: boolean;
    initSignature?: string;
    createSignature: string;
    root: PublicKey;
    table: PublicKey;
};
type UpdateColumnsResult = {
    signature: string;
    root: PublicKey;
    table: PublicKey;
};
type UpdateTableListResult = {
    signature: string;
    root: PublicKey;
};
type RowWithMeta = Row & {
    __txSignature?: string;
};
interface BaseTableInfo {
    name: string;
    seedHex: string;
    idCol?: string;
    extKeys: string[];
    rows: RowWithMeta[];
}
interface ExtTableInfo {
    name: string;
    seedHex: string;
    extKey: string;
    rowId: string;
    rows: RowWithMeta[];
}
interface ReadRowsWithExtResult {
    base: BaseTableInfo;
    ext: ExtTableInfo[];
    groupedByRowId: Record<string, {
        base?: RowWithMeta;
        ext: Record<string, RowWithMeta[]>;
    }>;
}
interface instructionRow {
    signature: string;
    content: any;
}
interface sigContent {
    signature: string;
    content: any;
}

declare function createTable(tableName: string, columnNames: string[], idCol?: string, extKeys?: string[]): Promise<CreateTableResult>;
declare function createExtTable(baseTableName: string, rowId: string, extKey: string, extColumns: string[], idCol?: string, extKeysForExt?: string[]): Promise<CreateTableResult>;
declare function ensureRoot(): Promise<void>;
/**
 * 1) Ensure table (single line usage): await ensureTable("IQTeams", ["name","gender"], "name")
 */
declare function ensureTable(tableName: string, columns: string[], idCol: string): Promise<void>;
declare function ensureExtTable(base: string, rowId: string, extKey: string, columns: string[], idCol: string): Promise<string>;
/**
 * 3) Write row (single line usage): await writeRowSimple("IQTeams", "{ name:'Zo', gender:'girl' }")
 */
declare function writeRow(tableName: string, rowJson: string): Promise<void>;
declare function pushInstruction(tableName: string, targetTxSig: string, beforeStr: string, afterStr: string): Promise<string>;
declare function updateTableList(tableNames: string[]): Promise<UpdateTableListResult>;

declare function getProvider(): AnchorProvider;
declare function getProgram(): Program;
declare function getCtx(): {
    provider: AnchorProvider;
    connection: Connection;
    signer: _coral_xyz_anchor_dist_cjs_provider.Wallet;
    keypair: any;
    signerPk: PublicKey;
    rootPda: PublicKey;
    txRefPda: PublicKey;
};

declare function listRootTables(): Promise<{
    name: string;
    seedHex: string;
}[]>;
/**
 * Read table meta (columns, id_col, ext_keys)
 * - decode columns
 * - fallback id_col to the first column if missing
 */
declare function readTableMeta(tableName: string): Promise<{
    idCol?: string;
    extKeys: string[];
    columns: string[];
}>;

declare function readRootAndTables(connection: Connection, coder: BorshAccountsCoder, user: PublicKey): Promise<{
    tableSeeds: string[];
    globalTableSeeds: string[];
}>;
declare function collectRowsFromTxRef(connection: Connection, programId: PublicKey, ixCoder: BorshInstructionCoder, txRefPda: PublicKey, maxCount: number): Promise<Record<string, Row[]>>;
declare function searchTableByName({ idlPath, userPubkey, programIdStr, tableName, tableSeed, maxTx }: {
    idlPath: string;
    userPubkey: string;
    programIdStr?: string;
    tableName?: string;
    tableSeed?: string;
    maxTx?: number;
}): Promise<{
    tableName: string;
    tableSeed: string;
    columns: string[];
    idCol: string | undefined;
    extKeys: string[];
    tablePda: anchor.web3.PublicKey;
    instPda: anchor.web3.PublicKey;
    rows: Row[];
    sigMap: Map<string, anchor.web3.ConfirmedSignatureInfo>;
    instruSigMap: Map<string, anchor.web3.ConfirmedSignatureInfo>;
    targets: anchor.web3.PublicKey[];
    instruTargets: anchor.web3.PublicKey[];
    instruRows: Row[];
    targetContent: instructionRow[];
    sigContentRows: sigContent[];
}>;
declare function getTableColumns({ idlPath, userPubkey, programIdStr, tableName, tableSeed, maxTx }: {
    idlPath: string;
    userPubkey: string;
    programIdStr?: string;
    tableName?: string;
    tableSeed?: string;
    maxTx?: number;
}): Promise<{
    tableName: string;
    tableSeed: string;
    columns: string[];
    tablePda: anchor.web3.PublicKey;
}>;
declare function readRowsByTable({ idlPath, userPubkey, programIdStr, tableName, maxTx, perTableLimit, }: {
    idlPath: string;
    userPubkey: string;
    programIdStr?: string;
    tableName: string;
    maxTx?: number;
    perTableLimit?: number;
}): Promise<Row[]>;
declare function readRowsByTableWithExt({ idlPath, userPubkey, programIdStr, tableName, maxTx, perTableLimit, }: {
    idlPath: string;
    userPubkey: string;
    programIdStr?: string;
    tableName: string;
    maxTx?: number;
    perTableLimit?: number;
}): Promise<ReadRowsWithExtResult>;

/**
 * initializeRootWeb
 * - Initialize root/txRef PDAs for the wallet owner
 */
declare function initializeRoot(signer: PublicKey): Promise<Transaction>;
declare function updateTable(tableName: string, columnNames: string[], idCol?: string, extKeys?: string[]): Promise<UpdateColumnsResult>;

type IQDBCtx = {
    connection?: unknown;
    wallet?: unknown;
    programId?: string;
    logger?: Partial<Record<"debug" | "info" | "warn" | "error", (...a: any[]) => void>>;
};
declare function createIQDB(ctx?: IQDBCtx): {
    ensureRoot: () => Promise<void>;
    ensureTable: (tableName: string, columns: string[], idCol: string) => Promise<void>;
    ensureExtTable: (base: string, rowId: string, extKey: string, columns: string[], idCol: string) => Promise<string>;
    createTable: (tableName: string, columnNames: string[], idCol?: string | undefined, extKeys?: string[] | undefined) => Promise<CreateTableResult>;
    createExtTable: (baseTableName: string, rowId: string, extKey: string, extColumns: string[], idCol?: string | undefined, extKeysForExt?: string[] | undefined) => Promise<CreateTableResult>;
    writeRow: (tableName: string, rowJson: string) => Promise<void>;
    pushInstruction: (tableName: string, targetTxSig: string, beforeStr: string, afterStr: string) => Promise<string>;
    updateTableList: (tableNames: string[]) => Promise<UpdateTableListResult>;
    listRootTables: () => Promise<{
        name: string;
        seedHex: string;
    }[]>;
    readTableMeta: (tableName: string) => Promise<{
        idCol?: string;
        extKeys: string[];
        columns: string[];
    }>;
    readRootAndTables: (connection: _solana_web3_js.Connection, coder: anchor.BorshAccountsCoder<string>, user: _solana_web3_js.PublicKey) => Promise<{
        tableSeeds: string[];
        globalTableSeeds: string[];
    }>;
    collectRowsFromTxRef: (connection: _solana_web3_js.Connection, programId: _solana_web3_js.PublicKey, ixCoder: anchor.BorshInstructionCoder, txRefPda: _solana_web3_js.PublicKey, maxCount: number) => Promise<Record<string, Row[]>>;
    getTableColumns: (a_0: {
        idlPath: string;
        userPubkey: string;
        programIdStr?: string;
        tableName?: string;
        tableSeed?: string;
        maxTx?: number;
    }) => Promise<{
        tableName: string;
        tableSeed: string;
        columns: string[];
        tablePda: _solana_web3_js.PublicKey;
    }>;
    searchTableByName: (a_0: {
        idlPath: string;
        userPubkey: string;
        programIdStr?: string;
        tableName?: string;
        tableSeed?: string;
        maxTx?: number;
    }) => Promise<{
        tableName: string;
        tableSeed: string;
        columns: string[];
        idCol: string | undefined;
        extKeys: string[];
        tablePda: _solana_web3_js.PublicKey;
        instPda: _solana_web3_js.PublicKey;
        rows: Row[];
        sigMap: Map<string, _solana_web3_js.ConfirmedSignatureInfo>;
        instruSigMap: Map<string, _solana_web3_js.ConfirmedSignatureInfo>;
        targets: _solana_web3_js.PublicKey[];
        instruTargets: _solana_web3_js.PublicKey[];
        instruRows: Row[];
        targetContent: instructionRow[];
        sigContentRows: sigContent[];
    }>;
    readRowsByTable: (a_0: {
        idlPath: string;
        userPubkey: string;
        programIdStr?: string;
        tableName: string;
        maxTx?: number;
        perTableLimit?: number;
    }) => Promise<Row[]>;
    initializeRoot: (signer: _solana_web3_js.PublicKey) => Promise<_solana_web3_js.Transaction>;
    updateTable: (tableName: string, columnNames: string[], idCol?: string | undefined, extKeys?: string[] | undefined) => Promise<UpdateColumnsResult>;
};
type IQDB = ReturnType<typeof createIQDB>;

export { type IQDB, type IQDBCtx, collectRowsFromTxRef, createExtTable, createIQDB, createTable, ensureExtTable, ensureRoot, ensureTable, getCtx, getProgram, getProvider, getTableColumns, initializeRoot, listRootTables, pushInstruction, readRootAndTables, readRowsByTable, readRowsByTableWithExt, readTableMeta, searchTableByName, updateTable, updateTableList, writeRow };
