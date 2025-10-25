"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendTx = sendTx;
exports.getSignaturesFor = getSignaturesFor;
exports.decodeAllIxsFromTx = decodeAllIxsFromTx;
const web3_js_1 = require("@solana/web3.js");
const bs58_1 = __importDefault(require("bs58"));
const bytes_1 = require("./bytes");
async function sendTx(connection, tx, keypair) {
    return await (0, web3_js_1.sendAndConfirmTransaction)(connection, tx, [keypair]);
}
async function getSignaturesFor(address, connection, limit) {
    const out = [];
    let before = undefined;
    while (out.length < limit) {
        const chunk = await connection.getSignaturesForAddress(address, { limit: Math.min(1000, limit - out.length), before });
        if (chunk.length === 0)
            break;
        out.push(...chunk);
        before = chunk[chunk.length - 1].signature;
    }
    return out;
}
function decodeAllIxsFromTx(tx, programIdB58, ixCoder) {
    const accKeys = tx.transaction?.message?.accountKeys ?? [];
    const out = [];
    const outer = tx.transaction?.message?.instructions ?? [];
    const innerGroups = tx.meta?.innerInstructions ?? [];
    const inner = innerGroups.flatMap(g => g.instructions ?? []);
    const all = [...outer, ...inner];
    for (const ix of all) {
        const pidIndex = ix.programIdIndex;
        const pid = pidIndex != null ? (accKeys[pidIndex]?.pubkey || accKeys[pidIndex]) : ix.programId;
        const pidB58 = typeof pid?.toBase58 === "function" ? pid.toBase58() : String(pid);
        if (pidB58 !== programIdB58)
            continue;
        const data = ix.data;
        if (!data)
            continue;
        try {
            const decoded = ixCoder.decode(typeof data === "string" ? data : bs58_1.default.encode((0, bytes_1.toU8)(data)), "base58");
            if (decoded)
                out.push(decoded);
        }
        catch {
            // skip if not decodable by this IDL
        }
    }
    return out;
}
