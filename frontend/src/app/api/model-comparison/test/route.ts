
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

async function loadReport(filename: string) {
  const filePath = path.resolve(
    process.cwd(),
    "..",
    "reports",
    filename
  );

  const csv = await readFile(filePath, "utf-8");
  return parseCSV(csv);
}

export async function GET() {
  try {
    const [ranking, results] = await Promise.all([
      loadReport("test_ranking_six_models.csv"),
      loadReport("test_results_six_models.csv"),
    ]);

    if (ranking.length !== 6 || results.length === 0) {
      return NextResponse.json(
        {
          error:
            "The six-model historical test reports are missing or incomplete.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      source: "Six-model historical test reports",
      evaluation: "2024 historical test",
      records: 39629,
      kev_records: 161,
      threshold_source: "2023 validation metadata",
      historical_test_access: true,
      model_count: ranking.length,
      ranking,
      results,
    });
  } catch (error) {
    console.error("Historical test comparison API error:", error);

    return NextResponse.json(
      {
        error:
          "Unable to load historical test reports. Check reports/test_ranking_six_models.csv and reports/test_results_six_models.csv.",
      },
      { status: 500 }
    );
  }
}
