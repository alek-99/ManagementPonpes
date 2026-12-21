import "server-only";

import pool from "@/lib/db";
import type {
  PoolConnection,
  RowDataPacket,
  ResultSetHeader,
} from "mysql2/promise";
import { randomUUID } from "crypto";

export type MetodePembayaran = "kaserapay" | "tunai" | "transfer_manual";

export type StatusTransaksi =
  | "menunggu"
  | "berhasil"
  | "gagal"
  | "kedaluwarsa"
  | "dibatalkan";

export interface TagihanRow extends RowDataPacket {
  id: number;
  nomor_tagihan: string;
  santri_id: number;
  nama_santri: string;
  nis: string;
  jenis_pembayaran_id: number;
  nama_pembayaran: string;
  total_tagihan: string | number;
  total_dibayar: string | number;
  sisa_tagihan: string | number;
  status: string;
  jatuh_tempo: string;
}

export interface AlokasiPembayaran {
  tagihan_id: number;
  jumlah_dibayar: number;
}

export function nominalValid(value: unknown): number {
  const nominal = Number(value);

  if (
    !Number.isSafeInteger(nominal) ||
    nominal <= 0 ||
    nominal > 9_999_999_999
  ) {
    throw new Error("Nominal pembayaran tidak valid.");
  }

  return nominal;
}

export function buatKodeTransaksi(): string {
  return `TRX-${Date.now()}-${randomUUID()
    .replace(/-/g, "")
    .slice(0, 8)
    .toUpperCase()}`;
}

export function buatNomorKuitansi(): string {
  return `KWT-${Date.now()}-${randomUUID()
    .replace(/-/g, "")
    .slice(0, 8)
    .toUpperCase()}`;
}

export async function ambilTagihanTerkunci(
  conn: PoolConnection,
  tagihanIds: number[],
  santriId?: number,
): Promise<TagihanRow[]> {
  const ids = [...new Set(tagihanIds)];

  if (
    ids.length === 0 ||
    ids.length !== tagihanIds.length ||
    ids.some((id) => !Number.isSafeInteger(id) || id <= 0)
  ) {
    throw new Error("Daftar tagihan tidak valid.");
  }

  const placeholders = ids.map(() => "?").join(",");

  const params: (number | string)[] = [...ids];

  let filterSantri = "";

  if (santriId !== undefined) {
    filterSantri = "AND t.santri_id = ?";
    params.push(santriId);
  }

  const [rows] = await conn.execute<TagihanRow[]>(
    `
    SELECT
      t.id,
      t.nomor_tagihan,
      t.santri_id,
      s.nama_lengkap AS nama_santri,
      s.nis,
      t.jenis_pembayaran_id,
      jp.nama AS nama_pembayaran,
      t.total_tagihan,
      t.total_dibayar,
      t.sisa_tagihan,
      t.status,
      t.jatuh_tempo
    FROM tagihan t
    INNER JOIN santri s ON s.id = t.santri_id
    INNER JOIN jenis_pembayaran jp
      ON jp.id = t.jenis_pembayaran_id
    WHERE t.id IN (${placeholders})
      ${filterSantri}
    ORDER BY t.id ASC
    FOR UPDATE
    `,
    params,
  );

  if (rows.length !== ids.length) {
    throw new Error(
      "Sebagian tagihan tidak ditemukan atau bukan milik santri.",
    );
  }

  return rows;
}

/**
 * Menghitung pembayaran yang masih menunggu.
 * Nominal ini dianggap sebagai reservasi agar tagihan
 * tidak dibayarkan berulang melalui transaksi berbeda.
 */
export async function hitungReservasi(
  conn: PoolConnection,
  tagihanIds: number[],
): Promise<Map<number, number>> {
  const ids = [...new Set(tagihanIds)];

  if (!ids.length) return new Map();

  const placeholders = ids.map(() => "?").join(",");

  const [rows] = await conn.execute<RowDataPacket[]>(
    `
    SELECT
      dt.tagihan_id,
      SUM(dt.jumlah_dibayar) AS total_menunggu
    FROM detail_transaksi dt
    INNER JOIN transaksi_pembayaran tp
      ON tp.id = dt.transaksi_id
    WHERE dt.tagihan_id IN (${placeholders})
      AND tp.status = 'menunggu'
    GROUP BY dt.tagihan_id
    `,
    ids,
  );

  const result = new Map<number, number>();

  for (const row of rows) {
    result.set(Number(row.tagihan_id), Number(row.total_menunggu));
  }

  return result;
}

export async function validasiAlokasi(
  conn: PoolConnection,
  tagihan: TagihanRow[],
  alokasi: AlokasiPembayaran[],
): Promise<number> {
  if (!alokasi.length) {
    throw new Error("Pilih minimal satu tagihan.");
  }

  const ids = alokasi.map((item) => item.tagihan_id);

  if (new Set(ids).size !== ids.length) {
    throw new Error("Tagihan tidak boleh dipilih dua kali.");
  }

  if (ids.length !== tagihan.length) {
    throw new Error("Alokasi pembayaran tidak sesuai.");
  }

  const reservasi = await hitungReservasi(conn, ids);

  let total = 0;

  for (const item of alokasi) {
    const row = tagihan.find(
      (tagihanItem) => tagihanItem.id === item.tagihan_id,
    );

    if (!row) {
      throw new Error("Tagihan tidak ditemukan.");
    }

    if (row.status === "lunas" || row.status === "dibatalkan") {
      throw new Error(`Tagihan ${row.nomor_tagihan} tidak dapat dibayar.`);
    }

    const jumlah = nominalValid(item.jumlah_dibayar);

    const sisa = Number(row.sisa_tagihan);
    const sudahDipesan = reservasi.get(row.id) ?? 0;

    const tersedia = sisa - sudahDipesan;

    if (jumlah > tersedia) {
      throw new Error(
        `Pembayaran tagihan ${row.nomor_tagihan} melebihi sisa yang tersedia.`,
      );
    }

    total += jumlah;
  }

  if (!Number.isSafeInteger(total) || total <= 0) {
    throw new Error("Total pembayaran tidak valid.");
  }

  return total;
}

export async function buatTransaksi(
  conn: PoolConnection,
  data: {
    santriId: number;
    metode: MetodePembayaran;
    totalBayar: number;
    biayaAdmin?: number;
    status: StatusTransaksi;
    dicatatOleh?: number | null;
    catatan?: string | null;
    buktiTransfer?: string | null;
    kaserapayReferensi?: string | null;
    kaserapayChannel?: string | null;
    nomorVa?: string | null;
    urlPembayaran?: string | null;
    kedaluwarsaPada?: Date | null;
    alokasi: AlokasiPembayaran[];
  },
): Promise<{ id: number; kode: string }> {
  const kode = buatKodeTransaksi();

  const [result] = await conn.execute<ResultSetHeader>(
    `
    INSERT INTO transaksi_pembayaran (
      kode_transaksi,
      santri_id,
      metode,
      total_bayar,
      biaya_admin,
      status,
      kaserapay_referensi,
      kaserapay_channel,
      nomor_va,
      url_pembayaran,
      kedaluwarsa_pada,
      bukti_transfer,
      dicatat_oleh,
      catatan
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [
      kode,
      data.santriId,
      data.metode,
      data.totalBayar,
      data.biayaAdmin ?? 0,
      data.status,
      data.kaserapayReferensi ?? null,
      data.kaserapayChannel ?? null,
      data.nomorVa ?? null,
      data.urlPembayaran ?? null,
      data.kedaluwarsaPada ?? null,
      data.buktiTransfer ?? null,
      data.dicatatOleh ?? null,
      data.catatan ?? null,
    ],
  );

  for (const item of data.alokasi) {
    await conn.execute(
      `
      INSERT INTO detail_transaksi (
        transaksi_id,
        tagihan_id,
        jumlah_dibayar
      )
      VALUES (?, ?, ?)
      `,
      [result.insertId, item.tagihan_id, item.jumlah_dibayar],
    );
  }

  return {
    id: result.insertId,
    kode,
  };
}

/**
 * Hanya dipanggil ketika pembayaran sudah benar-benar berhasil.
 */
export async function terapkanPembayaran(
  conn: PoolConnection,
  transaksiId: number,
): Promise<void> {
  const [rows] = await conn.execute<RowDataPacket[]>(
    `
    SELECT
      tp.id,
      tp.status,
      dt.tagihan_id,
      dt.jumlah_dibayar
    FROM transaksi_pembayaran tp
    INNER JOIN detail_transaksi dt
      ON dt.transaksi_id = tp.id
    WHERE tp.id = ?
    FOR UPDATE
    `,
    [transaksiId],
  );

  if (!rows.length) {
    throw new Error("Detail transaksi tidak ditemukan.");
  }

  const status = rows[0].status;

  if (status === "berhasil") {
    return;
  }

  if (status !== "menunggu") {
    throw new Error("Transaksi tidak dalam status menunggu.");
  }

  const ids = rows.map((r) => Number(r.tagihan_id));

  const tagihan = await ambilTagihanTerkunci(conn, ids);

  const alokasi: AlokasiPembayaran[] = rows.map((r) => ({
    tagihan_id: Number(r.tagihan_id),
    jumlah_dibayar: Number(r.jumlah_dibayar),
  }));

  const total = alokasi.reduce((sum, item) => sum + item.jumlah_dibayar, 0);

  for (const item of alokasi) {
    const row = tagihan.find((t) => t.id === item.tagihan_id);

    if (!row || item.jumlah_dibayar > Number(row.sisa_tagihan)) {
      throw new Error(
        "Sisa tagihan berubah. Transaksi memerlukan rekonsiliasi manual.",
      );
    }
  }

  for (const item of alokasi) {
    await conn.execute(
      `
  UPDATE tagihan
  SET
    status = CASE
      WHEN total_dibayar + ? >= total_tagihan
        THEN 'lunas'
      ELSE 'sebagian'
    END,
    total_dibayar = total_dibayar + ?
  WHERE id = ?
    AND status IN ('belum_bayar', 'sebagian')
  `,
      [item.jumlah_dibayar, item.jumlah_dibayar, item.tagihan_id],
    );
  }

  await conn.execute(
    `
    UPDATE transaksi_pembayaran
    SET
      status = 'berhasil',
      dibayar_pada = COALESCE(dibayar_pada, NOW())
    WHERE id = ?
      AND status = 'menunggu'
    `,
    [transaksiId],
  );

  await terbitkanKuitansi(conn, transaksiId);
}

export async function terbitkanKuitansi(
  conn: PoolConnection,
  transaksiId: number,
): Promise<void> {
  const [rows] = await conn.execute<RowDataPacket[]>(
    `
    SELECT id, status
    FROM transaksi_pembayaran
    WHERE id = ?
    LIMIT 1
    FOR UPDATE
    `,
    [transaksiId],
  );

  if (!rows.length || rows[0].status !== "berhasil") {
    throw new Error(
      "Kuitansi hanya dapat diterbitkan untuk pembayaran berhasil.",
    );
  }

  const [existing] = await conn.execute<RowDataPacket[]>(
    `
    SELECT id
    FROM kuitansi
    WHERE transaksi_id = ?
    LIMIT 1
    `,
    [transaksiId],
  );

  if (existing.length) return;

  await conn.execute(
    `
    INSERT INTO kuitansi (
      transaksi_id,
      nomor_kuitansi
    )
    VALUES (?, ?)
    `,
    [transaksiId, buatNomorKuitansi()],
  );
}
