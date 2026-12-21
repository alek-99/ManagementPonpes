
import pool from "@/lib/db";
import { requireRole } from "@/lib/auth";
import JenisPembayaranClient from "@/components/admin/JenisPembayaranClient";
import type { RowDataPacket } from "mysql2";

// export const dynamic = "force-dynamic";

export interface JenisPembayaran extends RowDataPacket {
  id: number;
  kode: string;
  nama: string;
  deskripsi: string | null;
  periode: "bulanan" | "tahunan" | "sekali";
  nominal_default: number;
  wajib: number;
  aktif: number;
}

export default async function JenisPembayaranPage() {
  await requireRole(["admin"]);

  const [rows] = await pool.execute<JenisPembayaran[]>(
    `SELECT
       id, kode, nama, deskripsi, periode,
       nominal_default, wajib, aktif
     FROM jenis_pembayaran
     ORDER BY dibuat_pada DESC`
  );

  return <JenisPembayaranClient data={JSON.parse(JSON.stringify(rows))} />;
}
