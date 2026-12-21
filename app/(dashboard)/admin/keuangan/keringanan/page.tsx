
import pool from "@/lib/db";
import { requireRole } from "@/lib/auth";
import KeringananClient from "@/components/admin/KeringananCLient";
import type { RowDataPacket } from "mysql2";

// export const dynamic = "force-dynamic";

export default async function KeringananPage() {
  await requireRole(["admin"]);

  const [data] = await pool.execute<RowDataPacket[]>(
    `SELECT
       ks.id, ks.santri_id, ks.jenis_pembayaran_id,
       ks.nama_keringanan, ks.tipe, ks.nilai,
       ks.berlaku_dari, ks.berlaku_sampai,
       ks.alasan, ks.aktif,
       s.nis, s.nama_lengkap AS santri_nama,
       k.nama AS kelas_nama,
       jp.nama AS jenis_nama
     FROM keringanan_santri ks
     INNER JOIN santri s ON s.id = ks.santri_id
     LEFT JOIN kelas k ON k.id = s.kelas_id
     LEFT JOIN jenis_pembayaran jp ON jp.id = ks.jenis_pembayaran_id
     ORDER BY ks.dibuat_pada DESC`
  );

  const [santri] = await pool.execute<RowDataPacket[]>(
    `SELECT id, nis, nama_lengkap
     FROM santri
     WHERE status = 'aktif'
     ORDER BY nama_lengkap`
  );

  const [jenis] = await pool.execute<RowDataPacket[]>(
    `SELECT id, nama FROM jenis_pembayaran
     WHERE aktif = 1 ORDER BY nama`
  );

  return (
    <KeringananClient
      data={JSON.parse(JSON.stringify(data))}
      santri={JSON.parse(JSON.stringify(santri))}
      jenis={JSON.parse(JSON.stringify(jenis))}
    />
  );
}
