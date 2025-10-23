

import {pdaInstructionTable, pdaRoot, pdaTable, pdaTargetTxRef, pdaTxRef} from "../../provider/pda.provider";
import {getProgram} from "../../utils/anchorItems";
import {
    Transaction,
    PublicKey,
    SystemProgram
} from "@solana/web3.js";
import {web3} from "@coral-xyz/anchor";
const enc = new TextEncoder();

// export async function initializeRoot(
//     signer: PublicKey
// ) {
//     const rootPda = pdaRoot(signer);
//     const txRefPda = pdaTxRef(signer);
//     const targetTxRefPda = pdaTargetTxRef(signer);
//     const program = await getProgram();
//
//     const methods = (program as any).methods as Record<string, any>;
//     const init =
//         methods?.initialize_root ??
//         methods?.initializeRoot ??
//         methods?.initialize;
//
//     if (!init) {
//         throw new Error("initialize_root instruction not found on the program (tried: initialize_root/initializeRoot/initialize)");
//     }
//
//     const ix = await init()
//         .accounts({
//             root: rootPda,
//             txRef: txRefPda,
//             targetTxRef: targetTxRefPda,
//             signer,
//             systemProgram: web3.SystemProgram.programId,
//         })
//         .instruction();
//
//     const tx = new Transaction({ feePayer: signer });
//     tx.add(ix);
//     return tx;
// }

/**
 * initializeRootWeb
 * - Initialize root/txRef PDAs for the wallet owner
 */
export async function initializeRoot( signer: PublicKey) {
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

    const tx = new Transaction({ feePayer: signer });
    tx.add(ix);
    return tx;
}
