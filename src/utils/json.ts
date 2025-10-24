export type Row = Record<string, any>;

export function tryParseJsonLoose(s: string): Row {
    if (!s) return {};
    let normalized = s.trim();

    if (!/^\s*\{/.test(normalized)) {
        return { value: normalized };
    }

    normalized = normalized
        .replace(/'([^']*)'/g, (_m, g1) => `"${g1}"`)
        .replace(/(\w+)\s*:/g, `"$1":`);

    try {
        return JSON.parse(normalized);
    } catch {
        try {
            const fixed = normalized.replace(/(\{|,)\s*([A-Za-z0-9_]+)\s*:/g, `$1 "$2":`);
            return JSON.parse(fixed);
        } catch {
            return { raw: s };
        }
    }
}

export function pushRow(byTable: Record<string, Row[]>, tableName: string, row: Row) {
    if (!byTable[tableName]) byTable[tableName] = [];
    byTable[tableName].push(row);
}
export function buildInstructionPayload(beforeStr: string, afterStr: string): string {
    const trimmed = (afterStr ?? "").trim();
    if (trimmed.length === 0) {
        // delete
        return ""; // reader's parseInstructionContent process this with  __delete
    }
    const before = tryParseJsonLoose(beforeStr || "{}");
    const after = tryParseJsonLoose(afterStr || "{}");
    const payload: Record<string, any> = {};
    const keys = new Set<string>([...Object.keys(before || {}), ...Object.keys(after || {})]);
    for (const k of keys) {
        const bv = (before as any)?.[k];
        const av = (after as any)?.[k];
        if (JSON.stringify(bv) !== JSON.stringify(av)) {
            payload[k] = av;
        }
    }
    return JSON.stringify(payload);
}
export function pretty(obj: any) {
    return JSON.stringify(obj, null, 2);
}