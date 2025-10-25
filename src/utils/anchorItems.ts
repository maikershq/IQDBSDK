
import { AnchorProvider,setProvider, Program,BorshAccountsCoder, BorshInstructionCoder } from "@coral-xyz/anchor";
import type { Idl } from "@coral-xyz/anchor";

import { configs } from "../configs";

import {
    Connection,
    PublicKey,
    Transaction,
    sendAndConfirmTransaction,
} from "@solana/web3.js";
import {loadIdlFromFile} from "./idl";
import {pdaRoot, pdaTxRef} from "../provider/pda.provider";

export function getProvider(): AnchorProvider {
    const connection = new Connection(configs.network, "confirmed");
    const wallet = AnchorProvider.local().wallet; // Uses ~/.config/solana/id.json
    const provider = new AnchorProvider(connection, wallet, {
        preflightCommitment: "confirmed",
    });
   setProvider(provider);
    return provider;
}
export function  getProgram(): Program {
    const idl: Idl = loadIdlFromFile("./target/idl/idl.json");
    const programId = new PublicKey(configs.programId) as any;
    return new Program(idl, programId);
}

export function getCtx() {
    const provider = getProvider();
    const {connection} = provider;
    const signer = provider.wallet;
    const keypair = (signer as any).payer;
    const signerPk: PublicKey = signer.publicKey;
    const rootPda = pdaRoot(signerPk);
    const txRefPda = pdaTxRef(signerPk);
    return {provider, connection, signer, keypair, signerPk, rootPda, txRefPda};
}