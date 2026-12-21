"use server";

import "server-only";

import pool from "@/lib/db";
import { requireRole } from "@/lib/auth";
import type { RowDataPacket } from "mysql2/promise";

export interface WebhookLogItem {
  id: number;
  transaksi_id: number | null;
  kode_transaksi: string | null;
  referensi: string | null;
  muatan: unknown;
  tanda_tangan: string | null;
  valid: number;
  status_proses: "diterima" | "diproses" | "gagal" | "diabaikan";
  pesan_error: string | null;
  diterima_pada: string;
}

export async function getWebhookLogs(filters?: {
  pencarian?: string;
  status?: string;
  halaman?: number;
  batas?: number;
}) {
  await requireRole(["admin"]);

  const halaman = Math.max(1, Math.floor(filters?.halaman ?? 1));
  const batas = Math.min(100, Math.max(1, Math.floor(filters?.batas ?? 20)));
  const offset = (halaman - 1) * batas;

  const conditions: string[] = [];
  const params: (string | number)[] = [];

  const pencarian = filters?.pencarian?.trim();
  if (pencarian) {
    conditions.push(`(
      l.referensi LIKE ?
      OR tp.kode_transaksi LIKE ?
      OR l.pesan_error LIKE ?
    )`);
    const q = `%${pencarian}%`;
    params.push(q, q, q);
  }

  const allowedStatus = ["diterima", "diproses", "gagal", "diabaikan"];
  if (filters?.status && allowedStatus.includes(filters.status)) {
    conditions.push("l.status_proses = ?");
    params.push(filters.status);
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const [rows] = await pool.execute<RowDataPacket[]>(
    `
    SELECT
      l.id,
      l.transaksi_id,
      tp.kode_transaksi,
      l.referensi,
      l.muatan,
      l.tanda_tangan,
      l.valid,
      l.status_proses,
      l.pesan_error,
      l.diterima_pada
    FROM log_webhook_kaserapay l
    LEFT JOIN transaksi_pembayaran tp ON tp.id = l.transaksi_id
    ${where}
    ORDER BY l.diterima_pada DESC, l.id DESC
    LIMIT ${batas} OFFSET ${offset}
    `,
    params
  );

  const [countRows] = await pool.execute<RowDataPacket[]>(
    `
    SELECT COUNT(*) AS total
    FROM log_webhook_kaserapay l
    LEFT JOIN transaksi_pembayaran tp ON tp.id = l.transaksi_id
    ${where}
    `,
    params
  );

  const total = Number(countRows[0]?.total ?? 0);

  return {
    data: JSON.parse(JSON.stringify(rows)) as WebhookLogItem[],
    total,
    halaman,
    batas,
    totalHalaman: Math.max(1, Math.ceil(total / batas)),
  };
}
