"use server";

import "server-only";

import pool from "@/lib/db";
import { requireRole } from "@/lib/auth";
import type { RowDataPacket } from "mysql2/promise";

export interface TunggakanPerSantri {
  santri_id: number;
  nis: string;
  nama_lengkap: string;
  kelas: string | null;
  kamar: string | null;
  jumlah_tagihan_tertunggak: number;
  total_tunggakan: number;
  jatuh_tempo_tertua: string;
}

export interface TunggakanDetailItem {
  id: number;
  nomor_tagihan: string;
  santri_id: number;
  nis: string;
  nama_lengkap: string;
  kelas: string | null;
  nama_pembayaran: string;
  periode_bulan: number | null;
  periode_tahun: number;
  jatuh_tempo: string;
  total_tagihan: number;
  total_dibayar: number;
  sisa_tagihan: number;
  hari_terlambat: number;
}

export interface TunggakanPerKelas {
  kelas_id: number | null;
  nama_kelas: string;
  jumlah_santri: number;
  jumlah_tagihan: number;
  total_tunggakan: number;
}

export async function getLaporanTunggakan(filters?: {
  pencarian?: string;
  kelasId?: number;
  jenisId?: number;
}) {
  await requireRole(["admin", "pimpinan"]);

  const conditions: string[] = [
    "t.status IN ('belum_bayar', 'sebagian')",
    "t.jatuh_tempo < CURDATE()",
  ];
  const params: (string | number)[] = [];

  const pencarian = filters?.pencarian?.trim();
  if (pencarian) {
    conditions.push(
      `(s.nama_lengkap LIKE ? OR s.nis LIKE ? OR t.nomor_tagihan LIKE ?)`
    );
    const q = `%${pencarian}%`;
    params.push(q, q, q);
  }

  if (
    filters?.kelasId &&
    Number.isSafeInteger(filters.kelasId) &&
    filters.kelasId > 0
  ) {
    conditions.push("s.kelas_id = ?");
    params.push(filters.kelasId);
  }

  if (
    filters?.jenisId &&
    Number.isSafeInteger(filters.jenisId) &&
    filters.jenisId > 0
  ) {
    conditions.push("t.jenis_pembayaran_id = ?");
    params.push(filters.jenisId);
  }

  const where = `WHERE ${conditions.join(" AND ")}`;

  const [ringkasanRows] = await pool.execute<RowDataPacket[]>(
    `
    SELECT
      COUNT(t.id) AS jumlah_tagihan_tertunggak,
      COUNT(DISTINCT t.santri_id) AS jumlah_santri_menunggak,
      COALESCE(SUM(t.sisa_tagihan), 0) AS total_tunggakan,
      DATE_FORMAT(MIN(t.jatuh_tempo), '%Y-%m-%d') AS jatuh_tempo_tertua
    FROM tagihan t
    INNER JOIN santri s ON s.id = t.santri_id
    ${where}
    `,
    params
  );

  const [perSantriRows] = await pool.execute<RowDataPacket[]>(
    `
    SELECT
      s.id AS santri_id,
      s.nis,
      s.nama_lengkap,
      kl.nama AS kelas,
      km.nama_kamar AS kamar,
      COUNT(t.id) AS jumlah_tagihan_tertunggak,
      COALESCE(SUM(t.sisa_tagihan), 0) AS total_tunggakan,
      DATE_FORMAT(MIN(t.jatuh_tempo), '%Y-%m-%d') AS jatuh_tempo_tertua
    FROM tagihan t
    INNER JOIN santri s ON s.id = t.santri_id
    LEFT JOIN kelas kl ON kl.id = s.kelas_id
    LEFT JOIN kamar km ON km.id = s.kamar_id
    ${where}
    GROUP BY s.id, s.nis, s.nama_lengkap, kl.nama, km.nama_kamar
    ORDER BY total_tunggakan DESC, jatuh_tempo_tertua ASC
    `,
    params
  );

  const [detailRows] = await pool.execute<RowDataPacket[]>(
    `
    SELECT
      t.id,
      t.nomor_tagihan,
      t.santri_id,
      s.nis,
      s.nama_lengkap,
      kl.nama AS kelas,
      jp.nama AS nama_pembayaran,
      t.periode_bulan,
      t.periode_tahun,
      DATE_FORMAT(t.jatuh_tempo, '%Y-%m-%d') AS jatuh_tempo,
      t.total_tagihan,
      t.total_dibayar,
      t.sisa_tagihan,
      DATEDIFF(CURDATE(), t.jatuh_tempo) AS hari_terlambat
    FROM tagihan t
    INNER JOIN santri s ON s.id = t.santri_id
    LEFT JOIN kelas kl ON kl.id = s.kelas_id
    INNER JOIN jenis_pembayaran jp ON jp.id = t.jenis_pembayaran_id
    ${where}
    ORDER BY t.jatuh_tempo ASC, t.sisa_tagihan DESC
    LIMIT 300
    `,
    params
  );

  const [perKelasRows] = await pool.execute<RowDataPacket[]>(
    `
    SELECT
      kl.id AS kelas_id,
      COALESCE(kl.nama, 'Tanpa Kelas') AS nama_kelas,
      COUNT(DISTINCT s.id) AS jumlah_santri,
      COUNT(t.id) AS jumlah_tagihan,
      COALESCE(SUM(t.sisa_tagihan), 0) AS total_tunggakan
    FROM tagihan t
    INNER JOIN santri s ON s.id = t.santri_id
    LEFT JOIN kelas kl ON kl.id = s.kelas_id
    ${where}
    GROUP BY kl.id, kl.nama
    ORDER BY total_tunggakan DESC
    `,
    params
  );

  const [[kelasList], [jenisList]] = await Promise.all([
    pool.execute<RowDataPacket[]>(
      `SELECT id, nama FROM kelas WHERE aktif = 1 ORDER BY nama ASC`
    ),
    pool.execute<RowDataPacket[]>(
      `SELECT id, nama FROM jenis_pembayaran WHERE aktif = 1 ORDER BY nama ASC`
    ),
  ]);

  const r = ringkasanRows[0] ?? {};

  return {
    ringkasan: {
      jumlahTagihanTertunggak: Number(r.jumlah_tagihan_tertunggak ?? 0),
      jumlahSantriMenunggak: Number(r.jumlah_santri_menunggak ?? 0),
      totalTunggakan: Number(r.total_tunggakan ?? 0),
      jatuhTempoTertua: (r.jatuh_tempo_tertua as string | null) ?? null,
    },
    perSantri: JSON.parse(JSON.stringify(perSantriRows)) as TunggakanPerSantri[],
    detailTagihan: JSON.parse(
      JSON.stringify(detailRows)
    ) as TunggakanDetailItem[],
    perKelas: JSON.parse(JSON.stringify(perKelasRows)) as TunggakanPerKelas[],
    kelasList: JSON.parse(JSON.stringify(kelasList)) as {
      id: number;
      nama: string;
    }[],
    jenisList: JSON.parse(JSON.stringify(jenisList)) as {
      id: number;
      nama: string;
    }[],
  };
}
