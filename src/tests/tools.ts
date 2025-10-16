import {
    Connection,
    Transaction,
    PublicKey,
    Keypair,
    sendAndConfirmTransaction,
    SystemProgram,
} from "@solana/web3.js";
import idl from '../../target/idl/idl.json';
import {BorshAccountsCoder,Program,AnchorProvider,Idl ,setProvider} from "@coral-xyz/anchor";
import {configs} from "../configs";
const connection = new Connection(configs.network, "confirmed");
const wallet = AnchorProvider.local().wallet; // ~/.config/solana/id.json 사용
const programId:any = new PublicKey(configs.programId);

export async function decodeWithIdl(
    connection: Connection,
    pda: PublicKey,
    accountName: "Root" | "Table" | "TxRef" | "InstructionTable"
) {
    const info = await connection.getAccountInfo(pda);
    if (!info) return null;
    const coder = new BorshAccountsCoder(idl as unknown as Idl);
    const decoded: any = coder.decode(accountName, info.data);
    return decoded;
}
export async function txSend(
    connection: Connection,
    tx: Transaction,
    payer: Keypair,
    opts?: { skipPreflight?: boolean }
): Promise<string> {
    // Get a fresh blockhash (retry a couple times for robustness)
    let blockhashResp = await connection.getLatestBlockhash("finalized");
    tx.recentBlockhash = blockhashResp.blockhash;
    tx.lastValidBlockHeight = blockhashResp.lastValidBlockHeight;

    // Fee payer
    tx.feePayer = payer.publicKey;

    // Sign
    tx.sign(payer);

    // Send+confirm
    const sig = await sendAndConfirmTransaction(connection, tx, [payer], {
        skipPreflight: opts?.skipPreflight ?? false,
        commitment: "confirmed",
    });

    return sig;
}

export function getProvider(): AnchorProvider {
    const connection = new Connection(configs.network, "confirmed");
    const wallet = AnchorProvider.local().wallet; // Uses ~/.config/solana/id.json
    const provider = new AnchorProvider(connection, wallet, {
        preflightCommitment: "confirmed",
    });
    setProvider(provider);
    return provider;
}

export async function getProgram(){
    const provider = new AnchorProvider(connection, wallet, {
        preflightCommitment: "confirmed",
    });
    setProvider(provider);
    // const idl = await Program.fetchIdl(programId, provider);
    const program = new Program(idl as Idl, programId);
    return program

}