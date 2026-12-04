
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

async function readJSON<T>(filename: string): Promise<T> {
  const filePath = path.resolve(
    process.cwd(),
    "..",
    "data",
    "metadata",
    filename
  );

  return JSON.parse(await readFile(filePath, "utf-8")) as T;
}

async function readReport(filename: string) {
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
    const [
      kmeansSummary,
      dbscanSummary,
      kmeansClusters,
      kmeansElbow,
      dbscanClusters,
      dbscanGrid,
    ] = await Promise.all([
      readJSON<Record<string, unknown>>("kmeans_summary.json"),
      readJSON<Record<string, unknown>>("dbscan_summary.json"),
      readReport("kmeans_clusters.csv"),
      readReport("kmeans_elbow.csv"),
      readReport("dbscan_clusters.csv"),
      readReport("dbscan_grid.csv"),
    ]);

    if (
      !kmeansClusters.length ||
      !kmeansElbow.length ||
      !dbscanClusters.length ||
      !dbscanGrid.length
    ) {
      return NextResponse.json(
        { error: "One or more clustering reports contain no data." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      source: "Saved clustering experiment artifacts",
      evaluation: "20,000-row training sample (2016–2022)",
      feature_count: 162,
      is_kev_used_as_input: false,
      kmeans: {
        summary: kmeansSummary,
        clusters: kmeansClusters,
        elbow: kmeansElbow,
      },
      dbscan: {
        summary: dbscanSummary,
        clusters: dbscanClusters,
        grid: dbscanGrid,
      },
      figures: {
        kmeans_elbow: "/api/clustering-lab/figures/day3_kmeans_elbow.png",
        kmeans_pca: "/api/clustering-lab/figures/day3_kmeans_pca.png",
        dbscan_kdistance: "/api/clustering-lab/figures/day3_dbscan_kdistance.png",
        dbscan_pca: "/api/clustering-lab/figures/day3_dbscan_pca.png",
      },
      caveat:
        "Clusters are descriptive and unsupervised. KEV labels were excluded from clustering inputs and used only for post-clustering evaluation.",
    });
  } catch (error) {
    console.error("Clustering Lab API error:", error);

    return NextResponse.json(
      {
        error:
          "Unable to load clustering artifacts. Check data/metadata/kmeans_summary.json, data/metadata/dbscan_summary.json, and the clustering CSV files in reports.",
      },
      { status: 500 }
    );
  }
}
