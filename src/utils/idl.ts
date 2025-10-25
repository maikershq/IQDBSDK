import type { Idl } from "@coral-xyz/anchor";

import fs from "fs";
import path from "path";
import { createHash } from "crypto";
import idlJson from "../../target/idl/idl.json";
const TABLE_DISCRIMINATOR: Buffer = createHash("sha256")
    .update("account:Table")
    .digest()
    .subarray(0, 8);

export function loadIDL(): Idl {
    return idlJson as Idl;
}
export function isValidTableAccountData(data?: Buffer | null): boolean {
    if (!data || data.length < 8) return false;
    const disc = data.subarray(0, 8);
    return disc.equals(TABLE_DISCRIMINATOR);
}
