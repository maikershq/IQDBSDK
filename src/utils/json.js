"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.tryParseJsonLoose = tryParseJsonLoose;
exports.pushRow = pushRow;
exports.buildInstructionPayload = buildInstructionPayload;
exports.pretty = pretty;
function tryParseJsonLoose(s) {
    if (!s)
        return {};
    let normalized = s.trim();
    if (!/^\s*\{/.test(normalized)) {
        return { value: normalized };
    }
    normalized = normalized
        .replace(/'([^']*)'/g, (_m, g1) => `"${g1}"`)
        .replace(/(\w+)\s*:/g, `"$1":`);
    try {
        return JSON.parse(normalized);
    }
    catch {
        try {
            const fixed = normalized.replace(/(\{|,)\s*([A-Za-z0-9_]+)\s*:/g, `$1 "$2":`);
            return JSON.parse(fixed);
        }
        catch {
            return { raw: s };
        }
    }
}
function pushRow(byTable, tableName, row) {
    if (!byTable[tableName])
        byTable[tableName] = [];
    byTable[tableName].push(row);
}
function buildInstructionPayload(beforeStr, afterStr) {
    const trimmed = (afterStr ?? "").trim();
    if (trimmed.length === 0) {
        // delete
        return ""; // reader's parseInstructionContent process this with  __delete
    }
    const before = tryParseJsonLoose(beforeStr || "{}");
    const after = tryParseJsonLoose(afterStr || "{}");
    const payload = {};
    const keys = new Set([...Object.keys(before || {}), ...Object.keys(after || {})]);
    for (const k of keys) {
        const bv = before?.[k];
        const av = after?.[k];
        if (JSON.stringify(bv) !== JSON.stringify(av)) {
            payload[k] = av;
        }
    }
    return JSON.stringify(payload);
}
function pretty(obj) {
    return JSON.stringify(obj, null, 2);
}
