import {ensureExtTable, ensureRoot, ensureTable, IQDB, pushInstruction, writeRow} from "./src";
import {colorGreen, startReaders} from "./terminalTool";
import {asciiart} from "./src/asciiart";

async function main() {
    await console.log(colorGreen(asciiart));
    await ensureRoot();

    await ensureTable("IQTeamList", ["name", "gender"], "name");

    // Example of Write Row Data
    await writeRow("IQTeamList", `{ name:'zo', gender:'girl' }`);
    await writeRow("IQTeamList", `{ name:'g', gender:'guy' }`);
    await writeRow("IQTeamList", `{ name:'0sum', gender:'guy' }`);
    await writeRow("IQTeamList", `{ name:'spacebun', gender:'guy' }`);

    // // Example of Write ExtTable
    const extName = await ensureExtTable("IQTeamList", "zo", "phone", ["number"], "number");
    await writeRow(extName, `{ number:'010-1234-5678' }`);


    const targetTxSig = "3LmZN1g2JRgGbksjCzznrGaFRcdQ7NtHHMHfd591AcpKbJHY8jzE9XXU3CduYpT9GaKgrhq19jyeJnWbfMXZSY5R";
    await pushInstruction("CatFood", targetTxSig, `{ name:'apple', price:10 }`, `{ name:'apple', price:6900 }`); // Update
    await pushInstruction("CatFood", targetTxSig, `{ name:'fish', price:350 }`, ""); // Delete

    await startReaders();
}

main().catch((e) => {
    console.error(e);
    process.exit(1);
});