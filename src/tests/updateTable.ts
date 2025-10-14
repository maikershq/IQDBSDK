import * as anchor from "@coral-xyz/anchor";
import { getProgram } from "./writer";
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

export async function main() {
  // example of the use
  const provider = getProvider();
  const { connection } = provider;
  const signer = provider.wallet;
  const keypair = (signer as any).payer;

  const _pdaRoot = pdaRoot(signer.publicKey)

  console.log("update_table...");
  const updateTx = await updateDBTable(
      signer.publicKey,
      _pdaRoot,
      "spacebun_table",
      ["name", "model", "serial_number", "status"] // 예시: 새 컬럼 'status' 추가
  );
  const updateSig = await txSend(connection, updateTx, keypair);
  console.log("tx:", updateSig);
  console.log("✅ Done.");
}

if (require.main === module) {
    main().catch((e) => {
        console.error(e);
        process.exit(1);
    });
}
