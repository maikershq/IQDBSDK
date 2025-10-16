

import {pdaInstructionTable, pdaRoot, pdaTable, pdaTargetTxRef, pdaTxRef} from "../../provider/pda.provider";
import {getProgram} from "../../utils/anchorItems";
import {
    Transaction,
    PublicKey,
    SystemProgram
} from "@solana/web3.js";
import {web3} from "@coral-xyz/anchor";
const enc = new TextEncoder();

export async function initializeRoot(
    signer: PublicKey
) {
    const rootPda = pdaRoot(signer);
    const txRefPda = pdaTxRef(signer);
    const targetTxRefPda = pdaTargetTxRef(signer);
    const program = await getProgram();

    const ix = await program.methods
        .initializeRoot()
        .accounts({
            root: rootPda,
            txRef: txRefPda,
            targetTxRef: targetTxRefPda,
            signer,
            systemProgram: web3.SystemProgram.programId,
        }).instruction();;

    const tx = new Transaction({ feePayer: signer });
    tx.add(ix);
    return tx;
}

