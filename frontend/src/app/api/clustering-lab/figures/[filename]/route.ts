import { NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";

const allowedFiles = new Set([
  "day3_kmeans_elbow.png",
  "day3_kmeans_pca.png",
  "day3_dbscan_kdistance.png",
  "day3_dbscan_pca.png",
]);

export async function GET(
  _request: Request,
  context: { params: Promise<{ filename: string }> }
) {
  try {
    const { filename } = await context.params;

    if (!allowedFiles.has(filename)) {
      return new NextResponse("Not found", { status: 404 });
    }

    const filePath = path.resolve(
      process.cwd(),
      "..",
      "reports",
      "figures",
      filename
    );

    const image = await readFile(filePath);

    return new NextResponse(new Uint8Array(image), {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Clustering figure error:", error);
    return new NextResponse("Figure not found", { status: 404 });
  }
}