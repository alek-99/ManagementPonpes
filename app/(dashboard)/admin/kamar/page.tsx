import { requireRole } from "@/lib/auth";
import pool from "@/lib/db";
import type { RowDataPacket } from "mysql2";
import AkademikManager from "@/components/admin/AkademikManager";

export default async function KamarPage() {
  await requireRole(["admin"]);

  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT id, nama_kamar, gedung, kapasitas, musyrif, aktif
     FROM kamar
     ORDER BY nama_kamar ASC`
  );

  return (
    <AkademikManager
      menu="kamar"
      title="Data Kamar"
      subtitle="Kelola kamar, gedung, kapasitas dan musyrif."
      initialData={JSON.parse(JSON.stringify(rows))}
      santriOptions={[]}
    />
  );
}