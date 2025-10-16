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
  const idCol = (process.env.ID_COL || baseColumns[0] || "").trim();
  const extKeys =
    (process.env.EXT_KEYS || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

  try {
    console.log(`\n[1] Creating table '${tableName}' with columns: ${JSON.stringify(baseColumns)}, id_col: '${idCol || "(auto-first)"}', ext: ${JSON.stringify(extKeys)}`);
    const created = await IQDB.createTable(tableName, baseColumns, idCol || undefined, extKeys);
    console.log("  - initialized root:", created.initialized);
    if (created.initSignature) console.log("  - init signature:", created.initSignature);
    console.log("  - create signature:", created.createSignature);
    console.log("  - root PDA:", created.root.toBase58());
    console.log("  - table PDA:", created.table.toBase58());
  } catch (e: any) {
    console.warn("  ! createTable failed (it may already exist):", e?.message ?? e);
  }

  // 2) Update Table Columns (+ id_col/ext)
  const updatedColumns = [...baseColumns, "status"];
  try {
    console.log(`\n[2] Updating columns for '${tableName}' -> ${JSON.stringify(updatedColumns)}, id_col: '${idCol || "(auto-first)"}', ext: ${JSON.stringify(extKeys)}`);
    const updated = await IQDB.updateTableColumns(tableName, updatedColumns, idCol || undefined, extKeys);
    console.log("  - update signature:", updated.signature);
    console.log("  - root PDA:", updated.root.toBase58());
    console.log("  - table PDA:", updated.table.toBase58());
  } catch (e: any) {
    console.error("  ! updateTableColumns failed:", e?.message ?? e);
  }

  // 2.5) (Optional) Create extension tables "TableName/RowId/ExtKey" before using ext content
  // Set EXT_ROW_ID to create extension tables for that row id over all extKeys
  const extRowId = (process.env.EXT_ROW_ID || "").trim();
  const extTableColumns =
    (process.env.EXT_COLUMNS || "content")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  const extIdCol = (process.env.EXT_ID_COL || extTableColumns[0] || "").trim();
  const extExtKeys =
    (process.env.EXT_EXT_KEYS || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

  if (extRowId && extKeys.length > 0) {
    try {
      console.log(`\n[2.5] Creating extension tables for rowId='${extRowId}' with extKeys: ${JSON.stringify(extKeys)}`);
      for (const k of extKeys) {
        const createdExt = await IQDB.createExtTable(tableName, extRowId, k, extTableColumns, extIdCol || undefined, extExtKeys);
        console.log(`  - created ext table: ${tableName}/${extRowId}/${k}`);
        console.log("    - create signature:", createdExt.createSignature);
        console.log("    - ext table PDA:", createdExt.table.toBase58());
      }
    } catch (e: any) {
      console.error("  ! createExtTable failed:", e?.message ?? e);
    }
  }

  // 3) Update Table List
  try {
    console.log(`\n[3] Updating root table list with: [${tableName},"catfood"]`);
    const res = await IQDB.updateTableList([tableName,"catfood"]);
    console.log("  - update list signature:", res.signature);
    console.log("  - root PDA:", res.root.toBase58());
  } catch (e: any) {
    console.error("  ! updateTableList failed:", e?.message ?? e);
  }

  // 4) Print all tables using reader (includes auto-reading ext tables if present)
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