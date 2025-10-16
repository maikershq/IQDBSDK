export const toStr = (u8: any) => {
    try {
        if (typeof u8 === "string") return u8;
        if (u8 instanceof Uint8Array) return new TextDecoder().decode(u8);
        if (Buffer.isBuffer(u8)) return u8.toString("utf8");
        if (Array.isArray(u8)) return Buffer.from(u8).toString("utf8");
        if (u8?.data) return Buffer.from(u8.data).toString("utf8");
        return String(u8 ?? "");
    } catch {
        return String(u8 ?? "");
    }
};

export const toU8 = (x: any): Uint8Array => {
    if (x instanceof Uint8Array) return x;
    if (Buffer.isBuffer(x)) return new Uint8Array(x);
    if (Array.isArray(x)) return new Uint8Array(x);
    if (x?.data) return new Uint8Array(x.data);
    return new Uint8Array();
};
