import {  AnchorProvider ,setProvider,Program,Idl} from "@coral-xyz/anchor";
import { configs } from "../configs";

import {
    Connection,
    PublicKey,
    Transaction,
    sendAndConfirmTransaction,
} from "@solana/web3.js";
import {loadIdlFromFile} from "./idl";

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

export async function txSend(connection: Connection, tx: Transaction, signerKeypair: any) {
    return await sendAndConfirmTransaction(connection, tx, [signerKeypair]);
}