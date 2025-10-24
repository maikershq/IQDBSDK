
import {
    Transaction,
    PublicKey
} from "@solana/web3.js";
import { getProgram } from "../../utils/anchorItems";
import { getTableColumns } from "../readers/reader";    
import { deriveSeedBytes } from "../../utils/seed";
import { tryParseJsonLoose } from "../../utils/json";


export async function buildWriteRowTx(
    signer: PublicKey,
    root: PublicKey,
    table: PublicKey,
    txRef: PublicKey,
    tableName: string,
    rowJson: string
) {

    const program = await getProgram();

    // 1) 테이블 컬럼 메타 로드
    const meta = await getTableColumns({
        idlPath: "../../../target/idl/idl.json",
        userPubkey: signer.toBase58(),
        tableName,
    });
    const columns: string[] = Array.isArray(meta?.columns) ? meta.columns : [];

    // 2) 입력 JSON 느슨 파싱 + 스키마 검증 (컬럼에 없는 키가 있으면 에러)
    const parsed = tryParseJsonLoose(rowJson);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("Row JSON must be an object like { name:'apple', price:10 }");
    }
    const jsonKeys = Object.keys(parsed);
    const unknownKeys = jsonKeys.filter((k) => !columns.includes(k));
    if (unknownKeys.length > 0) {
        throw new Error(
            `Unknown column(s): [${unknownKeys.join(", ")}]. Allowed columns for '${tableName}': [${columns.join(", ")}]`
        );
    }

    // 3) on-chain 호출 준비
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

export async function buildPushDbInstructionTx(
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
        idlPath: "../../../target/idl/idl.json",
        userPubkey: signer.toBase58(),
        tableName: tableName,
    }); 

    const trimmed = (contentJson ?? "").trim();

    // 삭제 모드: 빈 문자열이면 검증을 건너뛰고 그대로 전송
    let rowJsonTx: Buffer;
    if (trimmed.length === 0) {
        console.log(" database_instruction: delete mode (empty content).");
        rowJsonTx = Buffer.from("", "utf8");
    } else {
        // 부분 업데이트 허용: 제공된 키들이 테이블 컬럼에 존재하는지(부분집합)만 검증
        let jsObject: any;
        try {
            jsObject = JSON.parse(contentJson);
        } catch {
            throw new Error("contentJson must be a valid JSON string for update mode (or empty string for delete).");
        }
        if (typeof jsObject !== "object" || Array.isArray(jsObject) || jsObject == null) {
            throw new Error("contentJson must be a JSON object like { price: 350 } for update mode.");
        }

        console.log(" Validating (partial update) for table: ", tableName);
        console.log(" Table Columns: ", columns.columns);
        console.log(" Provided JSON: ", jsObject);

        // 테이블에 없는 컬럼이 포함되어 있는지 확인 (누락 컬럼은 허용)
        for (const col of Object.keys(jsObject)) {
            if (!columns.columns.includes(col)) {
                throw new Error(`Column '${col}' does not exist in table '${tableName}'.`);
            }
        }

        rowJsonTx = Buffer.from(contentJson, "utf8");
    }

    const tableSeedBuf = Buffer.from(deriveSeedBytes(columns.tableSeed ?? tableName));
    const tableNameBuf = Buffer.from(tableName, "utf8");
    const targetTxBuf = Buffer.from(targetTxSig, "utf8");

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
    console.log("\x1b[32m%s\x1b[0m", "Instruction payload accepted (partial update or delete)");
    return tx;
}
