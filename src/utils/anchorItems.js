"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getProvider = getProvider;
exports.getProgram = getProgram;
exports.getCtx = getCtx;
const anchor_1 = require("@coral-xyz/anchor");
const configs_1 = require("../configs");
const web3_js_1 = require("@solana/web3.js");
const idl_1 = require("./idl");
const pda_provider_1 = require("../provider/pda.provider");
function getProvider() {
    const connection = new web3_js_1.Connection(configs_1.configs.network, "confirmed");
    const wallet = anchor_1.AnchorProvider.local().wallet; // Uses ~/.config/solana/id.json
    const provider = new anchor_1.AnchorProvider(connection, wallet, {
        preflightCommitment: "confirmed",
    });
    (0, anchor_1.setProvider)(provider);
    return provider;
}
function getProgram() {
    const idl = (0, idl_1.loadIdlFromFile)("./target/idl/idl.json");
    const programId = new web3_js_1.PublicKey(configs_1.configs.programId);
    return new anchor_1.Program(idl, programId);
}
function getCtx() {
    const provider = getProvider();
    const { connection } = provider;
    const signer = provider.wallet;
    const keypair = signer.payer;
    const signerPk = signer.publicKey;
    const rootPda = (0, pda_provider_1.pdaRoot)(signerPk);
    const txRefPda = (0, pda_provider_1.pdaTxRef)(signerPk);
    return { provider, connection, signer, keypair, signerPk, rootPda, txRefPda };
}
