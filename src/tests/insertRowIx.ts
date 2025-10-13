import idl from '../../target/idl/idl.json';
import * as anchor from "@coral-xyz/anchor";
import { Program, AnchorProvider, Idl, BN } from "@coral-xyz/anchor";
import {
    Connection,
    Transaction,
    Keypair,
    sendAndConfirmTransaction,
    SystemProgram,
    PublicKey
} from "@solana/web3.js";



import { configs } from "../configs";
import {
    pdaRoot,
    pdaTxRef,
    pdaTargetTxRef,
    pdaTable,
    pdaInstructionTable,
} from "../provider/pda.provider";

const enc = new TextEncoder();
const programId:any = new PublicKey(configs.programId);

export type EditMode = "update" | "delete";
export function enumEditMode(mode: EditMode): any {
    return mode === "update" ? { update: {} } : { delete: {} };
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
/** Create an Anchor provider instance */
export function getProvider(): AnchorProvider {
    const connection = new Connection(configs.network, "confirmed");
    const wallet = anchor.AnchorProvider.local().wallet; // Uses ~/.config/solana/id.json
    const provider = new AnchorProvider(connection, wallet, {
        preflightCommitment: "confirmed",
    });
    anchor.setProvider(provider);
    return provider;
}
export async function getProgram(){
    const provider = new anchor.AnchorProvider(connection, wallet, {
        preflightCommitment: "confirmed",
    });
    anchor.setProvider(provider);
    // const idl = await Program.fetchIdl(programId, provider);
    const program = new Program(idl as Idl, programId);
    return program

}
/** Create a typed Program<IqDatabase> instance from the IDL */
const connection = new Connection(configs.network, "confirmed");
// 기본 Anchor 환경(예: local validator)이면 AnchorProvider.env()도 가능
const wallet = anchor.AnchorProvider.local().wallet; // ~/.config/solana/id.json 사용

/** Push an "instruction" event (update/delete) for a given table */
export async function pushDbInstruction(
    signer: PublicKey,
    root: PublicKey,
    instructionTable: PublicKey,
    txRef: PublicKey,
    targetTxRef: PublicKey,
    tableName: string,
    mode: EditMode,
    targetTxSig: string,     
    contentJson: string      
) {

    const tableNameBytes = enc.encode(tableName);
    const targetTx = enc.encode(targetTxSig);
    const contentJsonTx = enc.encode(contentJson);

    const tableNameBuf = Buffer.from(tableName, "utf8");
    const targetTxBuf = Buffer.from(targetTxSig, "utf8");
    const rowJsonTx =  Buffer.from(contentJson, "utf8");

    const program = await getProgram();

    const ix = await program.methods
        .databaseInstruction(
            tableNameBuf,
            enumEditMode(mode),
            targetTxBuf,
            rowJsonTx
        )
        .accounts({
            root,
            instructionTable,
            txRef,
            targetTxRef,
            signer,
        }).instruction();
    const tx = new Transaction({ feePayer: signer });
    tx.add(ix);
    return tx;
}

// Add this helper at the top of your file
function validateAndFormatJson(data: any): Buffer {
    try {
        // If it's a string that's already JSON, parse it first
        const obj = typeof data === 'string' ? JSON.parse(data) : data;
        // Then stringify it to ensure proper formatting
        return Buffer.from(JSON.stringify(obj));
    } catch (e :any) {
        throw new Error(`Invalid JSON format: ${e.message}`);
    }
}

/** ------------------- Main entry point: sequential example execution ------------------- */
export async function main() {
    // Example usage of pushDbInstruction 
    const provider = getProvider();
    const { connection } = provider;
    const signer = provider.wallet;
    const keypair = (signer as any).payer;

    //
    const _pdaRoot = pdaRoot(signer.publicKey)


    const _txRef = pdaTxRef(signer.publicKey)
    const tableName = "spacebun_table"
    const tableNameBytes = enc.encode(tableName);

    const seed = new TextEncoder().encode(tableName);
    const tablePda = pdaTable(_pdaRoot, seed);
    const instPda = pdaInstructionTable(_pdaRoot, seed);

    const txRef = pdaTxRef(signer.publicKey);
    const targetTxRef = pdaTargetTxRef(signer.publicKey);

    const mode = enumEditMode("update");
    // signer: PublicKey,
    // root: PublicKey,
    // instructionTable: PublicKey,
    // txRef: PublicKey,
    // targetTxRef: PublicKey,
    // tableName: string,
    // mode: EditMode,
    // targetTxSig: string,     
    // contentJson: string    
    const writeRowIxTx = await pushDbInstruction(
        signer.publicKey,
        _pdaRoot,
        instPda,
        txRef,
        targetTxRef,
        tableName,
        mode,
        "2x5U1DnPxS5M6Eo7sHgwKozqcxP96HCgLYZ9MMe4xSZdMLfkiKaXeceBn7UwvSakmg3fDo4Px5AAByemiew3Cah1",
        `{"id":1,"name":"spacebun","session_pda":"xxxx"}`
    );

    const _writeRow = await txSend(connection,writeRowIxTx,keypair)
    console.log("tx:", _writeRow);
    console.log("✅ Done.");
}
// Execute if run directly
//
if (require.main === module) {
    main().catch((e) => {
        console.error(e);
        process.exit(1);
    });
}