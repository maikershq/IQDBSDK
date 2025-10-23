import {
    Transaction,
    PublicKey,
    SystemProgram
} from "@solana/web3.js";
import {
    pdaInstructionTable, pdaRoot,
    pdaTable,
} from "../../provider/pda.provider";
import { getProgram } from "../../utils/anchorItems";
import { deriveSeedBytes } from "../../utils/seed";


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
  const tableSeedBytes = deriveSeedBytes(tableName);
  const table = pdaTable(root, tableSeedBytes);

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
  const tableSeedBuf = Buffer.from(tableSeedBytes);
  const tableNameBuf = Buffer.from(tableName, "utf8");
  const columnBufs = columnNames.map((s) => Buffer.from(s, "utf8"));
  const resolvedIdCol = (idCol ?? columnNames[0] ?? "").trim();
  if (!resolvedIdCol) {
    throw new Error("id_col is required when updating: provide explicitly or include at least one column to default to the first column.");
  }
  const idColBuf = Buffer.from(resolvedIdCol, "utf8");
  const extBufs = (extKeys || []).map((s) => Buffer.from(s, "utf8"));

  // Instruction
  const ix = await upd(tableSeedBuf, tableNameBuf, columnBufs, idColBuf, extBufs)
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
    tableName: string,
    columnNames: string[],
    options?: { idColumn?: string | number; extKeys?: string[] }
) {
    const program = await getProgram();

    const root = pdaRoot(signer);
    const table = pdaTable(root,tableName);
    const instTable = pdaInstructionTable(root,tableName);

    const methods = (program as any).methods as Record<string, any>
    const create = methods?.create_table ?? methods?.createTable
    if (!create) {
        throw new Error('Instruction "create_table" not found in IDL')
    }


    const tableSeed = deriveSeedBytes(tableName);
    const tableSeedBuf = Buffer.from(tableSeed)
    const nameBuf = Buffer.from(tableName, 'utf8')
    const colBufs = columnNames.map((s) => Buffer.from(s, 'utf8'))


    const idOpt = options?.idColumn
    const idName =
        typeof idOpt === 'string'
            ? idOpt
            : typeof idOpt === 'number' && columnNames[idOpt]
                ? columnNames[idOpt]
                : columnNames[0]
    if (!idName) throw new Error('idColumn is required to create table')
    const idColBuf = Buffer.from(idName, 'utf8')

    const extKeys = options?.extKeys ?? []
    const extKeysBufs = extKeys.map((s) => Buffer.from(String(s), 'utf8'))

    const ix = await create(tableSeedBuf, nameBuf, colBufs, idColBuf, extKeysBufs)
        .accounts({
            root,
            signer,
            table,
            instruction_table: instTable,
            system_program: SystemProgram.programId,
        })
        .instruction()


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
    const tableSeedBytes = deriveSeedBytes(tableName);
    const table = pdaTable(root, tableSeedBytes);
    const instructionTable = pdaInstructionTable(root, tableSeedBytes);
    const tableSeedBuf = Buffer.from(tableSeedBytes);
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

    const ix = await createExt(tableSeedBuf, tableNameBuf, columnBufs, idColBuf, extBufs)
        .accounts({
            signer,
            root,
            table,
            instruction_table: instructionTable,
            system_program: SystemProgram.programId,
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
