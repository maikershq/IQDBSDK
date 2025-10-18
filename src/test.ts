import IQDB from "./IQDB";
import { readTxRefPretty, searchTableByName } from "./functions/readers/reader";
import { getProvider } from "./utils/anchorItems";
import { pdaInstructionTable, pdaRoot, pdaTable, pdaTargetTxRef, pdaTxRef } from "./provider/pda.provider";
import { writeRow, pushDbInstruction } from "./functions/writers/insertRow";
import { sendAndConfirmTransaction, PublicKey } from "@solana/web3.js";
import { instructionFilter } from "./functions/readers/filter";

const enc = new TextEncoder();

async function main() {
  console.log("/////////////////////////// IQDB SDK Example ///////////////////////////");

  // 시나리오: 고양이 사료(catfood) + 확장 키(expiry)
  const tableName = (process.env.TABLE_NAME || "catfood").trim();
  const baseColumns =
    (process.env.COLUMNS || "name,price")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  const idCol = (process.env.ID_COL || baseColumns[0] || "").trim(); // id_col 기본값: 첫 번째 컬럼
  const extKeys =
    (process.env.EXT_KEYS || "expiry") // 기본적으로 'expiry' 확장 키 사용
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

  // 데모용 기본 행
  const foods: Array<{ name: string; price: number }> = [
    { name: "fish", price: 300 },
    { name: "beef", price: 500 },
  ];

  // 확장 테이블(유통기한) 스키마 및 값
  const extTableColumns =
    (process.env.EXT_COLUMNS || "expires_at")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  const extIdCol = (process.env.EXT_ID_COL || extTableColumns[0] || "").trim();
  const expiries: Record<string, string> = {
    fish: process.env.EXP_FISH || "2026-01-01",
    beef: process.env.EXP_BEEF || "2025-12-31",
  };

  // Provider/Signer/PDA
  const provider = getProvider();
  const { connection } = provider as any;
  const signer = provider.wallet as any;
  const keypair = signer.payer;
  const signerPk = signer.publicKey;

  const rootPda = pdaRoot(signerPk);
  const baseTablePda = pdaTable(rootPda, enc.encode(tableName));
  const txRefPda = pdaTxRef(signerPk);

// //  1) 기본 테이블 생성 (id_col + ext_keys 등록)
//   try {
//     console.log(`\n[1] Creating base table '${tableName}' with columns: ${JSON.stringify(baseColumns)}, id_col: '${idCol || "(auto-first)"}', ext: ${JSON.stringify(extKeys)}`);
//     const created = await IQDB.createTable(tableName, baseColumns, idCol || undefined, extKeys);
//     console.log("  - initialized root:", created.initialized);
//     if (created.initSignature) console.log("  - init signature:", created.initSignature);
//     console.log("  - create signature:", created.createSignature);
//     console.log("  - root PDA:", created.root.toBase58());
//     console.log("  - table PDA:", created.table.toBase58());
//   } catch (e: any) {
//     console.warn("  ! createTable (base) failed (it may already exist):", e?.message ?? e);
//   }

//   // 2) 기본 행 쓰기 (catfood: fish/beef)
//   try {
//     console.log(`\n[2] Writing base rows into '${tableName}' ...`);
//     for (const r of foods) {
//       const rowJson = JSON.stringify(r);
//       const tx = await writeRow(signerPk, rootPda, baseTablePda, txRefPda, tableName, rowJson);
//       const sig = await sendAndConfirmTransaction(connection, tx, [keypair]);
//       console.log(`  - wrote row: ${rowJson} (sig: ${sig})`);
//     }
//   } catch (e: any) {
//     console.error("  ! write base rows failed:", e?.message ?? e);
//   }

//   // 2.5) 확장 테이블 생성 + 값 기록 ("TableName/RowId/ExtKey")
//   // 각 RowId(=id_col 값) 별로 extKey('expiry')에 대한 서브테이블을 생성하고 유통기한을 기록
//   try {
//     console.log(`\n[2.5] Creating extension tables and writing expiry rows ...`);
//     for (const r of foods) {
//       const rowId = String((r as any)[idCol || baseColumns[0]]);
//       for (const k of extKeys) {
//         const extTableName = `${tableName}/${rowId}/${k}`;
//         // 확장 테이블 생성 (필요 시 재실행 가능)
//         const createdExt = await IQDB.createExtTable(tableName, rowId, k, extTableColumns, extIdCol || undefined, []);
//         console.log(`  - created ext table: ${extTableName} (sig: ${createdExt.createSignature})`);

//         // 확장 테이블에 유통기한(expires_at) 기록
//         const extTablePda = pdaTable(rootPda, enc.encode(extTableName));
//         const payload = { [extTableColumns[0]]: expiries[rowId] || "2026-12-31" };
//         const rowJson = JSON.stringify(payload);
//         const tx = await writeRow(signerPk, rootPda, extTablePda, txRefPda, extTableName, rowJson);
//         const sig = await sendAndConfirmTransaction(connection, tx, [keypair]);
//         console.log(`    - wrote ext row: ${rowJson} (sig: ${sig})`);
//       }
//     }
//   } catch (e: any) {
//     console.error("  ! create/write ext tables failed:", e?.message ?? e);
//   }

//   // 3) 루트 테이블 리스트 갱신 (기본 테이블만 등록해도 reader가 ext를 함께 출력)
//   try {
//     console.log(`\n[3] Updating root table list with base tables: ['${tableName}']`);
//     const res = await IQDB.updateTableList([tableName]);
//     console.log("  - update list signature:", res.signature);
//     console.log("  - root PDA:", res.root.toBase58());
//   } catch (e: any) {
//     console.error("  ! updateTableList failed:", e?.message ?? e);
//   }

// //  4) 개별 확장 테이블 읽기 및 프린트
//   try {
//     console.log(`\n[4] Reading and printing extension tables ...`);
//     const userPubkey = signerPk.toBase58();
//     for (const r of foods) {
//       const rowId = String((r as any)[idCol || baseColumns[0]]);
//       for (const k of extKeys) {
//         const extTableName = `${tableName}/${rowId}/${k}`;
//         const res = await searchTableByName({
//           idlPath: "target/idl/idl.json",
//           userPubkey,
//           tableName: extTableName,
//           maxTx: Number(process.env.MAX_TX || 200)
//         });
//         console.log(`  - Ext Table: ${res.tableName}`);
//         console.log(`    columns: ${JSON.stringify(res.columns)}`);
//         console.log(`    rows: ${res.rows.length ? res.rows.map(row => JSON.stringify(row)).join(" | ") : "(none)"}`);
//       }
//     }
//   } catch (e: any) {
//     console.error("  ! print ext tables failed:", e?.message ?? e);
//   }

//   // 5) Reader로 전체 출력 (기본+확장 테이블 자동 포함)
//   try {
//     const userPubkey = signerPk.toBase58();
//     console.log(`\n[5] Printing all tables (including ext) for user: ${userPubkey}`);
//     await readTxRefPretty({
//       idlPath: "target/idl/idl.json",
//       userPubkey,
//       maxTx: Number(process.env.MAX_TX || 200),
//       perTableLimit: Number(process.env.PER_TABLE_LIMIT || 20),
//     });
//   } catch (e: any) {
//     console.error("  ! readTxRefPretty failed:", e?.message ?? e);
//   }
  

  // test instructionFilter
  try {
    console.log(`\n[6] Testing instructionFilter function ...`);
    const result = await instructionFilter('catfood');
    console.log("  - instructionFilter result:", result);
  } catch (e: any) {
    console.error("  ! instructionFilter failed:", e?.message ?? e);
  }


// insert instruction row test
  // try {
  //   const userPubkey = signerPk as PublicKey;
  //   const rootPda = pdaRoot(signerPk);
  //   const instructionTablePda = pdaInstructionTable(rootPda, enc.encode('catfood'));
  //   const txRefPda = pdaTxRef(signerPk);
  //   const targetTxRefPda = pdaTargetTxRef(signerPk);
  //   const tableName = 'catfood';
  //   const mode = 'update';
  //   const targetTxSig = '4GJbqp8Z5p4gYNDu766QPBCZ52mp49P1w9yB3HFnyAa3yPjZ87kAoyHhD4fKu7LqxPJBb4KKDWL74PLghrjRAMNM';
  //   const contentJson = '{"name":"beef","price":200}';
    
  //   const tx = await pushDbInstruction(
  //     userPubkey,
  //     rootPda,
  //     instructionTablePda,
  //     txRefPda,
  //     targetTxRefPda,
  //     tableName,
  //     mode,
  //     targetTxSig,
  //     contentJson
  //   );
  //   const sig = await sendAndConfirmTransaction(connection, tx, [keypair]);
  //   console.log(`  - wrote instruction row (sig: ${sig})`
  //   );

  // } catch (e: any) {
  //   console.error("  ! write instruction row failed:", e?.message ?? e);
  // }
  
  console.log("\n✅ Done.");
}

if (require.main === module) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}