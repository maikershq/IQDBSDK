import { PublicKey } from "@solana/web3.js";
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