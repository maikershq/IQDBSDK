
import {
    Transaction,
    PublicKey
} from "@solana/web3.js";
import {getProgram} from "../../utils/anchorItems";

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
export async function pushDbInstruction(
    signer: PublicKey,
    root: PublicKey,
    instructionTable: PublicKey,
    txRef: PublicKey,
    targetTxRef: PublicKey,
    tableName: string,
    mode: string,
    targetTxSig: string,
    contentJson: string
) {
    const jsonData = '{"mode":"'+mode+'","target_tx_sig":"'+targetTxSig+'","content":'+contentJson+'}';
    const tableNameBuf = Buffer.from(tableName, "utf8");
    const targetTxBuf = Buffer.from(targetTxSig, "utf8");
    const rowJsonTx =  Buffer.from(contentJson, "utf8");

    const program = await getProgram();

    

    const ix = await program.methods
        .databaseInstruction(
            tableNameBuf,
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