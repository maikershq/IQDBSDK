"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.loadIdlFromFile = loadIdlFromFile;
exports.isValidTableAccountData = isValidTableAccountData;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const crypto_1 = require("crypto");
const TABLE_DISCRIMINATOR = (0, crypto_1.createHash)("sha256")
    .update("account:Table")
    .digest()
    .subarray(0, 8);
function loadIdlFromFile(idlPath) {
    const abs = path_1.default.isAbsolute(idlPath) ? idlPath : path_1.default.join(process.cwd(), idlPath);
    return JSON.parse(fs_1.default.readFileSync(abs, "utf8"));
}
function isValidTableAccountData(data) {
    if (!data || data.length < 8)
        return false;
    const disc = data.subarray(0, 8);
    return disc.equals(TABLE_DISCRIMINATOR);
}
