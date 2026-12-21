
"use server";

import "server-only";

import pool from "@/lib/db";
import { requireRole } from "@/lib/auth";
import type { RowDataPacket } from "mysql2/promise";

export async function getDaftarTagihan(filters?: {
  pencarian?: string;
  status?: string;
  tahun?: number;
  bulan?: number;
  halaman?: number;
  batas?: number;
}) {
  await requireRole(["admin", "pimpinan"]);

  const halaman = Math.max(1, Math.floor(filters?.halaman ?? 1));
  const batas = Math.min(100, Math.max(1, Math.floor(filters?.batas ?? 10)));
  const offset = (halaman - 1) * batas;

  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (filters?.pencarian?.trim()) {
    const q = `%${filters.pencarian.trim()}%`;

    conditions.push(`
      (
        s.nama_lengkap LIKE ?
        OR s.nis LIKE ?
        OR t.nomor_tagihan LIKE ?
        OR jp.nama LIKE ?
      )
    `);

    params.push(q, q, q, q);
  }

  const statuses = [
    "belum_bayar",
    "sebagian",
    "lunas",
    "dibatalkan",
  ];

  if (
    filters?.status &&
    statuses.includes(filters.status)
  ) {
    conditions.push("t.status = ?");
    params.push(filters.status);
  }

  if (
    filters?.tahun &&
    Number.isInteger(filters.tahun) &&
    filters.tahun >= 2000 &&
    filters.tahun <= 2155
  ) {
    conditions.push("t.periode_tahun = ?");
    params.push(filters.tahun);
  }

  if (
    filters?.bulan &&
    Number.isInteger(filters.bulan) &&
    filters.bulan >= 1 &&
    filters.bulan <= 12
  ) {
    conditions.push("t.periode_bulan = ?");
    params.push(filters.bulan);
  }

  const where = conditions.length
    ? `WHERE ${conditions.join(" AND ")}`
    : "";

  const [rows] = await pool.execute<RowDataPacket[]>(
    `
    SELECT
      t.id,
      t.nomor_tagihan,
      t.santri_id,
      s.nis,
      s.nama_lengkap AS nama_santri,
      jp.nama AS nama_pembayaran,
      jp.periode,
      ta.nama AS tahun_ajaran,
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
      t.dibuat_pada
    FROM tagihan t
    INNER JOIN santri s ON s.id = t.santri_id
    INNER JOIN jenis_pembayaran jp
      ON jp.id = t.jenis_pembayaran_id
    INNER JOIN tahun_ajaran ta
      ON ta.id = t.tahun_ajaran_id
    ${where}
    ORDER BY t.jatuh_tempo DESC, t.id DESC
    LIMIT ${batas} OFFSET ${offset}
    `,
    params
  );

  const [count] = await pool.execute<RowDataPacket[]>(
    `
    SELECT COUNT(*) AS total
    FROM tagihan t
    INNER JOIN santri s ON s.id = t.santri_id
    INNER JOIN jenis_pembayaran jp
      ON jp.id = t.jenis_pembayaran_id
    ${where}
    `,
    params
  );

  return {
    data: rows,
    total: Number(count[0]?.total ?? 0),
    halaman,
    batas,
    totalHalaman: Math.ceil(
      Number(count[0]?.total ?? 0) / batas
    ),
  };
}

export async function getTagihanSantri(filters?: {
  status?: string;
  tahun?: number;
  bulan?: number;
}) {
  const user = await requireRole(["santri"]);

  const conditions = ["s.pengguna_id = ?"];

const params: (number | string)[] = [user.id];

  if (
    filters?.status &&
    [
      "belum_bayar",
      "sebagian",
      "lunas",
      "dibatalkan",
    ].includes(filters.status)
  ) {
    conditions.push("t.status = ?");
    params.push(filters.status);
  }

  if (
    filters?.tahun &&
    Number.isInteger(filters.tahun) &&
    filters.tahun >= 2000 &&
    filters.tahun <= 2155
  ) {
    conditions.push("t.periode_tahun = ?");
    params.push(filters.tahun);
  }

  if (
    filters?.bulan &&
    Number.isInteger(filters.bulan) &&
    filters.bulan >= 1 &&
    filters.bulan <= 12
  ) {
    conditions.push("t.periode_bulan = ?");
    params.push(filters.bulan);
  }

  const [rows] = await pool.execute<RowDataPacket[]>(
    `
    SELECT
      t.id,
      t.nomor_tagihan,
      jp.nama AS nama_pembayaran,
      jp.periode,
      ta.nama AS tahun_ajaran,
      t.periode_bulan,
      t.periode_tahun,
      t.jatuh_tempo,
      t.nominal,
      t.diskon,
      t.total_tagihan,
      t.total_dibayar,
      t.sisa_tagihan,
      t.status,
      t.catatan
    FROM tagihan t
    INNER JOIN santri s ON s.id = t.santri_id
    INNER JOIN jenis_pembayaran jp
      ON jp.id = t.jenis_pembayaran_id
    INNER JOIN tahun_ajaran ta
      ON ta.id = t.tahun_ajaran_id
    WHERE ${conditions.join(" AND ")}
    ORDER BY t.jatuh_tempo DESC, t.id DESC
    `,
    params
  );

  return rows;
}

export async function getRiwayatPembayaran(filters?: {
  pencarian?: string;
  dari?: string;
  sampai?: string;
  halaman?: number;
  batas?: number;
}) {
  await requireRole(["admin", "pimpinan"]);

  const halaman = Math.max(1, Math.floor(filters?.halaman ?? 1));
  const batas = Math.min(100, Math.max(1, Math.floor(filters?.batas ?? 10)));
  const offset = (halaman - 1) * batas;

  const conditions = ["tp.status = 'berhasil'"];
  const params: (string | number)[] = [];

  if (filters?.pencarian?.trim()) {
    const q = `%${filters.pencarian.trim()}%`;

    conditions.push(`
      (
        tp.kode_transaksi LIKE ?
        OR s.nama_lengkap LIKE ?
        OR s.nis LIKE ?
      )
    `);

    params.push(q, q, q);
  }

  if (
    filters?.dari &&
    /^\d{4}-\d{2}-\d{2}$/.test(filters.dari)
  ) {
    conditions.push("tp.dibayar_pada >= ?");
    params.push(`${filters.dari} 00:00:00`);
  }

  if (
    filters?.sampai &&
    /^\d{4}-\d{2}-\d{2}$/.test(filters.sampai)
  ) {
    conditions.push("tp.dibayar_pada < DATE_ADD(?, INTERVAL 1 DAY)");
    params.push(filters.sampai);
  }

  const where = `WHERE ${conditions.join(" AND ")}`;

  const [rows] = await pool.execute<RowDataPacket[]>(
    `
    SELECT
      tp.id,
      tp.kode_transaksi,
      tp.metode,
      tp.total_bayar,
      tp.biaya_admin,
      tp.dibayar_pada,
      s.nama_lengkap AS nama_santri,
      s.nis,
      k.nomor_kuitansi
    FROM transaksi_pembayaran tp
    INNER JOIN santri s ON s.id = tp.santri_id
    LEFT JOIN kuitansi k ON k.transaksi_id = tp.id
    ${where}
    ORDER BY tp.dibayar_pada DESC
    LIMIT ${batas} OFFSET ${offset}
    `,
    params
  );

  const [count] = await pool.execute<RowDataPacket[]>(
    `
    SELECT COUNT(*) AS total
    FROM transaksi_pembayaran tp
    INNER JOIN santri s ON s.id = tp.santri_id
    ${where}
    `,
    params
  );

  return {
    data: rows,
    total: Number(count[0]?.total ?? 0),
    halaman,
    batas,
    totalHalaman: Math.ceil(
      Number(count[0]?.total ?? 0) / batas
    ),
  };
}

export async function getRiwayatPembayaranSantri() {
  const user = await requireRole(["santri"]);

  const [rows] = await pool.execute<RowDataPacket[]>(
    `
    SELECT
      tp.id,
      tp.kode_transaksi,
      tp.metode,
      tp.total_bayar,
      tp.biaya_admin,
      tp.status,
      tp.dibayar_pada,
      tp.dibuat_pada,
      k.nomor_kuitansi,
      k.diterbitkan_pada
    FROM transaksi_pembayaran tp
    INNER JOIN santri s ON s.id = tp.santri_id
    LEFT JOIN kuitansi k ON k.transaksi_id = tp.id
    WHERE s.pengguna_id = ?
    ORDER BY tp.dibuat_pada DESC
    `,
    [user.id]
  );

  return rows;
}
