import { Idl } from "@coral-xyz/anchor";
import fs from "fs";
import path from "path";

export function loadIdlFromFile(idlPath: string): Idl {
    const abs = path.isAbsolute(idlPath) ? idlPath : path.join(process.cwd(), idlPath);
    return JSON.parse(fs.readFileSync(abs, "utf8")) as Idl;
}
