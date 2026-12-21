"use server";

import "server-only";

import pool from "@/lib/db";
import { requireRole } from "@/lib/auth";
import type { RowDataPacket } from "mysql2/promise";

export async function getTagihanUntukTransaksiManual(
  santriId: number
) {
  await requireRole(["admin"]);

  if (!Number.isSafeInteger(santriId) || santriId <= 0) {
    throw new Error("ID santri tidak valid.");
  }

  const [rows] = await pool.execute<RowDataPacket[]>(
    `
    SELECT
      t.id,
      t.nomor_tagihan,
      jp.nama AS nama_pembayaran,
      jp.periode,
      t.periode_bulan,
      t.periode_tahun,
      t.jatuh_tempo,
      t.total_tagihan,
      t.total_dibayar,
      t.sisa_tagihan,
      t.status

    FROM tagihan t

    INNER JOIN jenis_pembayaran jp
      ON jp.id = t.jenis_pembayaran_id

    INNER JOIN santri s
      ON s.id = t.santri_id

    WHERE t.santri_id = ?
      AND s.status = 'aktif'
      AND t.status IN ('belum_bayar', 'sebagian')
      AND t.sisa_tagihan > 0

    ORDER BY
      t.jatuh_tempo ASC,
      t.id ASC
    `,
    [santriId]
  );

  return rows.map((item) => ({
    id: Number(item.id),
    nomor_tagihan: String(item.nomor_tagihan),
    nama_pembayaran: String(item.nama_pembayaran),
    periode: String(item.periode),
    periode_bulan:
      item.periode_bulan === null
        ? null
        : Number(item.periode_bulan),
    periode_tahun:
      item.periode_tahun === null
        ? null
        : Number(item.periode_tahun),
    jatuh_tempo: item.jatuh_tempo
      ? String(item.jatuh_tempo).slice(0, 10)
      : null,
    total_tagihan: Number(item.total_tagihan),
    total_dibayar: Number(item.total_dibayar),
    sisa_tagihan: Number(item.sisa_tagihan),
    status: String(item.status),
  }));
}