
import pool from "@/lib/db";
import { requireRole } from "@/lib/auth";
import TagihanClient from "@/components/admin/TagihanClient";
import type { RowDataPacket } from "mysql2";

// export const dynamic = "force-dynamic";

export default async function TagihanPage() {
  await requireRole(["admin"]);

  const [tagihan] = await pool.execute<RowDataPacket[]>(
    `SELECT
       t.id,
       t.nomor_tagihan,
       t.santri_id,
       t.jenis_pembayaran_id,
       t.tahun_ajaran_id,
       t.periode_bulan,
       t.periode_tahun,
       t.jatuh_tempo,
       t.nominal,
       t.diskon,
       t.total_tagihan,
       t.total_dibayar,
       t.sisa_tagihan,
       t.status,
       t.catatan,
       s.nis,
       s.nama_lengkap AS santri_nama,
       k.nama AS kelas_nama,
       jp.nama AS jenis_nama,
       jp.periode AS jenis_periode,
       ta.nama AS tahun_nama
     FROM tagihan t
     INNER JOIN santri s ON s.id = t.santri_id
     LEFT JOIN kelas k ON k.id = s.kelas_id
     INNER JOIN jenis_pembayaran jp ON jp.id = t.jenis_pembayaran_id
     INNER JOIN tahun_ajaran ta ON ta.id = t.tahun_ajaran_id
     ORDER BY t.dibuat_pada DESC`
  );

  const [santri] = await pool.execute<RowDataPacket[]>(
    `SELECT id, nis, nama_lengkap, kelas_id
     FROM santri
     WHERE status = 'aktif'
     ORDER BY nama_lengkap`
  );

  const [jenis] = await pool.execute<RowDataPacket[]>(
    `SELECT id, kode, nama, periode, nominal_default
     FROM jenis_pembayaran
     WHERE aktif = 1
     ORDER BY nama`
  );

  const [tahun] = await pool.execute<RowDataPacket[]>(
    `SELECT id, nama, aktif
     FROM tahun_ajaran
     ORDER BY tanggal_mulai DESC`
  );

  return (
    <TagihanClient
      data={JSON.parse(JSON.stringify(tagihan))}
      santri={JSON.parse(JSON.stringify(santri))}
      jenis={JSON.parse(JSON.stringify(jenis))}
      tahun={JSON.parse(JSON.stringify(tahun))}
    />
  );
}
