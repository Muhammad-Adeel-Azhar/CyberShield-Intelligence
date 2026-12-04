
import { NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";

function parseCSV(csv: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let insideQuotes = false;

  for (let i = 0; i < csv.length; i++) {
    const char = csv[i];

    if (insideQuotes) {
      if (char === '"' && csv[i + 1] === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        insideQuotes = false;
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      insideQuotes = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (char !== "\r") {
      field += char;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  if (rows.length < 2) return [];

  const headers = rows[0].map((header) => header.trim());

  return rows.slice(1)
    .filter((values) => values.some((value) => value.trim() !== ""))
    .map((values) =>
      Object.fromEntries(
        headers.map((header, index) => [
          header,
          (values[index] ?? "").trim(),
        ])
      )
    );
}

export async function GET() {
  try {
    const csvPath = path.resolve(
      process.cwd(),
      "..",
      "reports",
      "test_results.csv"
    );

    const csv = await readFile(csvPath, "utf-8");
    const results = parseCSV(csv);

    if (results.length === 0) {
      return NextResponse.json(
        { error: "No evaluation results were found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      source: "test_results.csv",
      evaluation: "2024 held-out test set",
      count: results.length,
      test_records: 39629,
      positive_records: 161,
      negative_records: 39468,
      results,
    });
  } catch (error) {
    console.error("Model evaluation API error:", error);

    return NextResponse.json(
      {
        error:
          "Unable to load test_results.csv. Check that reports/test_results.csv exists.",
      },
      { status: 500 }
    );
  }
}
