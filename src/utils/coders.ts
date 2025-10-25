import {  BorshAccountsCoder, BorshInstructionCoder } from "@coral-xyz/anchor";
import type { Idl } from "@coral-xyz/anchor";
export function makeAccountsCoder(idl: Idl) {
    return new BorshAccountsCoder(idl);
}

export function makeIxCoder(idl: Idl) {
    return new BorshInstructionCoder(idl);
}
