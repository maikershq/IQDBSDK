import {
    Transaction,
    PublicKey,
    SystemProgram
} from "@solana/web3.js";
import {
    pdaInstructionTable,
    pdaRoot,
    pdaTable,
} from "../../provider/pda.provider";
import {getProgram} from "../../utils/anchorItems";

const enc = new TextEncoder();
/** Create an Anchor provider instance */

export async function updateDBTable(
  signer: PublicKey,
  root: PublicKey,
  tableName: string,
  columnNames: string[],
  idCol?: string,
  extKeys: string[] = []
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
  const resolvedIdCol = (idCol ?? columnNames[0] ?? "").trim();
  if (!resolvedIdCol) {
    throw new Error("id_col is required when updating: provide explicitly or include at least one column to default to the first column.");
  }
  const idColBuf = Buffer.from(resolvedIdCol, "utf8");
  const extBufs = (extKeys || []).map((s) => Buffer.from(s, "utf8"));

  // Instruction
  const ix = await upd(tableNameBuf, columnBufs, idColBuf, extBufs)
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
export async function createTable(
    signer: PublicKey,
    root: PublicKey,
    tableName: string,
    columnNames: string[],
    idCol?: string,
    extKeys: string[] = []
) {
    const tableSeed = enc.encode(tableName);
    const table = pdaTable(root, tableSeed);
    const instructionTable = pdaInstructionTable(root, tableSeed);
    const tableNameBuf = Buffer.from(tableName, "utf8");
    const columnBufs   = columnNames.map(s => Buffer.from(s, "utf8"));

    // id_col 기본값: 첫 번째 컬럼
    const resolvedIdCol = (idCol ?? columnNames[0] ?? "").trim();
    if (!resolvedIdCol) {
        throw new Error("id_col is required: provide explicitly or include at least one column to default to the first column.");
    }
    const idColBuf = Buffer.from(resolvedIdCol, "utf8");
    const extBufs = (extKeys || []).map(s => Buffer.from(s, "utf8"));

    const program = await getProgram();

    const ix = await program.methods
        .createTable(tableNameBuf, columnBufs, idColBuf, extBufs)
        .accounts({
            root,
            signer,
            table,
            instructionTable,
            systemProgram: SystemProgram.programId,
        })
        .instruction();
    const tx = new Transaction({ feePayer: signer });
    tx.add(ix);
    return tx;
}

export async function createExtTable(
    signer: PublicKey,
    root: PublicKey,
    tableName: string,
    columnNames: string[],
    idCol?: string,
    extKeys: string[] = []
) {
    const tableSeed = enc.encode(tableName);
    const table = pdaTable(root, tableSeed);
    const instructionTable = pdaInstructionTable(root, tableSeed);
    const tableNameBuf = Buffer.from(tableName, "utf8");
    const columnBufs = columnNames.map((s) => Buffer.from(s, "utf8"));

    const resolvedIdCol = (idCol ?? columnNames[0] ?? "").trim();
    if (!resolvedIdCol) {
        throw new Error(
            "id_col is required for extension table: provide explicitly or include at least one column to default to the first column."
        );
    }
    const idColBuf = Buffer.from(resolvedIdCol, "utf8");
    const extBufs = (extKeys || []).map((s) => Buffer.from(s, "utf8"));

    const program = await getProgram();
    const methods = (program as any).methods as Record<string, any>;
    const createExt =
        methods?.createExtTable ?? methods?.create_ext_table;
    if (!createExt) {
        throw new Error(
            "Instruction for creating extension table not found (tried: createExtTable/create_ext_table)"
        );
    }

    const ix = await createExt(tableNameBuf, columnBufs, idColBuf, extBufs)
        .accounts({
            signer,
            table,
            instructionTable,
            systemProgram: SystemProgram.programId,
        })
        .instruction();

    const tx = new Transaction({ feePayer: signer });
    tx.add(ix);
    return tx;
}
// export async function main() {
//   // example of the use
//   const provider = getProvider();
//   const { connection } = provider;
//   const signer = provider.wallet;
//   const keypair = (signer as any).payer;
//
//   const _pdaRoot = pdaRoot(signer.publicKey)
//
//   console.log("update_table...");
//   const updateTx = await updateDBTable(
//       signer.publicKey,
//       _pdaRoot,
//       "spacebun_table",
//       ["name", "model", "serial_number", "status"] // 예시: 새 컬럼 'status' 추가
//   );
//   const updateSig = await txSend(connection, updateTx, keypair);
//   console.log("tx:", updateSig);
//   console.log("✅ Done.");
// }
//
// if (require.main === module) {
//     main().catch((e) => {
//         console.error(e);
//         process.exit(1);
//     });
// }
