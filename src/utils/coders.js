"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.makeAccountsCoder = makeAccountsCoder;
exports.makeIxCoder = makeIxCoder;
const anchor_1 = require("@coral-xyz/anchor");
function makeAccountsCoder(idl) {
    return new anchor_1.BorshAccountsCoder(idl);
}
function makeIxCoder(idl) {
    return new anchor_1.BorshInstructionCoder(idl);
}
