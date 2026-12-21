import { requireRole } from "@/lib/auth";
import pool from "@/lib/db";
import type { RowDataPacket } from "mysql2";
import AkademikManager from "@/components/admin/AkademikManager";

export default async function SantriPage() {
  await requireRole(["admin"]);

  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT
      s.id,
      s.pengguna_id,
      s.nis,
      s.nama_lengkap,
      s.jenis_kelamin,
      s.tempat_lahir,
      s.tanggal_lahir,
      s.alamat,
      s.no_hp,
      s.foto,
      s.kelas_id,
      s.kamar_id,
      s.tahun_masuk,
      s.status,
      k.nama AS nama_kelas,
      km.nama_kamar
    FROM santri s
    LEFT JOIN kelas k ON k.id = s.kelas_id
    LEFT JOIN kamar km ON km.id = s.kamar_id
    ORDER BY s.nama_lengkap ASC`
  );

  return (
    <AkademikManager
      menu="santri"
      title="Data Santri"
      subtitle="Kelola informasi dan data seluruh santri."
      initialData={JSON.parse(JSON.stringify(rows))}
      santriOptions={[]}
    />
  );
}