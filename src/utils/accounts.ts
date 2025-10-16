import { BorshAccountsCoder } from "@coral-xyz/anchor";
import { Connection, PublicKey } from "@solana/web3.js";

export type AccountName = "Root" | "Table" | "TxRef" | "InstructionTable";

export async function fetchAndDecode<T = any>(
    connection: Connection,
    coder: BorshAccountsCoder,
    pubkey: PublicKey,
    accountName: AccountName
): Promise<T | null> {
    const info = await connection.getAccountInfo(pubkey);
    if (!info) return null;
    return coder.decode(accountName, info.data) as T;
}
