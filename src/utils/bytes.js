"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.toU8 = exports.toStr = void 0;
const toStr = (u8) => {
    try {
        if (typeof u8 === "string")
            return u8;
        if (u8 instanceof Uint8Array)
            return new TextDecoder().decode(u8);
        if (Buffer.isBuffer(u8))
            return u8.toString("utf8");
        if (Array.isArray(u8))
            return Buffer.from(u8).toString("utf8");
        if (u8?.data)
            return Buffer.from(u8.data).toString("utf8");
        return String(u8 ?? "");
    }
    catch {
        return String(u8 ?? "");
    }
};
exports.toStr = toStr;
const toU8 = (x) => {
    if (x instanceof Uint8Array)
        return x;
    if (Buffer.isBuffer(x))
        return new Uint8Array(x);
    if (Array.isArray(x))
        return new Uint8Array(x);
    if (x?.data)
        return new Uint8Array(x.data);
    return new Uint8Array();
};
exports.toU8 = toU8;
