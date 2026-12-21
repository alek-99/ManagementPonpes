
import pool from "@/lib/db";
import { requireRole } from "@/lib/auth";
import TarifPembayaranClient from "@/components/admin/TarifPembayaranClient";
import type { RowDataPacket } from "mysql2";

// export const dynamic = "force-dynamic";

export default async function TarifPembayaranPage() {
  await requireRole(["admin"]);

  const [tarif] = await pool.execute<RowDataPacket[]>(
    `SELECT
       t.id, t.jenis_pembayaran_id, t.tahun_ajaran_id,
       t.kelas_id, t.nominal,
       j.nama AS jenis_nama,
       j.kode AS jenis_kode,
       ta.nama AS tahun_nama,
       k.nama AS kelas_nama
     FROM tarif_pembayaran t
     INNER JOIN jenis_pembayaran j ON j.id = t.jenis_pembayaran_id
     INNER JOIN tahun_ajaran ta ON ta.id = t.tahun_ajaran_id
     LEFT JOIN kelas k ON k.id = t.kelas_id
     ORDER BY ta.id DESC, j.nama ASC, k.nama ASC`
  );

  const [jenis] = await pool.execute<RowDataPacket[]>(
    `SELECT id, kode, nama
     FROM jenis_pembayaran
     WHERE aktif = 1
     ORDER BY nama`
  );

  const [tahun] = await pool.execute<RowDataPacket[]>(
    `SELECT id, nama, aktif
     FROM tahun_ajaran
     ORDER BY tanggal_mulai DESC`
  );

  const [kelas] = await pool.execute<RowDataPacket[]>(
    `SELECT id, nama, jenjang
     FROM kelas
     WHERE aktif = 1
     ORDER BY nama`
  );

  return (
    <TarifPembayaranClient
      data={JSON.parse(JSON.stringify(tarif))}
      jenis={JSON.parse(JSON.stringify(jenis))}
      tahun={JSON.parse(JSON.stringify(tahun))}
      kelas={JSON.parse(JSON.stringify(kelas))}
    />
  );
}
