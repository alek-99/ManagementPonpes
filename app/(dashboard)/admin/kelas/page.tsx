import { requireRole } from "@/lib/auth";
import pool from "@/lib/db";
import type { RowDataPacket } from "mysql2";
import AkademikManager from "@/components/admin/AkademikManager";

export default async function KelasPage() {
  await requireRole(["admin"]);

  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT id, nama, jenjang, wali_kelas, aktif
     FROM kelas
     ORDER BY nama ASC`
  );

  return (
    <AkademikManager
      menu="kelas"
      title="Data Kelas"
      subtitle="Kelola kelas dan wali kelas pondok pesantren."
      initialData={JSON.parse(JSON.stringify(rows))}
      santriOptions={[]}
    />
  );
}