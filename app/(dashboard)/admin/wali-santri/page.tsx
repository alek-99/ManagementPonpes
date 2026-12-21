import { requireRole } from "@/lib/auth";
import pool from "@/lib/db";
import type { RowDataPacket } from "mysql2";
import AkademikManager from "@/components/admin/AkademikManager";

export default async function WaliSantriPage() {
  await requireRole(["admin"]);

  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT
      w.id,
      w.santri_id,
      w.nama,
      w.hubungan,
      w.no_whatsapp,
      w.pekerjaan,
      w.alamat,
      w.terima_notifikasi,
      s.nama_lengkap AS nama_santri,
      s.nis
    FROM wali_santri w
    INNER JOIN santri s ON s.id = w.santri_id
    ORDER BY s.nama_lengkap ASC`
  );

  const [santriOptions] = await pool.execute<RowDataPacket[]>(
    `SELECT id, nis, nama_lengkap
     FROM santri
     ORDER BY nama_lengkap ASC`
  );

  return (
    <AkademikManager
      menu="wali-santri"
      title="Wali Santri"
      subtitle="Kelola informasi wali dan kontak WhatsApp."
      initialData={JSON.parse(JSON.stringify(rows))}
      santriOptions={JSON.parse(JSON.stringify(santriOptions))}
    />
  );
}