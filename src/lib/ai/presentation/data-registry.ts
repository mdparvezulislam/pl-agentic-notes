import type { DatasetEntry, DerivedMetric } from "@/lib/ai/presentation/types";

function parseCsvLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function coerceCell(raw: string): string | number {
  const cleaned = raw.replace(/[$,৳%\s,]/g, "");
  if (cleaned !== "" && /^-?\d+(\.\d+)?$/.test(cleaned)) {
    const num = Number(cleaned);
    if (Number.isFinite(num)) return num;
  }
  return raw;
}

function tryParseJsonArray(rawText: string): DatasetEntry | null {
  const trimmed = rawText.trim();
  const match = trimmed.match(/\[[\s\S]*\]/);
  if (!match) return null;
  try {
    const parsed: unknown = JSON.parse(match[0]);
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    const first = parsed[0];
    if (!first || typeof first !== "object" || Array.isArray(first)) return null;
    const columns = Object.keys(first as Record<string, unknown>).slice(0, 16);
    if (columns.length === 0) return null;
    const rows = parsed.slice(0, 60).map((item) => {
      const rec = item as Record<string, unknown>;
      return columns.map((col) => {
        const v = rec[col];
        if (typeof v === "number" && Number.isFinite(v)) return v;
        return String(v ?? "");
      });
    });
    return {
      id: "ds1",
      name: "JSON Dataset",
      columns,
      rows,
      provenance: "json_input",
    };
  } catch {
    return null;
  }
}

function tryParseDelimitedBlock(rawText: string): DatasetEntry | null {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  // Find contiguous lines with >= 2 commas or tabs
  for (const delimiter of [",", "\t", "|"]) {
    const tableLines = lines.filter((line) => {
      if (delimiter === "|" && /^\|?[\s:-]+\|/.test(line)) return false;
      const parts = parseCsvLine(line, delimiter);
      return parts.length >= 2;
    });
    if (tableLines.length >= 2) {
      const stripOuterPipes = (arr: string[]) =>
        delimiter === "|"
          ? arr.filter((cell, idx) => !(cell === "" && (idx === 0 || idx === arr.length - 1)))
          : arr;
      const headers = stripOuterPipes(parseCsvLine(tableLines[0], delimiter)).slice(0, 16);
      const rows = tableLines
        .slice(1, 61)
        .map((line) =>
          stripOuterPipes(parseCsvLine(line, delimiter))
            .slice(0, headers.length)
            .map(coerceCell),
        )
        .filter((row) => row.length > 0);
      if (headers.length >= 2 && rows.length >= 1) {
        return {
          id: "ds1",
          name: delimiter === "\t" ? "TSV Dataset" : delimiter === "|" ? "Table Dataset" : "CSV Dataset",
          columns: headers,
          rows,
          provenance: "tabular_input",
        };
      }
    }
  }
  return null;
}

/**
 * Deterministic Data Ingestion & Registry Agent.
 * Extracts typed datasets and computes verified summary metrics with stored formulas.
 */
export function ingestRawData(rawText: string): {
  datasets: DatasetEntry[];
  metrics: DerivedMetric[];
} {
  const datasets: DatasetEntry[] = [];
  const metrics: DerivedMetric[] = [];

  const jsonDs = tryParseJsonArray(rawText);
  if (jsonDs) {
    datasets.push(jsonDs);
  } else {
    const csvDs = tryParseDelimitedBlock(rawText);
    if (csvDs) datasets.push(csvDs);
  }

  for (const ds of datasets) {
    ds.columns.forEach((col, colIdx) => {
      const numericVals = ds.rows
        .map((r) => r[colIdx])
        .filter((v): v is number => typeof v === "number" && Number.isFinite(v));

      if (numericVals.length >= 2) {
        const sum = numericVals.reduce((acc, n) => acc + n, 0);
        const max = Math.max(...numericVals);
        const avg = sum / numericVals.length;
        metrics.push({
          id: `m_${ds.id}_${colIdx}_sum`,
          label: `Total ${col}`,
          value: Number.isInteger(sum) ? sum.toLocaleString("en-US") : sum.toFixed(2),
          formula: `SUM(${ds.id}.${col})`,
          sourceRef: `${ds.id}.col.${col}`,
        });
        metrics.push({
          id: `m_${ds.id}_${colIdx}_avg`,
          label: `Avg ${col} (max ${max.toLocaleString("en-US")})`,
          value: avg.toFixed(1),
          formula: `AVG(${ds.id}.${col})`,
          sourceRef: `${ds.id}.col.${col}`,
        });
      }
    });
  }

  return { datasets, metrics: metrics.slice(0, 12) };
}
