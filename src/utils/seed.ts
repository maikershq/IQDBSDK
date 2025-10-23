import { keccak_256 } from "@noble/hashes/sha3";
import { Buffer } from "buffer";

const HEX_64_REGEX = /^[0-9a-fA-F]{64}$/;
const encoder = new TextEncoder();

/**
 * Normalizes an input table identifier into the canonical seed bytes.
 * Accepts either a plain name (will be hashed) or a 64-char hex seed.
 */
export function deriveSeedBytes(name: string): Uint8Array {
    const trimmed = name.trim()
    if (HEX_64_REGEX.test(trimmed)) {
        return Uint8Array.from(Buffer.from(trimmed, 'hex'))
    }
    return keccak_256(encoder.encode(trimmed))
}
/**
 * Returns the hex representation (lowercase) of the canonical seed.
 */
export function deriveSeedHex(name: string): string {
    const trimmed = name.trim();
    if (HEX_64_REGEX.test(trimmed)) {
        return trimmed.toLowerCase();
    }
    return Buffer.from(deriveSeedBytes(trimmed)).toString("hex");
}
