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

/** Write a new row to the table (record transaction reference) */
export async function writeRow(
    signer: PublicKey,
    root: PublicKey,
    table: PublicKey,
    txRef: PublicKey,
    tableName: string,
    rowJson: string
) {

    const program = await getProgram();
    const tableNameBuf = Buffer.from(tableName, "utf8");
    const rowJsonTx =  Buffer.from(rowJson, "utf8");


    const ix = await program.methods
        .writeData(tableNameBuf,rowJsonTx)
        .accounts({
            root,
            table,
            txRef,
            signer,
        }).instruction();
    const tx = new Transaction({ feePayer: signer });
    tx.add(ix);
    return tx;


}

/** ------------------- Main entry point: sequential example execution ------------------- */
export async function main() {
    // 0. Provider & signer
    const provider = getProvider();
    const { connection } = provider;
    const signer = provider.wallet;
    const keypair = (signer as any).payer;
    const _pdaRoot = pdaRoot(signer.publicKey)

    const _txRef = pdaTxRef(signer.publicKey)
    const tableNameBytes = enc.encode("spacebun_table"); // table name

    const table = pdaTable(_pdaRoot,tableNameBytes)

    const writeRowTx = await writeRow(signer.publicKey,_pdaRoot,table,_txRef,"spacebun_table",`{"id":3,:"name":"spacebun3","session_pda":"xxxx"}`);
    const _writeRow = await txSend(connection,writeRowTx,keypair)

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