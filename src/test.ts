// /** ------------------- Main entry point: sequential example execution ------------------- */
//
// // export async function main() {
// //     // 0. Provider & signer
// //     const provider = getProvider();
// //     const { connection } = provider;
// //     const signer = provider.wallet;
// //     const keypair = (signer as any).payer;
// //     const _pdaRoot = pdaRoot(signer.publicKey)
// //
// //     const _txRef = pdaTxRef(signer.publicKey)
// //     const tableNameBytes = enc.encode("spacebun_table"); // table name
// //
// //     const table = pdaTable(_pdaRoot,tableNameBytes)
// //
// //     const writeRowTx = await writeRow(signer.publicKey,_pdaRoot,table,_txRef,"spacebun_table","{name:'firstTry',model:'test_model',serial_number:'xxxx',status:'active'}");
// //
// //     const _writeRow = await txSend(connection,writeRowTx,keypair)
// //
// //     console.log(writeRowTx)
// //     console.log("tx:", _writeRow);
// //     console.log("✅ Done.");
// // }
// // // Execute if run directly
// // //
// // if (require.main === module) {
// //     main().catch((e) => {
// //         console.error(e);
// //         process.exit(1);
// //     });
// // }
// export async function main() {
//     // 0. Provider & signer
//     const provider = getProvider();
//     const { connection } = provider;
//     const signer = provider.wallet;
//     const keypair = (signer as any).payer;
//
//     //
//     const _pdaRoot = pdaRoot(signer.publicKey)
//     //
//     // const initRootTx = await initializeRoot(signer.publicKey)
//     // const initRoot = await txSend(connection,initRootTx,keypair)
//     // console.log("tx:", initRoot);
//
//     console.log("create_table...");
//     const crateTableTx = await createTable(signer.publicKey,_pdaRoot,"spacebun_table",["id","name","session_pda"]);
//
//     const crateTable = await txSend(connection,crateTableTx,keypair)
//
//     console.log("tx:", crateTable);
//
//
//     const _txRef = pdaTxRef(signer.publicKey)
//     const tableNameBytes = enc.encode("spacebun_table");
//
//     const catfoodTable = pdaTable(_pdaRoot,tableNameBytes)
//     const writeRowTx = await writeRow(signer.publicKey,_pdaRoot,catfoodTable,_txRef,"spacebun_table","{ id:'1', name:'supermicro', session_pda:'ABC123cde'}");
//     const _writeRow = await txSend(connection,writeRowTx,keypair)
//
//
//
//     console.log("tx:", _writeRow);
//
//     console.log("✅ Done.");
// }
// // Execute if run directly
// //
// if (require.main === module) {
//     main().catch((e) => {
//         console.error(e);
//         process.exit(1);
//     });
//
//     // action, 1 initialize but when user want to create table , we can do this .
//
//     // create table . check the initialize first and do initialize and make the table
//     // update table search the wallet id and check thats right , update the table
//
// }