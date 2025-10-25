import {pdaInstructionTable, pdaRoot, pdaTable, pdaTargetTxRef, pdaTxRef} from "../../provider/pda.provider";
import {getProgram, getProvider} from "../../utils/anchorItems";
import {
    Transaction,
    PublicKey,
    SystemProgram
} from "@solana/web3.js";
import {web3} from "@coral-xyz/anchor";
import {deriveSeedBytes} from "../../utils/seed";
import {toStr, toU8} from "../../utils/bytes";
import {buildUpdateTableTx} from "./table";
import {sendTx} from "../../utils/solana-tx";
import type { UpdateColumnsResult } from "../types/types";
const enc = new TextEncoder();


/**
 * initializeRootWeb
 * - Initialize root/txRef PDAs for the wallet owner
 */
export async function initializeRoot(signer: PublicKey) {
    const rootPda = pdaRoot(signer);
    const txRefPda = pdaTxRef(signer);
    const targetTxRefPda = pdaTargetTxRef(signer);
    const program = await getProgram();

    // Resolve method name dynamically (camelCase or snake_case)
    const methods = (program as any).methods as Record<string, any>
    const init = methods?.initializeRoot ?? methods?.initialize_root
    if (!init) {
        throw new Error('Instruction "initializeRoot" (or initialize_root) not found in IDL')
    }

    const ix = await init()
        .accounts({
            root: rootPda,
            tx_ref: txRefPda,
            target_tx_ref: targetTxRefPda,
            signer,
            system_program: SystemProgram.programId,
        })
        .instruction()

    const tx = new Transaction({feePayer: signer});
    tx.add(ix);
    return tx;
}

export async function updateTable(tableName: string, columnNames: string[], idCol?: string, extKeys: string[] = []): Promise<UpdateColumnsResult> {
    const provider = getProvider();
    const {connection} = provider;
    const signer = provider.wallet;
    const keypair = (signer as any).payer;
    const signerPk = signer.publicKey;

    const rootPda = pdaRoot(signerPk);
    const tableSeedBytes = deriveSeedBytes(tableName);
    const tablePda = pdaTable(rootPda, tableSeedBytes);

    const tableInfo = await connection.getAccountInfo(tablePda);
    if (!tableInfo) {
        const program = getProgram();
        try {
            const rootAcc: any = (program.account as any).root?.fetchNullable
                ? // @ts-ignore
                await (program.account as any).root.fetchNullable(rootPda)
                : await (program.account as any).root.fetch(rootPda);

            const rawSeeds: any[] = Array.isArray(rootAcc?.table_seeds)
                ? rootAcc.table_seeds
                : Array.isArray(rootAcc?.tableSeeds)
                    ? rootAcc.tableSeeds
                    : [];

            let existingNames: string[] = [];
            if (rawSeeds.length > 0) {
                existingNames = await Promise.all(
                    rawSeeds.map(async (seed: any) => {
                        const seedBytes = toU8(seed);
                        const seedHex = Buffer.from(seedBytes).toString("hex");
                        try {
                            const tablePk = pdaTable(rootPda, seedBytes);
                            const tableAcc: any = await (program.account as any)?.table?.fetch?.(tablePk);
                            const decodedName = tableAcc?.name ? toStr(tableAcc.name) : undefined;
                            return decodedName || seedHex;
                        } catch {
                            return seedHex;
                        }
                    })
                );
            } else {
                existingNames = Array.isArray(rootAcc?.table_names)
                    ? rootAcc.table_names.map((v: any) => toStr(v))
                    : Array.isArray(rootAcc?.tableNames)
                        ? rootAcc.tableNames.map((v: any) => toStr(v))
                        : [];
            }

            throw new Error(
                `Table '${tableName}' does not exist. Existing tables in root: [${existingNames.join(", ")}]`
            );
        } catch (e: any) {
            throw new Error(
                `Table '${tableName}' does not exist and root account could not be decoded.`
            );
        }
    }


    const resolvedIdCol = (idCol ?? columnNames[0] ?? "").trim();
    if (!resolvedIdCol) {
        throw new Error("id_col is required when updating: provide explicitly or include at least one column to default to the first column.");
    }

    const updTx = await buildUpdateTableTx(signerPk, rootPda, tableName, columnNames, resolvedIdCol, extKeys ?? []);
    const signature = await sendTx(connection, updTx, keypair);

    return {signature, root: rootPda, table: tablePda};
}
