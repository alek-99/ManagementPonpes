import { requireRole } from "@/lib/auth";
import pool from "@/lib/db";
import type { RowDataPacket } from "mysql2";
import AkademikManager from "@/components/admin/AkademikManager";

export default async function TahunAjaranPage() {
  await requireRole(["admin"]);

  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT id, nama, tanggal_mulai, tanggal_selesai, aktif
     FROM tahun_ajaran
     ORDER BY tanggal_mulai DESC`
  );

  return (
    <AkademikManager
      menu="tahun-ajaran"
      title="Tahun Ajaran"
      subtitle="Kelola periode tahun ajaran pondok pesantren."
      initialData={JSON.parse(JSON.stringify(rows))}
      santriOptions={[]}
    />
  );
}