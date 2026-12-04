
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

async function loadCSV(filename: string) {
  const csvPath = path.resolve(
    process.cwd(),
    "..",
    "reports",
    filename
  );

  const csv = await readFile(csvPath, "utf-8");
  return parseCSV(csv);
}

export async function GET() {
  try {
    const rows = await loadCSV("model_comparison_validation.csv");

    if (rows.length === 0) {
      return NextResponse.json(
        { error: "The validation comparison CSV contains no result rows." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      source: "model_comparison_validation.csv",
      evaluation: "2023 validation",
      count: rows.length,
      models: rows,
    });
  } catch (error) {
    console.error("Model comparison API error:", error);

    return NextResponse.json(
      {
        error:
          "Unable to load validation results. Check reports/model_comparison_validation.csv.",
      },
      { status: 500 }
    );
  }
}
