
"use server";

import "server-only";

import pool from "@/lib/db";
import { requireRole } from "@/lib/auth";
import type { RowDataPacket } from "mysql2/promise";

function validasiTanggal(value?: string) {
  if (!value) return undefined;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error("Format tanggal harus YYYY-MM-DD.");
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw new Error("Tanggal tidak valid.");
  }

  return value;
}

export async function getLaporanKeuangan(filters?: {
  dari?: string;
  sampai?: string;
  metode?: string;
}) {
  await requireRole(["admin", "pimpinan"]);

  const dari = validasiTanggal(filters?.dari);
  const sampai = validasiTanggal(filters?.sampai);

  if (dari && sampai && dari > sampai) {
    throw new Error("Tanggal awal tidak boleh melebihi tanggal akhir.");
  }

  const conditions = ["status = 'berhasil'"];
  const params: (string | number)[] = [];

  if (dari) {
    conditions.push("dibayar_pada >= ?");
    params.push(`${dari} 00:00:00`);
  }

  if (sampai) {
    conditions.push(
      "dibayar_pada < DATE_ADD(?, INTERVAL 1 DAY)"
    );
    params.push(sampai);
  }

  const metodeValid = [
    "kaserapay",
    "tunai",
    "transfer_manual",
  ];

  if (
    filters?.metode &&
    metodeValid.includes(filters.metode)
  ) {
    conditions.push("metode = ?");
    params.push(filters.metode);
  }

  const where = `WHERE ${conditions.join(" AND ")}`;

  const [ringkasan] = await pool.execute<RowDataPacket[]>(
    `
    SELECT
      COUNT(*) AS jumlah_transaksi,
      COUNT(DISTINCT santri_id) AS jumlah_santri,
      COALESCE(SUM(total_bayar), 0) AS total_penerimaan,
      COALESCE(SUM(biaya_admin), 0) AS total_biaya_admin,
      COALESCE(
        SUM(total_bayar + biaya_admin),
        0
      ) AS total_beban_penerimaan
    FROM transaksi_pembayaran
    ${where}
    `,
    params
  );

  const [perMetode] = await pool.execute<RowDataPacket[]>(
    `
    SELECT
      metode,
      COUNT(*) AS jumlah_transaksi,
      COALESCE(SUM(total_bayar), 0) AS total_bayar,
      COALESCE(SUM(biaya_admin), 0) AS biaya_admin
    FROM transaksi_pembayaran
    ${where}
    GROUP BY metode
    ORDER BY total_bayar DESC
    `,
    params
  );

  const [perBulan] = await pool.execute<RowDataPacket[]>(
    `
    SELECT
      DATE_FORMAT(dibayar_pada, '%Y-%m') AS bulan,
      COUNT(*) AS jumlah_transaksi,
      COALESCE(SUM(total_bayar), 0) AS total_bayar,
      COALESCE(SUM(biaya_admin), 0) AS biaya_admin
    FROM transaksi_pembayaran
    ${where}
    GROUP BY DATE_FORMAT(dibayar_pada, '%Y-%m')
    ORDER BY bulan ASC
    `,
    params
  );

  const [perJenis] = await pool.execute<RowDataPacket[]>(
    `
    SELECT
      jp.id AS jenis_pembayaran_id,
      jp.nama AS nama_pembayaran,
      COUNT(DISTINCT tp.id) AS jumlah_transaksi,
      COALESCE(SUM(dt.jumlah_dibayar), 0) AS total_bayar
    FROM transaksi_pembayaran tp
    INNER JOIN detail_transaksi dt
      ON dt.transaksi_id = tp.id
    INNER JOIN tagihan t
      ON t.id = dt.tagihan_id
    INNER JOIN jenis_pembayaran jp
      ON jp.id = t.jenis_pembayaran_id
    ${where.replaceAll("dibayar_pada", "tp.dibayar_pada")
      .replaceAll("status =", "tp.status =")
      .replaceAll("metode =", "tp.metode =")}
    GROUP BY jp.id, jp.nama
    ORDER BY total_bayar DESC
    `,
    params
  );

  return {
    ringkasan: ringkasan[0],
    perMetode,
    perBulan,
    perJenis,
    filter: {
      dari: dari ?? null,
      sampai: sampai ?? null,
      metode: filters?.metode ?? null,
    },
  };
}
