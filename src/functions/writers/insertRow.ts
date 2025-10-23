
import {
    Transaction,
    PublicKey
} from "@solana/web3.js";
import { getProgram } from "../../utils/anchorItems";
import { getTableColumns } from "../readers/reader";    
import { deriveSeedBytes } from "../../utils/seed";


export async function writeRow(
    signer: PublicKey,
    root: PublicKey,
    table: PublicKey,
    txRef: PublicKey,
    tableName: string,
    rowJson: string
) {

    const program = await getProgram();
    const tableSeedBytes = deriveSeedBytes(tableName);
    const tableSeedBuf = Buffer.from(tableSeedBytes);
    const tableNameBuf = Buffer.from(tableName, "utf8");
    const rowJsonTx =  Buffer.from(rowJson, "utf8");

    const methods = (program as any).methods as Record<string, any>;
    const write =
        methods?.write_data ??
        methods?.writeData;

    if (!write) {
        throw new Error("write_data/writeData instruction not found on the program");
    }

    const ix = await write(tableSeedBuf, tableNameBuf, rowJsonTx)
        .accounts({
            root,
            table,
            tx_ref: txRef,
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
    targetTxSig: string,
    contentJson: string
) {

    const columns = await getTableColumns({
        idlPath: "./target/idl/idl.json",
        userPubkey: signer.toBase58(),
        tableName: tableName,
    }); 

    const jsObject = JSON.parse(contentJson);
    console.log(" Validating columns for table: ", tableName);
    console.log(" Table Columns: ", columns.columns);
    console.log(" Provided JSON: ", jsObject);
    // check json for all columns in table
    // if user misses any columns, throw error
    for (const col of columns.columns) {
        if (!Object.keys(jsObject).includes(col)) {
            throw new Error(`Column '${col}' does not exist in provided JSON object.`);
        } else {
            //console.log(`Column '${col}' is valid for table '${tableName}'.`);
        }
    }
    // check table for all columns in json
    // if user submits extra columns not in table, throw error
    for (const col of Object.keys(jsObject)) {
        if (!columns.columns.includes(col)) {
            throw new Error(`Column '${col}' does not exist in table '${tableName}'.`);
        } else {
            //console.log(`Column '${col}' is valid for table '${tableName}'.`);
        }
    }



    const tableSeedBuf = Buffer.from(deriveSeedBytes(columns.tableSeed ?? tableName));
    const tableNameBuf = Buffer.from(tableName, "utf8");
    const targetTxBuf = Buffer.from(targetTxSig, "utf8");
    const rowJsonTx =  Buffer.from(contentJson, "utf8");

    const program = await getProgram();

    const methods = (program as any).methods as Record<string, any>;
    const dbInstr =
        methods?.database_instruction ??
        methods?.databaseInstruction;

    if (!dbInstr) {
        throw new Error("database_instruction/databaseInstruction instruction not found on the program");
    }

    const ix = await dbInstr(
            tableSeedBuf,
            tableNameBuf,
            targetTxBuf,
            rowJsonTx
        )
        .accounts({
            root,
            instruction_table: instructionTable,
            tx_ref: txRef,
            target_tx_ref: targetTxRef,
            signer,
        }).instruction();
    
    const tx = new Transaction({ feePayer: signer });
    tx.add(ix);
    console.log("\x1b[32m%s\x1b[0m", "Provided JSON is Valid");
    return tx;
}
