import * as anchor from "@coral-xyz/anchor";
import { PublicKey, Transaction } from "@solana/web3.js";
import { pdaTable } from "../provider/pda.provider";
import { getProgram } from "./writer";

const enc = new TextEncoder();

/**
 * Update DB table columns (web style)
 * - Resolves method name from multiple possible IDL variants
 * - Builds an instruction and returns a Transaction (not sent)
 *
 * Usage:
 *   const tx = await updateDBTable(signerPk, rootPda, "assets", ["name","model"]);
 *   const sig = await txSend(connection, tx, payerKeypair);
 */

export async function updateDBTable(
  signer: PublicKey,
  root: PublicKey,
  tableName: string,
  columnNames: string[]
) {
  const program = await getProgram();

  // PDAs
  const seed = enc.encode(tableName);
  const table = pdaTable(root, seed);

  // Resolve method name variants from IDL
  const methods = (program as any).methods as Record<string, any>;
  const upd =
    methods?.update_table ??
    methods?.updateTable ??
    methods?.updateTableColumns ??
    methods?.update_table_columns ??
    methods?.setTableColumns ??
    methods?.set_table_columns ??
    methods?.updateColumns ??
    methods?.update_columns;

  if (!upd) {
    throw new Error(
      "Instruction for updating columns not found (tried: update_table/updateTable/updateTableColumns/update_table_columns/setTableColumns/set_table_columns/updateColumns/update_columns)"
    );
  }

  // Args
  const tableNameBuf = Buffer.from(tableName, "utf8");
  const columnBufs = columnNames.map((s) => Buffer.from(s, "utf8"));

  // Instruction
  const ix = await upd(tableNameBuf, columnBufs)
    .accounts({
      root,
      table,
      signer,
    })
    .instruction();

  const tx = new Transaction({ feePayer: signer });
  tx.add(ix);
  return tx;
}
/// example of the use
// console.log("update_table...");
// const updateTx = await updateDBTable(
//     signer.publicKey,
//     _pdaRoot,
//     "assets",
//     ["name", "model", "serial_number", "status"] // 예시: 새 컬럼 'status' 추가
// );
// const updateSig = await txSend(connection, updateTx, keypair);