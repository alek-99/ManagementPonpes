
"use server";

import "server-only";

import pool from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";

export async function getTransaksi(filters?: {
  pencarian?: string;
  status?: string;
  metode?: string;
  halaman?: number;
  batas?: number;
}) {
  await requireRole(["admin", "pimpinan"]);

  const halaman = Math.max(
    1,
    Math.floor(filters?.halaman ?? 1)
  );

  const batas = Math.min(
    100,
    Math.max(1, Math.floor(filters?.batas ?? 10))
  );

  const offset = (halaman - 1) * batas;

  const conditions: string[] = [];
  const params: (string | number)[] = [];

  const pencarian = filters?.pencarian?.trim();

  if (pencarian) {
    conditions.push(`
      (
        tp.kode_transaksi LIKE ?
        OR s.nama_lengkap LIKE ?
        OR s.nis LIKE ?
        OR tp.kaserapay_referensi LIKE ?
      )
    `);

    const search = `%${pencarian}%`;

    params.push(search, search, search, search);
  }

  const allowedStatus = [
    "menunggu",
    "berhasil",
    "gagal",
    "kedaluwarsa",
    "dibatalkan",
  ];

  if (
    filters?.status &&
    allowedStatus.includes(filters.status)
  ) {
    conditions.push("tp.status = ?");
    params.push(filters.status);
  }

  const allowedMetode = [
    "kaserapay",
    "tunai",
    "transfer_manual",
  ];

  if (
    filters?.metode &&
    allowedMetode.includes(filters.metode)
  ) {
    conditions.push("tp.metode = ?");
    params.push(filters.metode);
  }

  const where = conditions.length
    ? `WHERE ${conditions.join(" AND ")}`
    : "";

  const [rows] = await pool.execute<RowDataPacket[]>(
    `
    SELECT
      tp.id,
      tp.kode_transaksi,
      tp.santri_id,
      s.nis,
      s.nama_lengkap AS nama_santri,

      tp.metode,
      tp.total_bayar,
      tp.biaya_admin,
      tp.status,

      tp.kaserapay_referensi,
      tp.kaserapay_channel,
      tp.nomor_va,
      tp.url_pembayaran,
      tp.kedaluwarsa_pada,

      tp.bukti_transfer,
      tp.catatan,

      tp.dibayar_pada,
      tp.dibuat_pada,

      p.nama_lengkap AS nama_pencatat,

      COUNT(DISTINCT dt.id) AS jumlah_tagihan

    FROM transaksi_pembayaran tp

    INNER JOIN santri s
      ON s.id = tp.santri_id

    LEFT JOIN pengguna p
      ON p.id = tp.dicatat_oleh

    LEFT JOIN detail_transaksi dt
      ON dt.transaksi_id = tp.id

    ${where}

    GROUP BY tp.id

    ORDER BY tp.dibuat_pada DESC

    LIMIT ${batas} OFFSET ${offset}
    `,
    params
  );

  const [countRows] = await pool.execute<RowDataPacket[]>(
    `
    SELECT COUNT(*) AS total

    FROM transaksi_pembayaran tp

    INNER JOIN santri s
      ON s.id = tp.santri_id

    ${where}
    `,
    params
  );

  const total = Number(countRows[0]?.total ?? 0);

  return {
    data: rows,
    total,
    halaman,
    batas,
    totalHalaman: Math.ceil(total / batas),
  };
}

export async function getDetailTransaksi(
  transaksiId: number
) {
  await requireRole(["admin", "pimpinan"]);

  if (
    !Number.isSafeInteger(transaksiId) ||
    transaksiId <= 0
  ) {
    throw new Error("ID transaksi tidak valid.");
  }

  const [rows] = await pool.execute<RowDataPacket[]>(
    `
    SELECT
      tp.*,

      s.nama_lengkap AS nama_santri,
      s.nis,
      s.no_hp,

      p.nama_lengkap AS nama_pencatat

    FROM transaksi_pembayaran tp

    INNER JOIN santri s
      ON s.id = tp.santri_id

    LEFT JOIN pengguna p
      ON p.id = tp.dicatat_oleh

    WHERE tp.id = ?

    LIMIT 1
    `,
    [transaksiId]
  );

  if (!rows.length) {
    return null;
  }

  const [details] = await pool.execute<RowDataPacket[]>(
    `
    SELECT
      dt.id,
      dt.tagihan_id,
      dt.jumlah_dibayar,

      t.nomor_tagihan,
      t.periode_bulan,
      t.periode_tahun,

      jp.nama AS nama_pembayaran

    FROM detail_transaksi dt

    INNER JOIN tagihan t
      ON t.id = dt.tagihan_id

    INNER JOIN jenis_pembayaran jp
      ON jp.id = t.jenis_pembayaran_id

    WHERE dt.transaksi_id = ?

    ORDER BY dt.id ASC
    `,
    [transaksiId]
  );

  const [kuitansiRows] = await pool.execute<RowDataPacket[]>(
    `
    SELECT id, nomor_kuitansi, diterbitkan_pada
    FROM kuitansi
    WHERE transaksi_id = ?
    LIMIT 1
    `,
    [transaksiId]
  );

  const [webhookRows] = await pool.execute<RowDataPacket[]>(
    `
    SELECT id, referensi, valid, status_proses, pesan_error, diterima_pada
    FROM log_webhook_kaserapay
    WHERE transaksi_id = ?
    ORDER BY diterima_pada DESC
    `,
    [transaksiId]
  );

  return JSON.parse(
    JSON.stringify({
      ...rows[0],
      detail: details,
      kuitansi: kuitansiRows[0] ?? null,
      webhookLogs: webhookRows,
    })
  );
}

export async function batalkanTransaksi(
  transaksiId: number,
  catatan?: string
): Promise<{ success: boolean; message: string }> {
  const user = await requireRole(["admin"]);

  if (!Number.isSafeInteger(transaksiId) || transaksiId <= 0) {
    return { success: false, message: "ID transaksi tidak valid." };
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [rows] = await conn.execute<RowDataPacket[]>(
      `SELECT id, status, catatan FROM transaksi_pembayaran WHERE id = ? FOR UPDATE`,
      [transaksiId]
    );

    if (!rows.length) {
      await conn.rollback();
      return { success: false, message: "Transaksi tidak ditemukan." };
    }

    if (rows[0].status !== "menunggu") {
      await conn.rollback();
      return {
        success: false,
        message: "Hanya transaksi berstatus menunggu yang dapat dibatalkan.",
      };
    }

    const catatanBaru = catatan?.trim()
      ? `${rows[0].catatan ? rows[0].catatan + " | " : ""}Dibatalkan admin: ${catatan.trim()}`
      : rows[0].catatan;

    const [res] = await conn.execute<ResultSetHeader>(
      `
      UPDATE transaksi_pembayaran
      SET status = 'dibatalkan', catatan = ?
      WHERE id = ? AND status = 'menunggu'
      `,
      [catatanBaru ?? null, transaksiId]
    );

    if (res.affectedRows === 0) {
      await conn.rollback();
      return { success: false, message: "Gagal membatalkan transaksi." };
    }

    await conn.execute(
      `
      INSERT INTO log_aktivitas (pengguna_id, aksi, tabel, data_id, data_lama, data_baru)
      VALUES (?, 'batalkan', 'transaksi_pembayaran', ?, ?, ?)
      `,
      [
        user.id,
        transaksiId,
        JSON.stringify({ status: "menunggu" }),
        JSON.stringify({ status: "dibatalkan", catatan: catatan?.trim() || null }),
      ]
    );

    await conn.commit();

    revalidatePath("/admin/transaksi");
    revalidatePath(`/admin/transaksi/${transaksiId}`);
    revalidatePath("/admin/verifikasi");

    return { success: true, message: "Transaksi berhasil dibatalkan." };
  } catch (error) {
    await conn.rollback();
    return {
      success: false,
      message:
        error instanceof Error ? error.message : "Gagal membatalkan transaksi.",
    };
  } finally {
    conn.release();
  }
}
