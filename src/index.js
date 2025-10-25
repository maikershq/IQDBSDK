"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateTable = exports.initializeRoot = exports.readRowsByTableWithExt = exports.readRowsByTable = exports.searchTableByName = exports.getTableColumns = exports.collectRowsFromTxRef = exports.readRootAndTables = exports.readTableMeta = exports.listRootTables = exports.getProvider = exports.getProgram = exports.getCtx = exports.updateTableList = exports.pushInstruction = exports.writeRow = exports.ensureExtTable = exports.ensureTable = exports.ensureRoot = exports.createExtTable = exports.createTable = void 0;
exports.createIQDB = createIQDB;
var writeHandler_1 = require("./functions/writers/writeHandler");
Object.defineProperty(exports, "createTable", { enumerable: true, get: function () { return writeHandler_1.createTable; } });
Object.defineProperty(exports, "createExtTable", { enumerable: true, get: function () { return writeHandler_1.createExtTable; } });
Object.defineProperty(exports, "ensureRoot", { enumerable: true, get: function () { return writeHandler_1.ensureRoot; } });
Object.defineProperty(exports, "ensureTable", { enumerable: true, get: function () { return writeHandler_1.ensureTable; } });
Object.defineProperty(exports, "ensureExtTable", { enumerable: true, get: function () { return writeHandler_1.ensureExtTable; } });
Object.defineProperty(exports, "writeRow", { enumerable: true, get: function () { return writeHandler_1.writeRow; } });
Object.defineProperty(exports, "pushInstruction", { enumerable: true, get: function () { return writeHandler_1.pushInstruction; } });
Object.defineProperty(exports, "updateTableList", { enumerable: true, get: function () { return writeHandler_1.updateTableList; } });
var anchorItems_1 = require("./utils/anchorItems");
Object.defineProperty(exports, "getCtx", { enumerable: true, get: function () { return anchorItems_1.getCtx; } });
Object.defineProperty(exports, "getProgram", { enumerable: true, get: function () { return anchorItems_1.getProgram; } });
Object.defineProperty(exports, "getProvider", { enumerable: true, get: function () { return anchorItems_1.getProvider; } });
var readHandlerfunction_1 = require("./functions/readers/readHandlerfunction");
Object.defineProperty(exports, "listRootTables", { enumerable: true, get: function () { return readHandlerfunction_1.listRootTables; } });
Object.defineProperty(exports, "readTableMeta", { enumerable: true, get: function () { return readHandlerfunction_1.readTableMeta; } });
var reader_1 = require("./functions/readers/reader");
Object.defineProperty(exports, "readRootAndTables", { enumerable: true, get: function () { return reader_1.readRootAndTables; } });
Object.defineProperty(exports, "collectRowsFromTxRef", { enumerable: true, get: function () { return reader_1.collectRowsFromTxRef; } });
Object.defineProperty(exports, "getTableColumns", { enumerable: true, get: function () { return reader_1.getTableColumns; } });
Object.defineProperty(exports, "searchTableByName", { enumerable: true, get: function () { return reader_1.searchTableByName; } });
Object.defineProperty(exports, "readRowsByTable", { enumerable: true, get: function () { return reader_1.readRowsByTable; } });
Object.defineProperty(exports, "readRowsByTableWithExt", { enumerable: true, get: function () { return reader_1.readRowsByTableWithExt; } });
var initialize_1 = require("./functions/writers/initialize");
Object.defineProperty(exports, "initializeRoot", { enumerable: true, get: function () { return initialize_1.initializeRoot; } });
Object.defineProperty(exports, "updateTable", { enumerable: true, get: function () { return initialize_1.updateTable; } });
const W = __importStar(require("./functions/writers/writeHandler"));
const R1 = __importStar(require("./functions/readers/readHandlerfunction"));
const R2 = __importStar(require("./functions/readers/reader"));
const I = __importStar(require("./functions/writers/initialize"));
function createIQDB(ctx = {}) {
    return {
        // writers
        ensureRoot: (...a) => W.ensureRoot(...a),
        ensureTable: (...a) => W.ensureTable(...a),
        ensureExtTable: (...a) => W.ensureExtTable(...a),
        createTable: (...a) => W.createTable(...a),
        createExtTable: (...a) => W.createExtTable(...a),
        writeRow: (...a) => W.writeRow(...a),
        pushInstruction: (...a) => W.pushInstruction(...a),
        updateTableList: (...a) => W.updateTableList(...a),
        // readers
        listRootTables: (...a) => R1.listRootTables(...a),
        readTableMeta: (...a) => R1.readTableMeta(...a),
        readRootAndTables: (...a) => R2.readRootAndTables(...a),
        collectRowsFromTxRef: (...a) => R2.collectRowsFromTxRef(...a),
        getTableColumns: (...a) => R2.getTableColumns(...a),
        searchTableByName: (...a) => R2.searchTableByName(...a),
        readRowsByTable: (...a) => R2.readRowsByTable(...a),
        // init helpers
        initializeRoot: (...a) => I.initializeRoot(...a),
        updateTable: (...a) => I.updateTable(...a),
    };
}
