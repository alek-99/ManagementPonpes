import "server-only";

import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import pool from "@/lib/db";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { RowDataPacket } from "mysql2/promise";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireRole(["admin", "pimpinan"]);

    const { id } = await context.params;
    const pengeluaranId = Number(id);

    if (!Number.isSafeInteger(pengeluaranId) || pengeluaranId <= 0) {
      return NextResponse.json({ message: "ID tidak valid." }, { status: 400 });
    }

    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT bukti FROM pengeluaran WHERE id = ? LIMIT 1`,
      [pengeluaranId]
    );

    const filename = rows[0]?.bukti;

    if (
      typeof filename !== "string" ||
      !/^[a-f0-9-]+\.(jpg|png|pdf)$/i.test(filename)
    ) {
      return NextResponse.json(
        { message: "Bukti pengeluaran tidak ditemukan." },
        { status: 404 }
      );
    }

    const filePath = path.join(
      process.cwd(),
      "storage",
      "app",
      "private",
      "bukti-pengeluaran",
      filename
    );

    const buffer = await readFile(filePath);
    const extension = path.extname(filename).toLowerCase();
    const contentType =
      extension === ".pdf"
        ? "application/pdf"
        : extension === ".png"
          ? "image/png"
          : "image/jpeg";

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `inline; filename="${filename}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json(
      { message: "Tidak dapat mengakses bukti pengeluaran." },
      { status: 403 }
    );
  }
}
