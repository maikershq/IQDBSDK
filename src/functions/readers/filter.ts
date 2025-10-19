
import { PublicKey } from "@solana/web3.js";
import { getProvider } from "../../utils/anchorItems";
import { readTxRefPretty, searchTableByName, getTableColumns } from "./reader";


export async function instructionFilter(tableName?: string): Promise<any> {
      const provider = getProvider();
      const { connection } = provider as any;
      const signer = provider.wallet as any;
      const keypair = signer.payer;
      const signerPk = signer.publicKey;
      const userPubkey = signerPk.toBase58();
      


    try {
    //         idlPath,
    // userPubkey,
    // programIdStr,
    // tableName,
    // maxTx = 100

        const table = await searchTableByName({
        idlPath: "./target/idl/idl.json",
        userPubkey: userPubkey,
        tableName: tableName || "default_table",
        maxTx: 50,
        });
        // console.log(`  - Ext Table: ${table.tableName}`);
        // console.log(`    columns: ${JSON.stringify(table.columns)}`);
        // console.log(`    rows: ${table.rows.length ? table.rows.map(row => JSON.stringify(row)).join(" | ") : "(none)"}`);
        
        // const sig = Array.from(table.sigMap.values()).map(s => s.signature) // array of signatures for table row txs
        // console.log("    sigs: ", sig);

        // console.log(" instrPDA: ", table.instPda.toBase58());
        // const instruSigs = Array.from(table.instruSigMap.values()).map(s => s.signature);
        // console.log(" instruction sigs: ", instruSigs);
        // console.log(`    rows: ${table.instruRows.length ? table.instruRows.map(row => JSON.stringify(row)).join(" | ") : "(none)"}`);
        //console.log(" targets: ", table.instruTargets);
        //console.log(" inst")
        //console.log(" targetContent: ", table.targetContent);
        //console.log(" sigContentRows: ", table.sigContentRows);
        const filteredRows = table.sigContentRows.map((row: any) => {
            const matchingTarget = table.targetContent.find((target: any) => target.signature === row.signature);
            
            if (matchingTarget) {
                // Replace content with targetContent's content
                return {
                    ...row,
                    content: matchingTarget.content
                };
            }
            
            // Return original row if no match found
            return row;
        });
        console.log(" filteredRows: ", filteredRows);

        // read instruction table

        // 


    } catch (e: any) {
        console.error("  ! searchTableByName failed:", e?.message ?? e);
    }

    return { status: "instructionFilter executed" };

}

// tablename: readers/filter.ts
// table instruction pda
// read table get rows
// read instruction table get rows

// if instruction is update, replace rows from table
// if instruction is delete, remove rows from table

// return filtered rows

// filter for instructions
// filter based on column values
// filter based on DB table relations 
// filter join table columns

// json string to typescript object : Mode, target, data 
// struct {mode: string, target: publicKey, data: any}

// param: tableName
// get table rows and sig for rows
// get instruction table rows
// param array obj of tables (tableNameRows, instructionTableRows) as json string
// loop through tableNameRows
// read table sig, does it match instruction table sig
// if match, delete or update row 
// if not match, continue
// complete loop, return new table rows as json string

