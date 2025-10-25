"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.constants = exports.configs = void 0;
const web3_js_1 = require("@solana/web3.js");
exports.configs = {
    network: process.env.NETWORK_URL || "https://devnet.helius-rpc.com/?api-key=fbb113ce-eeb4-4277-8c44-7153632d175a",
    programId: process.env.PROGRAM_ID || "7Vk5JJDxUBAaaAkpYQpWYCZNz4SVPm3mJFSxrBzTQuAX",
    rootSeed: "iqdb-root",
    tableSeed: "iqdb-table",
    txRefSeed: "iqdb-txref",
    instructionSeed: "instruction",
    targetSeed: "target",
};
exports.constants = {
    iqDataBaseContractId: new web3_js_1.PublicKey("7Vk5JJDxUBAaaAkpYQpWYCZNz4SVPm3mJFSxrBzTQuAX"),
};
