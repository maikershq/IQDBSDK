"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.fetchAndDecode = fetchAndDecode;
async function fetchAndDecode(connection, coder, pubkey, accountName) {
    const info = await connection.getAccountInfo(pubkey);
    if (!info)
        return null;
    return coder.decode(accountName, info.data);
}
