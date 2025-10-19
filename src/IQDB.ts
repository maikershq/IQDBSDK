
import {
    Connection,
    PublicKey,
    Transaction,
    sendAndConfirmTransaction,
    SystemProgram,
} from "@solana/web3.js";


import { pdaRoot, pdaTable } from "./provider/pda.provider";


import { initializeRoot } from "./functions/writers/initialize";
import { createExtTable as buildCreateExtTableTx, createTable as buildCreateTableTx, updateDBTable as buildUpdateTableTx } from "./functions/writers/table";


import { toStr } from "./utils/bytes";
import {getProvider,getProgram} from "./utils/anchorItems";

const enc = new TextEncoder();

type CreateTableResult = {
    initialized: boolean;
    initSignature?: string;
    createSignature: string;
    root: PublicKey;
    table: PublicKey;
};

type UpdateColumnsResult = {
    signature: string;
    root: PublicKey;
    table: PublicKey;
};

type UpdateTableListResult = {
    signature: string;
    root: PublicKey;
};

export class IQDB {
    // 내부 유틸: Anchor Provider 구성



    // 내부 유틸: 트랜잭션 전송
    private static async txSend(connection: Connection, tx: Transaction, signerKeypair: any) {
        return await sendAndConfirmTransaction(connection, tx, [signerKeypair]);
    }

    // 1) Create table: root PDA 미존재 시 initialize 후 테이블 생성
    static async createTable(tableName: string, columnNames: string[], idCol?: string, extKeys: string[] = []): Promise<CreateTableResult> {
        const provider = getProvider();
        const { connection } = provider;
        const signer = provider.wallet;
        const keypair = (signer as any).payer;
        const signerPk = signer.publicKey;

        const rootPda = pdaRoot(signerPk);
        const tableSeed = enc.encode(tableName);
        const tablePda = pdaTable(rootPda, tableSeed);

        // 루트 존재 확인
        const rootInfo = await connection.getAccountInfo(rootPda);
        let initSignature: string | undefined;
        let initialized = false;

        if (!rootInfo) {
            const initTx = await initializeRoot(signerPk);
            initSignature = await this.txSend(connection, initTx, keypair);
            initialized = true;
        }

        // id_col 기본값: 첫 번째 컬럼
        const resolvedIdCol = (idCol ?? columnNames[0] ?? "").trim();
        if (!resolvedIdCol) {
            throw new Error("id_col is required: provide explicitly or include at least one column to default to the first column.");
        }

        // 테이블 생성 트랜잭션 빌드 + 전송 (IDL: (table_name, column_names, id_col, ext_keys))
        const crtTx = await buildCreateTableTx(signerPk, rootPda, tableName, columnNames, resolvedIdCol, extKeys ?? []);
        const createSignature = await this.txSend(connection, crtTx, keypair);

        return {
            initialized,
            initSignature,
            createSignature,
            root: rootPda,
            table: tablePda,
        };
    }

    // 2) Update table columns: 테이블 PDA 존재 검사 후 updateDBTable 사용
    // 존재하지 않으면 Root 의 table_names 읽어서 에러로 안내
    static async updateTableColumns(tableName: string, columnNames: string[], idCol?: string, extKeys: string[] = []): Promise<UpdateColumnsResult> {
        const provider = getProvider();
        const { connection } = provider;
        const signer = provider.wallet;
        const keypair = (signer as any).payer;
        const signerPk = signer.publicKey;

        const rootPda = pdaRoot(signerPk);
        const tableSeed = enc.encode(tableName);
        const tablePda = pdaTable(rootPda, tableSeed);

        const tableInfo = await connection.getAccountInfo(tablePda);
        if (!tableInfo) {
            // Root 의 table_names 를 읽어 에러 메시지에 포함
            const program = getProgram();
            try {
                // Anchor >=0.28: fetchNullable, 그 외 버전은 try/catch fetch
                // @ts-ignore
                const rootAcc: any = (program.account as any).root?.fetchNullable
                    ? // @ts-ignore
                    await (program.account as any).root.fetchNullable(rootPda)
                    : await (program.account as any).root.fetch(rootPda);

                const tableNames: string[] = Array.isArray(rootAcc?.table_names)
                    ? rootAcc.table_names.map((v: any) => toStr(v))
                    : Array.isArray(rootAcc?.tableNames)
                        ? rootAcc.tableNames.map((v: any) => toStr(v))
                        : [];

                throw new Error(
                    `Table '${tableName}' does not exist. Existing tables in root: [${tableNames.join(", ")}]`
                );
            } catch (e: any) {
                // root fetch 실패 시에도 명확한 에러 제공
                throw new Error(
                    `Table '${tableName}' does not exist and root account could not be decoded.`
                );
            }
        }

        // id_col 기본값: 첫 번째 컬럼
        const resolvedIdCol = (idCol ?? columnNames[0] ?? "").trim();
        if (!resolvedIdCol) {
            throw new Error("id_col is required when updating: provide explicitly or include at least one column to default to the first column.");
        }

        // 업데이트 트랜잭션 빌드 + 전송 (IDL: update_table(table_name, column_names, id_col, ext_keys))
        const updTx = await buildUpdateTableTx(signerPk, rootPda, tableName, columnNames, resolvedIdCol, extKeys ?? []);
        const signature = await this.txSend(connection, updTx, keypair);

        return { signature, root: rootPda, table: tablePda };
    }

    // 2.5) Create extension table with key "TableName/RowId/ExtKey"
    // extKeysForExt는 기본적으로 빈 배열([])이지만, 원하면 전달 가능
    static async createExtTable(
        baseTableName: string,
        rowId: string,
        extKey: string,
        extColumns: string[],
        idCol?: string,
        extKeysForExt: string[] = []
    ): Promise<CreateTableResult> {
        const provider = getProvider();
        const { connection } = provider;
        const signer = provider.wallet;
        const keypair = (signer as any).payer;
        const signerPk = signer.publicKey;

        const rootPda = pdaRoot(signerPk);

        // 루트 존재 확인
        const rootInfo = await connection.getAccountInfo(rootPda);
        let initSignature: string | undefined;
        let initialized = false;

        if (!rootInfo) {
            const initTx = await initializeRoot(signerPk);
            initSignature = await this.txSend(connection, initTx, keypair);
            initialized = true;
        }

        const extTableName = `${baseTableName}/${rowId}/${extKey}`;
        const tableSeed = enc.encode(extTableName);
        const tablePda = pdaTable(rootPda, tableSeed);

        // id_col 기본값: 첫 번째 컬럼
        const resolvedIdCol = (idCol ?? extColumns[0] ?? "").trim();
        if (!resolvedIdCol) {
            throw new Error("id_col is required for extension table: provide explicitly or include at least one column to default to the first column.");
        }

        // 확장 테이블 생성 (extKeysForExt 기본은 [], 필요 시 전달)
        const crtTx = await buildCreateExtTableTx(signerPk, rootPda, extTableName, extColumns, resolvedIdCol, (extKeysForExt ?? []));
        const createSignature = await this.txSend(connection, crtTx, keypair);

        return {
            initialized,
            initSignature,
            createSignature,
            root: rootPda,
            table: tablePda,
        };
    }



    // 3) Update table list(root.table_names 업데이트): IDL의 루트 업데이트 함수를 동적 탐색하여 호출
    static async updateTableList(tableNames: string[]): Promise<UpdateTableListResult> {
        const provider = getProvider();
        const { connection } = provider;
        const signer = provider.wallet;
        const keypair = (signer as any).payer;
        const signerPk = signer.publicKey;

        const rootPda = pdaRoot(signerPk);
        const program = getProgram();


        const methods = (program as any).methods as Record<string, any>;
        const candidates = [
            "update_root_table_list",
            "updateRootTableList",
            "update_root_table_names",
            "updateRootTableNames",
            "update_root",
            "updateRoot",
            "set_table_names",
            "setTableNames",
            "update_tables",
            "updateTables",
            "updateRootTables",
        ];

        const fn =
            candidates.map((n) => methods?.[n]).find(Boolean);

        if (!fn) {
            throw new Error(
                `Instruction for updating root table list not found. Tried: ${candidates.join(", ")}`
            );
        }

        // 새 IDL(Vec<String>) 호환: 문자열 배열로 우선 시도, 실패 시 Buffer[]로 폴백
        let ix;
        try {
            ix = await fn(tableNames)
                .accounts({
                    root: rootPda,
                    signer: signerPk,
                    // systemProgram 필요 시 IDL에서 자동 요구됨. 명시가 필요하면 아래 주석 해제:
                    // systemProgram: SystemProgram.programId,
                })
                .instruction();
        } catch (e) {
            const namesBufs = tableNames.map((s) => Buffer.from(s, "utf8"));
            ix = await fn(namesBufs)
                .accounts({
                    root: rootPda,
                    signer: signerPk,
                    // systemProgram 필요 시 IDL에서 자동 요구됨. 명시가 필요하면 아래 주석 해제:
                    // systemProgram: SystemProgram.programId,
                })
                .instruction();
        }

        const tx = new Transaction({ feePayer: signerPk });
        tx.add(ix);

        const signature = await this.txSend(connection, tx, keypair);
        return { signature, root: rootPda };
    }
}

export default IQDB;
