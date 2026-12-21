"use server";

import "server-only";

import pool from "@/lib/db";
import { requireRole } from "@/lib/auth";
import type { RowDataPacket } from "mysql2/promise";

export interface KuitansiListItem {
  id: number;
  transaksi_id: number;
  nomor_kuitansi: string;
  berkas_pdf: string | null;
  diterbitkan_pada: string;
  kode_transaksi: string;
  metode: "kaserapay" | "tunai" | "transfer_manual";
  total_bayar: number;
  dibayar_pada: string | null;
  santri_id: number;
  nis: string;
  nama_santri: string;
  nama_kelas: string | null;
  nama_pencatat: string | null;
}

export interface KuitansiDetail extends KuitansiListItem {
  kaserapay_channel: string | null;
  kaserapay_referensi: string | null;
  catatan: string | null;
  nama_pondok: string;
  items: {
    id: number;
    tagihan_id: number;
    nomor_tagihan: string;
    nama_pembayaran: string;
    periode_bulan: number | null;
    periode_tahun: number;
    jumlah_dibayar: number;
  }[];
}

export async function getKuitansiList(filters?: {
  pencarian?: string;
  metode?: string;
  dari?: string;
  sampai?: string;
  halaman?: number;
  batas?: number;
}) {
  await requireRole(["admin", "pimpinan"]);

  const halaman = Math.max(1, Math.floor(filters?.halaman ?? 1));
  const batas = Math.min(100, Math.max(1, Math.floor(filters?.batas ?? 15)));
  const offset = (halaman - 1) * batas;

  const conditions: string[] = [];
  const params: (string | number)[] = [];

  const pencarian = filters?.pencarian?.trim();
  if (pencarian) {
    conditions.push(`(
      k.nomor_kuitansi LIKE ?
      OR tp.kode_transaksi LIKE ?
      OR s.nama_lengkap LIKE ?
      OR s.nis LIKE ?
    )`);
    const q = `%${pencarian}%`;
    params.push(q, q, q, q);
  }

  const allowedMetode = ["kaserapay", "tunai", "transfer_manual"];
  if (filters?.metode && allowedMetode.includes(filters.metode)) {
    conditions.push("tp.metode = ?");
    params.push(filters.metode);
  }

  if (filters?.dari && /^\d{4}-\d{2}-\d{2}$/.test(filters.dari)) {
    conditions.push("k.diterbitkan_pada >= ?");
    params.push(`${filters.dari} 00:00:00`);
  }

  if (filters?.sampai && /^\d{4}-\d{2}-\d{2}$/.test(filters.sampai)) {
    conditions.push("k.diterbitkan_pada < DATE_ADD(?, INTERVAL 1 DAY)");
    params.push(filters.sampai);
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const [rows] = await pool.execute<RowDataPacket[]>(
    `
    SELECT
      k.id,
      k.transaksi_id,
      k.nomor_kuitansi,
      k.berkas_pdf,
      k.diterbitkan_pada,
      tp.kode_transaksi,
      tp.metode,
      tp.total_bayar,
      tp.dibayar_pada,
      tp.santri_id,
      s.nis,
      s.nama_lengkap AS nama_santri,
      kl.nama AS nama_kelas,
      p.nama_lengkap AS nama_pencatat
    FROM kuitansi k
    INNER JOIN transaksi_pembayaran tp ON tp.id = k.transaksi_id
    INNER JOIN santri s ON s.id = tp.santri_id
    LEFT JOIN kelas kl ON kl.id = s.kelas_id
    LEFT JOIN pengguna p ON p.id = tp.dicatat_oleh
    ${where}
    ORDER BY k.diterbitkan_pada DESC, k.id DESC
    LIMIT ${batas} OFFSET ${offset}
    `,
    params
  );

  const [countRows] = await pool.execute<RowDataPacket[]>(
    `
    SELECT COUNT(*) AS total
    FROM kuitansi k
    INNER JOIN transaksi_pembayaran tp ON tp.id = k.transaksi_id
    INNER JOIN santri s ON s.id = tp.santri_id
    ${where}
    `,
    params
  );

  const total = Number(countRows[0]?.total ?? 0);

  return {
    data: JSON.parse(JSON.stringify(rows)) as KuitansiListItem[],
    total,
    halaman,
    batas,
    totalHalaman: Math.max(1, Math.ceil(total / batas)),
  };
}

export async function getKuitansiDetail(
  kuitansiId: number
): Promise<KuitansiDetail | null> {
  await requireRole(["admin", "pimpinan"]);

  if (!Number.isSafeInteger(kuitansiId) || kuitansiId <= 0) {
    throw new Error("ID kuitansi tidak valid.");
  }

  const [rows] = await pool.execute<RowDataPacket[]>(
    `
    SELECT
      k.id,
      k.transaksi_id,
      k.nomor_kuitansi,
      k.berkas_pdf,
      k.diterbitkan_pada,
      tp.kode_transaksi,
      tp.metode,
      tp.total_bayar,
      tp.dibayar_pada,
      tp.kaserapay_channel,
      tp.kaserapay_referensi,
      tp.catatan,
      tp.santri_id,
      s.nis,
      s.nama_lengkap AS nama_santri,
      kl.nama AS nama_kelas,
      p.nama_lengkap AS nama_pencatat
    FROM kuitansi k
    INNER JOIN transaksi_pembayaran tp ON tp.id = k.transaksi_id
    INNER JOIN santri s ON s.id = tp.santri_id
    LEFT JOIN kelas kl ON kl.id = s.kelas_id
    LEFT JOIN pengguna p ON p.id = tp.dicatat_oleh
    WHERE k.id = ?
    LIMIT 1
    `,
    [kuitansiId]
  );

  if (!rows.length) {
    return null;
  }

  const [items] = await pool.execute<RowDataPacket[]>(
    `
    SELECT
      dt.id,
      dt.tagihan_id,
      t.nomor_tagihan,
      jp.nama AS nama_pembayaran,
      t.periode_bulan,
      t.periode_tahun,
      dt.jumlah_dibayar
    FROM detail_transaksi dt
    INNER JOIN tagihan t ON t.id = dt.tagihan_id
    INNER JOIN jenis_pembayaran jp ON jp.id = t.jenis_pembayaran_id
    WHERE dt.transaksi_id = ?
    ORDER BY dt.id ASC
    `,
    [rows[0].transaksi_id]
  );

  const [pengaturanRows] = await pool.execute<RowDataPacket[]>(
    `SELECT nilai FROM pengaturan WHERE kunci = 'nama_pondok' LIMIT 1`
  );

  const namaPondok =
    String(pengaturanRows[0]?.nilai ?? "").trim() || "Pondok Pesantren";

  return JSON.parse(
    JSON.stringify({
      ...rows[0],
      nama_pondok: namaPondok,
      items,
    })
  ) as KuitansiDetail;
}
