
export {
    createTable, createExtTable, ensureRoot, ensureTable, ensureExtTable,
    writeRow, pushInstruction, updateTableList,
} from "./functions/writers/writeHandler"

export { listRootTables, readTableMeta } from "./functions/readers/readHandlerfunction"

export {
    readRootAndTables, collectRowsFromTxRef, getTableColumns,
    searchTableByName, readRowsByTable, readTxRefPretty,
} from "./functions/readers/reader"

export { initializeRoot, updateTable } from "./functions/writers/initialize"

import * as W from "./functions/writers/writeHandler"
import * as R1 from "./functions/readers/readHandlerfunction"
import * as R2 from "./functions/readers/reader"
import * as I from "./functions/writers/initialize"

export type IQDBCtx = {
    connection?: unknown
    wallet?: unknown
    programId?: string
    logger?: Partial<Record<"debug"|"info"|"warn"|"error", (...a:any[])=>void>>
}

export function createIQDB(ctx: IQDBCtx = {}) {
    return {
        // writers
        ensureRoot: (...a: Parameters<typeof W.ensureRoot>) => W.ensureRoot(...a),
        ensureTable: (...a: Parameters<typeof W.ensureTable>) => W.ensureTable(...a),
        ensureExtTable: (...a: Parameters<typeof W.ensureExtTable>) => W.ensureExtTable(...a),
        createTable: (...a: Parameters<typeof W.createTable>) => W.createTable(...a),
        createExtTable: (...a: Parameters<typeof W.createExtTable>) => W.createExtTable(...a),
        writeRow: (...a: Parameters<typeof W.writeRow>) => W.writeRow(...a),
        pushInstruction: (...a: Parameters<typeof W.pushInstruction>) => W.pushInstruction(...a),
        updateTableList: (...a: Parameters<typeof W.updateTableList>) => W.updateTableList(...a),

        // readers
        listRootTables: (...a: Parameters<typeof R1.listRootTables>) => R1.listRootTables(...a),
        readTableMeta: (...a: Parameters<typeof R1.readTableMeta>) => R1.readTableMeta(...a),
        readRootAndTables: (...a: Parameters<typeof R2.readRootAndTables>) => R2.readRootAndTables(...a),
        collectRowsFromTxRef: (...a: Parameters<typeof R2.collectRowsFromTxRef>) => R2.collectRowsFromTxRef(...a),
        getTableColumns: (...a: Parameters<typeof R2.getTableColumns>) => R2.getTableColumns(...a),
        searchTableByName: (...a: Parameters<typeof R2.searchTableByName>) => R2.searchTableByName(...a),
        readRowsByTable: (...a: Parameters<typeof R2.readRowsByTable>) => R2.readRowsByTable(...a),
        readTxRefPretty: (...a: Parameters<typeof R2.readTxRefPretty>) => R2.readTxRefPretty(...a),

        // init helpers
        initializeRoot: (...a: Parameters<typeof I.initializeRoot>) => I.initializeRoot(...a),
        updateTable: (...a: Parameters<typeof I.updateTable>) => I.updateTable(...a),
    }
}

export type IQDB = ReturnType<typeof createIQDB>