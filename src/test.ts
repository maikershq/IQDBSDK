import IQDB from "./IQDB";
import { readTxRefPretty } from "./functions/readers/reader";
import { getProvider } from "./utils/anchorItems";

async function main() {
  console.log("/////////////////////////// IQDB SDK Example ///////////////////////////");

  const tableName = (process.env.TABLE_NAME || "demo_table").trim();
  const baseColumns =
    (process.env.COLUMNS || "name,model")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

  try {
    console.log(`\n[1] Creating table '${tableName}' with columns: ${JSON.stringify(baseColumns)}`);
    const created = await IQDB.createTable(tableName, baseColumns);
    console.log("  - initialized root:", created.initialized);
    if (created.initSignature) console.log("  - init signature:", created.initSignature);
    console.log("  - create signature:", created.createSignature);
    console.log("  - root PDA:", created.root.toBase58());
    console.log("  - table PDA:", created.table.toBase58());
  } catch (e: any) {
    console.warn("  ! createTable failed (it may already exist):", e?.message ?? e);
  }

  // 2) Update Table Columns
  const updatedColumns = [...baseColumns, "status"];
  try {
    console.log(`\n[2] Updating columns for '${tableName}' -> ${JSON.stringify(updatedColumns)}`);
    const updated = await IQDB.updateTableColumns(tableName, updatedColumns);
    console.log("  - update signature:", updated.signature);
    console.log("  - root PDA:", updated.root.toBase58());
    console.log("  - table PDA:", updated.table.toBase58());
  } catch (e: any) {
    console.error("  ! updateTableColumns failed:", e?.message ?? e);
  }

  // 3) Update Table List
  try {
    console.log(`\n[3] Updating root table list with: [${tableName}]`);
    const res = await IQDB.updateTableList([tableName,"catfood"]);
    console.log("  - update list signature:", res.signature);
    console.log("  - root PDA:", res.root.toBase58());
  } catch (e: any) {
    console.error("  ! updateTableList failed:", e?.message ?? e);
  }

  // 4) Print all tables using reader
  try {
    const provider = getProvider();
    const userPubkey = provider.wallet.publicKey.toBase58();
    console.log(`\n[4] Printing all tables for user: ${userPubkey}`);
    await readTxRefPretty({
      idlPath: "target/idl/idl.json",
      userPubkey,
      maxTx: Number(process.env.MAX_TX || 100),
      perTableLimit: Number(process.env.PER_TABLE_LIMIT || 20),
    });
  } catch (e: any) {
    console.error("  ! readTxRefPretty failed:", e?.message ?? e);
  }

  console.log("\n✅ Done.");
}

if (require.main === module) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}