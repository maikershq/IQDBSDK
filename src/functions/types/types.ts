import { PublicKey } from "@solana/web3.js";
import type { Row } from "../../utils/json";
export type CreateTableResult = {
    initialized: boolean;
    initSignature?: string;
    createSignature: string;
    root: PublicKey;
    table: PublicKey;
};

export type UpdateColumnsResult = {
    signature: string;
    root: PublicKey;
    table: PublicKey;
};

export type UpdateTableListResult = {
    signature: string;
    root: PublicKey;
};

export  type RowWithMeta = Row & { __txSignature?: string };

export interface BaseTableInfo {
    name: string;
    seedHex: string;
    idCol?: string;
    extKeys: string[];
    rows: RowWithMeta[];
}

export interface ExtTableInfo {
    name: string;   // "TableName/<rowId>/<extKey>"
    seedHex: string;
    extKey: string;
    rowId: string;
    rows: RowWithMeta[];
}

export interface ReadRowsWithExtResult {
    base: BaseTableInfo;
    ext: ExtTableInfo[];   // 평탄 리스트
    groupedByRowId: Record<string, { base?: RowWithMeta; ext: Record<string, RowWithMeta[]> }>;
}
export interface instructionRow {
    signature: string;
    content: any;
}
export interface sigContent {
    signature: string;
    content: any;
}

