"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.instructionFilter = instructionFilter;
const anchorItems_1 = require("../../utils/anchorItems");
const reader_1 = require("./reader");
///Check: I think ai apply this on the "readRowsByTable" on reader function
async function instructionFilter(tableName) {
    const provider = (0, anchorItems_1.getProvider)();
    const { connection } = provider;
    const signer = provider.wallet;
    const keypair = signer.payer;
    const signerPk = signer.publicKey;
    const userPubkey = signerPk.toBase58();
    try {
        const table = await (0, reader_1.searchTableByName)({
            idlPath: "./target/idl/idl.json",
            userPubkey: userPubkey,
            tableName: tableName || "default_table",
            maxTx: 50,
        });
        // reads table rows, finds most recent instruction for each row by matching signature
        const filteredRows = table.sigContentRows.map((row) => {
            const matchingTarget = table.targetContent.find((target) => target.signature === row.signature);
            if (matchingTarget) {
                // Replace content with targetContent's content
                return {
                    ...row,
                    content: matchingTarget.content
                };
            }
            // Return original row if no match found
            return row;
        });
        console.log(" filteredRows: ", filteredRows);
        return filteredRows;
    }
    catch (e) {
        console.error("  ! searchTableByName failed:", e?.message ?? e);
    }
    return { status: "instructionFilter executed" };
}
