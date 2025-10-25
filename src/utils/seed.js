"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.deriveSeedBytes = deriveSeedBytes;
exports.deriveSeedHex = deriveSeedHex;
const sha3_1 = require("@noble/hashes/sha3");
const buffer_1 = require("buffer");
const HEX_64_REGEX = /^[0-9a-fA-F]{64}$/;
const encoder = new TextEncoder();
/**
 * Normalizes an input table identifier into the canonical seed bytes.
 * Accepts either a plain name (will be hashed) or a 64-char hex seed.
 */
function deriveSeedBytes(name) {
    const trimmed = name.trim();
    if (HEX_64_REGEX.test(trimmed)) {
        return Uint8Array.from(buffer_1.Buffer.from(trimmed, 'hex'));
    }
    return (0, sha3_1.keccak_256)(encoder.encode(trimmed));
}
/**
 * Returns the hex representation (lowercase) of the canonical seed.
 */
function deriveSeedHex(name) {
    const trimmed = name.trim();
    if (HEX_64_REGEX.test(trimmed)) {
        return trimmed.toLowerCase();
    }
    return buffer_1.Buffer.from(deriveSeedBytes(trimmed)).toString("hex");
}
