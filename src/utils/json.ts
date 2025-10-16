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
