import { Connection, PublicKey, sendAndConfirmTransaction, Transaction } from "@solana/web3.js";
import type { ParsedTransactionWithMeta, ConfirmedSignatureInfo } from "@solana/web3.js";

import { BorshInstructionCoder } from "@coral-xyz/anchor";
import bs58 from "bs58";
import { toU8 } from "./bytes";
export async function sendTx(connection: Connection, tx: Transaction, keypair: any) {
    return await sendAndConfirmTransaction(connection, tx, [keypair]);
}

export async function getSignaturesFor(address: PublicKey, connection: Connection, limit: number) {
    const out: ConfirmedSignatureInfo[] = [];
    let before: string | undefined = undefined;

    while (out.length < limit) {
        const chunk = await connection.getSignaturesForAddress(address, { limit: Math.min(1000, limit - out.length), before });
        if (chunk.length === 0) break;
        out.push(...chunk);
        before = chunk[chunk.length - 1].signature;
    }
    return out;
}

export function decodeAllIxsFromTx(
    tx: ParsedTransactionWithMeta,
    programIdB58: string,
    ixCoder: BorshInstructionCoder
) {
    const accKeys = tx.transaction?.message?.accountKeys ?? [];
    const out: { name: string, data: any }[] = [];

    const outer = tx.transaction?.message?.instructions ?? [];
    const innerGroups = tx.meta?.innerInstructions ?? [];
    const inner = innerGroups.flatMap(g => g.instructions ?? []);

    const all = [...outer, ...inner];

    for (const ix of all) {
        const pidIndex = (ix as any).programIdIndex;
        const pid = pidIndex != null ? (accKeys[pidIndex]?.pubkey || accKeys[pidIndex]) : (ix as any).programId;
        const pidB58 = typeof (pid as any)?.toBase58 === "function" ? (pid as any).toBase58() : String(pid);
        if (pidB58 !== programIdB58) continue;

        const data = (ix as any).data;
        if (!data) continue;

        try {
            const decoded = ixCoder.decode(typeof data === "string" ? data : bs58.encode(toU8(data)), "base58");
            if (decoded) out.push(decoded);
        } catch {
            // skip if not decodable by this IDL
        }
    }
    return out;
}
