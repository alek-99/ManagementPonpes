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
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new Error("Tanggal tidak valid.");
  }
  return value;
}

export interface PengeluaranPerKategori {
  kategori_id: number;
  nama_kategori: string;
  jumlah_transaksi: number;
  total_nominal: number;
}

export interface PengeluaranPerBulan {
  bulan: string;
  jumlah_transaksi: number;
  total_nominal: number;
}

export interface PengeluaranDaftarItem {
  id: number;
  tanggal: string;
  nama_kategori: string;
  uraian: string;
  nominal: number;
  nama_pencatat: string | null;
}

export async function getLaporanPengeluaran(filters?: {
  dari?: string;
  sampai?: string;
  kategoriId?: number;
}) {
  await requireRole(["admin", "pimpinan"]);

  const dari = validasiTanggal(filters?.dari);
  const sampai = validasiTanggal(filters?.sampai);

  if (dari && sampai && dari > sampai) {
    throw new Error("Tanggal awal tidak boleh melebihi tanggal akhir.");
  }

  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (dari) {
    conditions.push("p.tanggal >= ?");
    params.push(dari);
  }
  if (sampai) {
    conditions.push("p.tanggal <= ?");
    params.push(sampai);
  }
  if (
    filters?.kategoriId &&
    Number.isSafeInteger(filters.kategoriId) &&
    filters.kategoriId > 0
  ) {
    conditions.push("p.kategori_pengeluaran_id = ?");
    params.push(filters.kategoriId);
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const [ringkasanRows] = await pool.execute<RowDataPacket[]>(
    `
    SELECT
      COUNT(*) AS jumlah_transaksi,
      COALESCE(SUM(p.nominal), 0) AS total_pengeluaran,
      COALESCE(AVG(p.nominal), 0) AS rata_rata
    FROM pengeluaran p
    ${where}
    `,
    params
  );

  // Pemasukan pada rentang tanggal yang sama sebagai pembanding neraca sederhana
  const pemasukanConds = ["status = 'berhasil'"];
  const pemasukanParams: string[] = [];
  if (dari) {
    pemasukanConds.push("dibayar_pada >= ?");
    pemasukanParams.push(`${dari} 00:00:00`);
  }
  if (sampai) {
    pemasukanConds.push("dibayar_pada < DATE_ADD(?, INTERVAL 1 DAY)");
    pemasukanParams.push(sampai);
  }

  const [pemasukanRows] = await pool.execute<RowDataPacket[]>(
    `
    SELECT COALESCE(SUM(total_bayar), 0) AS total_pemasukan
    FROM transaksi_pembayaran
    WHERE ${pemasukanConds.join(" AND ")}
    `,
    pemasukanParams
  );

  const [perKategoriRows] = await pool.execute<RowDataPacket[]>(
    `
    SELECT
      kp.id AS kategori_id,
      kp.nama AS nama_kategori,
      COUNT(p.id) AS jumlah_transaksi,
      COALESCE(SUM(p.nominal), 0) AS total_nominal
    FROM pengeluaran p
    INNER JOIN kategori_pengeluaran kp ON kp.id = p.kategori_pengeluaran_id
    ${where}
    GROUP BY kp.id, kp.nama
    ORDER BY total_nominal DESC
    `,
    params
  );

  const [perBulanRows] = await pool.execute<RowDataPacket[]>(
    `
    SELECT
      DATE_FORMAT(p.tanggal, '%Y-%m') AS bulan,
      COUNT(p.id) AS jumlah_transaksi,
      COALESCE(SUM(p.nominal), 0) AS total_nominal
    FROM pengeluaran p
    ${where}
    GROUP BY DATE_FORMAT(p.tanggal, '%Y-%m')
    ORDER BY bulan ASC
    `,
    params
  );

  const [daftarRows] = await pool.execute<RowDataPacket[]>(
    `
    SELECT
      p.id,
      DATE_FORMAT(p.tanggal, '%Y-%m-%d') AS tanggal,
      kp.nama AS nama_kategori,
      p.uraian,
      p.nominal,
      u.nama_lengkap AS nama_pencatat
    FROM pengeluaran p
    INNER JOIN kategori_pengeluaran kp ON kp.id = p.kategori_pengeluaran_id
    LEFT JOIN pengguna u ON u.id = p.dicatat_oleh
    ${where}
    ORDER BY p.tanggal DESC, p.id DESC
    LIMIT 300
    `,
    params
  );

  const [kategoriList] = await pool.execute<RowDataPacket[]>(
    `SELECT id, nama FROM kategori_pengeluaran ORDER BY nama ASC`
  );

  const r = ringkasanRows[0] ?? {};
  const totalPengeluaran = Number(r.total_pengeluaran ?? 0);
  const totalPemasukan = Number(pemasukanRows[0]?.total_pemasukan ?? 0);

  return {
    ringkasan: {
      jumlahTransaksi: Number(r.jumlah_transaksi ?? 0),
      totalPengeluaran,
      rataRata: Number(r.rata_rata ?? 0),
      totalPemasukan,
      selisih: totalPemasukan - totalPengeluaran,
    },
    perKategori: JSON.parse(
      JSON.stringify(perKategoriRows)
    ) as PengeluaranPerKategori[],
    perBulan: JSON.parse(JSON.stringify(perBulanRows)) as PengeluaranPerBulan[],
    daftar: JSON.parse(JSON.stringify(daftarRows)) as PengeluaranDaftarItem[],
    kategoriList: JSON.parse(JSON.stringify(kategoriList)) as {
      id: number;
      nama: string;
    }[],
  };
}
