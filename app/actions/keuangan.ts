
"use server";

import "server-only";

import pool from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { randomUUID } from "crypto";
import type { ResultSetHeader, RowDataPacket } from "mysql2";

// ======================================================
// TYPES
// ======================================================

export type ActionResult = {
  success: boolean;
  message: string;
  id?: number;
};

type Periode = "bulanan" | "tahunan" | "sekali";
type TipeKeringanan = "persen" | "nominal";

const PATH = "/admin/keuangan";

const fail = (message: string): ActionResult => ({
  success: false,
  message,
});

const success = (message: string, id?: number): ActionResult => ({
  success: true,
  message,
  ...(id ? { id } : {}),
});

// ======================================================
// VALIDATION HELPERS
// ======================================================

function value(form: FormData, key: string): string {
  return String(form.get(key) ?? "").trim();
}

function required(form: FormData, key: string): string {
  const result = value(form, key);
  if (!result) throw new Error(`${key} wajib diisi.`);
  return result;
}

function optional(form: FormData, key: string): string | null {
  return value(form, key) || null;
}

function validId(input: string, field = "ID"): number {
  const id = Number(input);

  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new Error(`${field} tidak valid.`);
  }

  return id;
}

function validMoney(input: string, field = "Nominal"): number {
  const amount = Number(input);

  if (!Number.isFinite(amount) || amount < 0 || amount > 9999999999.99) {
    throw new Error(`${field} tidak valid.`);
  }

  return Math.round(amount * 100) / 100;
}

function validDate(input: string, field = "Tanggal"): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input)) {
    throw new Error(`${field} tidak valid.`);
  }

  const date = new Date(`${input}T00:00:00Z`);

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== input
  ) {
    throw new Error(`${field} tidak valid.`);
  }

  return input;
}

function enumValue<T extends string>(
  input: string,
  allowed: readonly T[],
  field: string
): T {
  if (!allowed.includes(input as T)) {
    throw new Error(`${field} tidak valid.`);
  }

  return input as T;
}

function activeValue(input: string): 0 | 1 {
  if (input !== "0" && input !== "1") {
    throw new Error("Status tidak valid.");
  }

  return Number(input) as 0 | 1;
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) {
    if ("code" in error) {
      const code = (error as Error & { code?: string }).code;

      if (code === "ER_DUP_ENTRY") {
        return "Data sudah terdaftar atau terjadi duplikasi.";
      }

      if (code === "ER_NO_REFERENCED_ROW_2") {
        return "Data relasi tidak ditemukan.";
      }

      if (code === "ER_ROW_IS_REFERENCED_2") {
        return "Data tidak dapat dihapus karena masih digunakan.";
      }
    }

    return error.message;
  }

  return "Terjadi kesalahan pada server.";
}

async function refreshKeuangan() {
  revalidatePath(PATH);
  revalidatePath(`${PATH}/jenis-pembayaran`);
  revalidatePath(`${PATH}/tarif`);
  revalidatePath(`${PATH}/keringanan`);
  revalidatePath(`${PATH}/tagihan`);
}

// ======================================================
// 1. JENIS PEMBAYARAN
// ======================================================

export async function tambahJenisPembayaran(
  form: FormData
): Promise<ActionResult> {
  try {
    await requireRole(["admin"]);

    const kode = required(form, "kode").toUpperCase();
    const nama = required(form, "nama");
    const deskripsi = optional(form, "deskripsi");

    const periode = enumValue<Periode>(
      required(form, "periode"),
      ["bulanan", "tahunan", "sekali"],
      "Periode"
    );

    const nominal = validMoney(
      required(form, "nominal_default"),
      "Nominal default"
    );

    const wajib = activeValue(value(form, "wajib") || "1");
    const aktif = activeValue(value(form, "aktif") || "1");

    const [result] = await pool.execute<ResultSetHeader>(
      `INSERT INTO jenis_pembayaran
       (kode, nama, deskripsi, periode, nominal_default, wajib, aktif)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [kode, nama, deskripsi, periode, nominal, wajib, aktif]
    );

    await refreshKeuangan();

    return success("Jenis pembayaran berhasil ditambahkan.", result.insertId);
  } catch (error) {
    return fail(errorMessage(error));
  }
}

export async function updateJenisPembayaran(
  idInput: number,
  form: FormData
): Promise<ActionResult> {
  try {
    await requireRole(["admin"]);

    const id = validId(String(idInput));

    const kode = required(form, "kode").toUpperCase();
    const nama = required(form, "nama");
    const deskripsi = optional(form, "deskripsi");

    const periode = enumValue<Periode>(
      required(form, "periode"),
      ["bulanan", "tahunan", "sekali"],
      "Periode"
    );

    const nominal = validMoney(required(form, "nominal_default"));
    const wajib = activeValue(value(form, "wajib") || "1");
    const aktif = activeValue(value(form, "aktif") || "1");

    const [result] = await pool.execute<ResultSetHeader>(
      `UPDATE jenis_pembayaran
       SET kode = ?, nama = ?, deskripsi = ?, periode = ?,
           nominal_default = ?, wajib = ?, aktif = ?
       WHERE id = ?`,
      [kode, nama, deskripsi, periode, nominal, wajib, aktif, id]
    );

    if (!result.affectedRows) return fail("Jenis pembayaran tidak ditemukan.");

    await refreshKeuangan();

    return success("Jenis pembayaran berhasil diperbarui.", id);
  } catch (error) {
    return fail(errorMessage(error));
  }
}

export async function hapusJenisPembayaran(
  idInput: number
): Promise<ActionResult> {
  try {
    await requireRole(["admin"]);

    const id = validId(String(idInput));

    const [result] = await pool.execute<ResultSetHeader>(
      "DELETE FROM jenis_pembayaran WHERE id = ?",
      [id]
    );

    if (!result.affectedRows) return fail("Data tidak ditemukan.");

    await refreshKeuangan();

    return success("Jenis pembayaran berhasil dihapus.");
  } catch (error) {
    return fail(errorMessage(error));
  }
}

export async function ubahStatusJenisPembayaran(
  idInput: number,
  status: number
): Promise<ActionResult> {
  try {
    await requireRole(["admin"]);

    const id = validId(String(idInput));

    if (status !== 0 && status !== 1) {
      return fail("Status tidak valid.");
    }

    const [result] = await pool.execute<ResultSetHeader>(
      "UPDATE jenis_pembayaran SET aktif = ? WHERE id = ?",
      [status, id]
    );

    if (!result.affectedRows) return fail("Data tidak ditemukan.");

    await refreshKeuangan();

    return success("Status jenis pembayaran berhasil diubah.");
  } catch (error) {
    return fail(errorMessage(error));
  }
}

// ======================================================
// 2. TARIF PEMBAYARAN
// ======================================================

export async function tambahTarifPembayaran(
  form: FormData
): Promise<ActionResult> {
  try {
    await requireRole(["admin"]);

    const jenisId = validId(required(form, "jenis_pembayaran_id"));
    const tahunId = validId(required(form, "tahun_ajaran_id"));

    const kelasInput = optional(form, "kelas_id");
    const kelasId = kelasInput ? validId(kelasInput) : null;

    const nominal = validMoney(required(form, "nominal"));

    const [result] = await pool.execute<ResultSetHeader>(
      `INSERT INTO tarif_pembayaran
       (jenis_pembayaran_id, tahun_ajaran_id, kelas_id, nominal)
       VALUES (?, ?, ?, ?)`,
      [jenisId, tahunId, kelasId, nominal]
    );

    await refreshKeuangan();

    return success("Tarif pembayaran berhasil ditambahkan.", result.insertId);
  } catch (error) {
    return fail(errorMessage(error));
  }
}

export async function updateTarifPembayaran(
  idInput: number,
  form: FormData
): Promise<ActionResult> {
  try {
    await requireRole(["admin"]);

    const id = validId(String(idInput));
    const jenisId = validId(required(form, "jenis_pembayaran_id"));
    const tahunId = validId(required(form, "tahun_ajaran_id"));

    const kelasInput = optional(form, "kelas_id");
    const kelasId = kelasInput ? validId(kelasInput) : null;

    const nominal = validMoney(required(form, "nominal"));

    const [result] = await pool.execute<ResultSetHeader>(
      `UPDATE tarif_pembayaran
       SET jenis_pembayaran_id = ?,
           tahun_ajaran_id = ?,
           kelas_id = ?,
           nominal = ?
       WHERE id = ?`,
      [jenisId, tahunId, kelasId, nominal, id]
    );

    if (!result.affectedRows) return fail("Tarif tidak ditemukan.");

    await refreshKeuangan();

    return success("Tarif pembayaran berhasil diperbarui.", id);
  } catch (error) {
    return fail(errorMessage(error));
  }
}

export async function hapusTarifPembayaran(
  idInput: number
): Promise<ActionResult> {
  try {
    await requireRole(["admin"]);

    const id = validId(String(idInput));

    const [result] = await pool.execute<ResultSetHeader>(
      "DELETE FROM tarif_pembayaran WHERE id = ?",
      [id]
    );

    if (!result.affectedRows) return fail("Tarif tidak ditemukan.");

    await refreshKeuangan();

    return success("Tarif pembayaran berhasil dihapus.");
  } catch (error) {
    return fail(errorMessage(error));
  }
}

// ======================================================
// 3. KERINGANAN SANTRI
// ======================================================

export async function tambahKeringanan(
  form: FormData
): Promise<ActionResult> {
  try {
    const admin = await requireRole(["admin"]);

    const santriId = validId(required(form, "santri_id"));

    const jenisInput = optional(form, "jenis_pembayaran_id");
    const jenisId = jenisInput ? validId(jenisInput) : null;

    const nama = required(form, "nama_keringanan");

    const tipe = enumValue<TipeKeringanan>(
      required(form, "tipe"),
      ["persen", "nominal"],
      "Tipe keringanan"
    );

    const nilai = validMoney(required(form, "nilai"), "Nilai keringanan");

    if (tipe === "persen" && nilai > 100) {
      return fail("Persentase keringanan maksimal 100%.");
    }

    const dari = validDate(required(form, "berlaku_dari"));
    const sampaiInput = optional(form, "berlaku_sampai");
    const sampai = sampaiInput
      ? validDate(sampaiInput, "Berlaku sampai")
      : null;

    if (sampai && sampai < dari) {
      return fail("Tanggal akhir tidak boleh sebelum tanggal awal.");
    }

    const alasan = optional(form, "alasan");
    const aktif = activeValue(value(form, "aktif") || "1");

    const [result] = await pool.execute<ResultSetHeader>(
      `INSERT INTO keringanan_santri
       (santri_id, jenis_pembayaran_id, nama_keringanan,
        tipe, nilai, berlaku_dari, berlaku_sampai,
        alasan, disetujui_oleh, aktif)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        santriId,
        jenisId,
        nama,
        tipe,
        nilai,
        dari,
        sampai,
        alasan,
        admin.id,
        aktif,
      ]
    );

    await refreshKeuangan();

    return success("Keringanan santri berhasil ditambahkan.", result.insertId);
  } catch (error) {
    return fail(errorMessage(error));
  }
}

export async function updateKeringanan(
  idInput: number,
  form: FormData
): Promise<ActionResult> {
  try {
    const admin = await requireRole(["admin"]);

    const id = validId(String(idInput));
    const santriId = validId(required(form, "santri_id"));

    const jenisInput = optional(form, "jenis_pembayaran_id");
    const jenisId = jenisInput ? validId(jenisInput) : null;

    const nama = required(form, "nama_keringanan");

    const tipe = enumValue<TipeKeringanan>(
      required(form, "tipe"),
      ["persen", "nominal"],
      "Tipe keringanan"
    );

    const nilai = validMoney(required(form, "nilai"));

    if (tipe === "persen" && nilai > 100) {
      return fail("Persentase keringanan maksimal 100%.");
    }

    const dari = validDate(required(form, "berlaku_dari"));
    const sampaiInput = optional(form, "berlaku_sampai");
    const sampai = sampaiInput ? validDate(sampaiInput) : null;

    if (sampai && sampai < dari) {
      return fail("Tanggal akhir tidak boleh sebelum tanggal awal.");
    }

    const alasan = optional(form, "alasan");
    const aktif = activeValue(value(form, "aktif") || "1");

    const [result] = await pool.execute<ResultSetHeader>(
      `UPDATE keringanan_santri
       SET santri_id = ?,
           jenis_pembayaran_id = ?,
           nama_keringanan = ?,
           tipe = ?,
           nilai = ?,
           berlaku_dari = ?,
           berlaku_sampai = ?,
           alasan = ?,
           disetujui_oleh = ?,
           aktif = ?
       WHERE id = ?`,
      [
        santriId,
        jenisId,
        nama,
        tipe,
        nilai,
        dari,
        sampai,
        alasan,
        admin.id,
        aktif,
        id,
      ]
    );

    if (!result.affectedRows) return fail("Keringanan tidak ditemukan.");

    await refreshKeuangan();

    return success("Keringanan berhasil diperbarui.", id);
  } catch (error) {
    return fail(errorMessage(error));
  }
}

export async function hapusKeringanan(
  idInput: number
): Promise<ActionResult> {
  try {
    await requireRole(["admin"]);

    const id = validId(String(idInput));

    const [result] = await pool.execute<ResultSetHeader>(
      "DELETE FROM keringanan_santri WHERE id = ?",
      [id]
    );

    if (!result.affectedRows) return fail("Keringanan tidak ditemukan.");

    await refreshKeuangan();

    return success("Keringanan berhasil dihapus.");
  } catch (error) {
    return fail(errorMessage(error));
  }
}

export async function ubahStatusKeringanan(
  idInput: number,
  status: number
): Promise<ActionResult> {
  try {
    await requireRole(["admin"]);

    const id = validId(String(idInput));

    if (status !== 0 && status !== 1) {
      return fail("Status tidak valid.");
    }

    const [result] = await pool.execute<ResultSetHeader>(
      `UPDATE keringanan_santri
       SET aktif = ?
       WHERE id = ?`,
      [status, id]
    );

    if (!result.affectedRows) return fail("Keringanan tidak ditemukan.");

    await refreshKeuangan();

    return success("Status keringanan berhasil diperbarui.");
  } catch (error) {
    return fail(errorMessage(error));
  }
}

// ======================================================
// 4. TAGIHAN - GENERATE / CREATE
// ======================================================

export async function tambahTagihan(
  form: FormData
): Promise<ActionResult> {
  try {
    const admin = await requireRole(["admin"]);

    const santriId = validId(required(form, "santri_id"));
    const jenisId = validId(required(form, "jenis_pembayaran_id"));
    const tahunId = validId(required(form, "tahun_ajaran_id"));

    const bulanInput = optional(form, "periode_bulan");
    const bulan = bulanInput ? Number(bulanInput) : null;

    const tahun = Number(required(form, "periode_tahun"));

    if (!Number.isInteger(tahun) || tahun < 2000 || tahun > 9999) {
      return fail("Tahun periode tidak valid.");
    }

    const [jenisRows] = await pool.execute<RowDataPacket[]>(
      `SELECT periode FROM jenis_pembayaran WHERE id = ?`,
      [jenisId]
    );

    if (!jenisRows.length) return fail("Jenis pembayaran tidak ditemukan.");

    const periode = jenisRows[0].periode as Periode;

    if (periode === "bulanan") {
      if (bulan === null || !Number.isInteger(bulan) || bulan < 1 || bulan > 12) {
        return fail("Tagihan bulanan wajib memiliki bulan 1-12.");
      }
    } else if (bulan !== null) {
      return fail("Tagihan tahunan atau sekali tidak menggunakan periode bulan.");
    }

    const jatuhTempo = validDate(required(form, "jatuh_tempo"));
    const nominal = validMoney(required(form, "nominal"));
    const diskon = validMoney(value(form, "diskon") || "0", "Diskon");

    if (diskon > nominal) {
      return fail("Diskon tidak boleh lebih besar dari nominal tagihan.");
    }

    const catatan = optional(form, "catatan");

    const total = nominal - diskon;
    const status = total === 0 ? "lunas" : "belum_bayar";

    const nomor = `INV-${tahun}${String(bulan ?? 0).padStart(2, "0")}-${randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase()}`;

    const [duplicate] = await pool.execute<RowDataPacket[]>(
      `SELECT id FROM tagihan
       WHERE santri_id = ?
         AND jenis_pembayaran_id = ?
         AND periode_tahun = ?
         AND periode_bulan <=> ?
         AND status != 'dibatalkan'
       LIMIT 1`,
      [santriId, jenisId, tahun, bulan]
    );

    if (duplicate.length) {
      return fail("Tagihan untuk santri dan periode tersebut sudah tersedia.");
    }

    const [result] = await pool.execute<ResultSetHeader>(
      `INSERT INTO tagihan
       (nomor_tagihan, santri_id, jenis_pembayaran_id,
        tahun_ajaran_id, periode_bulan, periode_tahun,
        jatuh_tempo, nominal, diskon, total_dibayar,
        status, catatan, dibuat_oleh)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
      [
        nomor,
        santriId,
        jenisId,
        tahunId,
        bulan,
        tahun,
        jatuhTempo,
        nominal,
        diskon,
        status,
        catatan,
        admin.id,
      ]
    );

    await refreshKeuangan();

    return success(`Tagihan ${nomor} berhasil dibuat.`, result.insertId);
  } catch (error) {
    return fail(errorMessage(error));
  }
}

// ======================================================
// 5. UPDATE TAGIHAN
// ======================================================

export async function updateTagihan(
  idInput: number,
  form: FormData
): Promise<ActionResult> {
  const connection = await pool.getConnection();

  try {
    await requireRole(["admin"]);

    const id = validId(String(idInput));

    const jatuhTempo = validDate(required(form, "jatuh_tempo"));
    const nominal = validMoney(required(form, "nominal"));
    const diskon = validMoney(value(form, "diskon") || "0");
    const catatan = optional(form, "catatan");

    if (diskon > nominal) {
      return fail("Diskon tidak boleh lebih besar dari nominal.");
    }

    await connection.beginTransaction();

    const [rows] = await connection.execute<RowDataPacket[]>(
      `SELECT id, total_dibayar, status
       FROM tagihan WHERE id = ? FOR UPDATE`,
      [id]
    );

    if (!rows.length) {
      await connection.rollback();
      return fail("Tagihan tidak ditemukan.");
    }

    const tagihan = rows[0];

    if (tagihan.status === "dibatalkan") {
      await connection.rollback();
      return fail("Tagihan yang dibatalkan tidak dapat diedit.");
    }

    const total = nominal - diskon;
    const dibayar = Number(tagihan.total_dibayar);

    if (dibayar > total) {
      await connection.rollback();
      return fail("Total tagihan tidak boleh lebih kecil dari pembayaran yang sudah diterima.");
    }

    const status =
      total === dibayar
        ? "lunas"
        : dibayar > 0
          ? "sebagian"
          : "belum_bayar";

    await connection.execute(
      `UPDATE tagihan
       SET jatuh_tempo = ?,
           nominal = ?,
           diskon = ?,
           catatan = ?,
           status = ?
       WHERE id = ?`,
      [jatuhTempo, nominal, diskon, catatan, status, id]
    );

    await connection.commit();

    await refreshKeuangan();

    return success("Tagihan berhasil diperbarui.", id);
  } catch (error) {
    await connection.rollback();
    return fail(errorMessage(error));
  } finally {
    connection.release();
  }
}

// ======================================================
// 6. CATAT PEMBAYARAN TAGIHAN
// ======================================================

export async function catatPembayaranTagihan(
  idInput: number,
  jumlahInput: number
): Promise<ActionResult> {
  const connection = await pool.getConnection();

  try {
    await requireRole(["admin"]);

    const id = validId(String(idInput));
    const jumlah = validMoney(String(jumlahInput), "Jumlah pembayaran");

    if (jumlah <= 0) return fail("Pembayaran harus lebih dari nol.");

    await connection.beginTransaction();

    const [rows] = await connection.execute<RowDataPacket[]>(
      `SELECT id, nominal, diskon, total_dibayar, status
       FROM tagihan
       WHERE id = ?
       FOR UPDATE`,
      [id]
    );

    if (!rows.length) {
      await connection.rollback();
      return fail("Tagihan tidak ditemukan.");
    }

    const tagihan = rows[0];

    if (tagihan.status === "dibatalkan") {
      await connection.rollback();
      return fail("Tagihan sudah dibatalkan.");
    }

    const totalTagihan =
      Number(tagihan.nominal) - Number(tagihan.diskon);

    const sudahDibayar = Number(tagihan.total_dibayar);
    const sisa = totalTagihan - sudahDibayar;

    if (sisa <= 0) {
      await connection.rollback();
      return fail("Tagihan sudah lunas.");
    }

    if (jumlah > sisa) {
      await connection.rollback();
      return fail(`Pembayaran melebihi sisa tagihan Rp${sisa.toLocaleString("id-ID")}.`);
    }

    const pembayaranBaru = sudahDibayar + jumlah;

    const status =
      pembayaranBaru >= totalTagihan
        ? "lunas"
        : "sebagian";

    await connection.execute(
      `UPDATE tagihan
       SET total_dibayar = ?,
           status = ?
       WHERE id = ?`,
      [pembayaranBaru, status, id]
    );

    await connection.commit();

    await refreshKeuangan();

    return success(
      status === "lunas"
        ? "Pembayaran berhasil dicatat. Tagihan lunas."
        : "Pembayaran sebagian berhasil dicatat.",
      id
    );
  } catch (error) {
    await connection.rollback();
    return fail(errorMessage(error));
  } finally {
    connection.release();
  }
}

// ======================================================
// 7. BATALKAN TAGIHAN
// ======================================================

export async function batalkanTagihan(
  idInput: number
): Promise<ActionResult> {
  const connection = await pool.getConnection();

  try {
    await requireRole(["admin"]);

    const id = validId(String(idInput));

    await connection.beginTransaction();

    const [rows] = await connection.execute<RowDataPacket[]>(
      `SELECT id, total_dibayar, status
       FROM tagihan
       WHERE id = ?
       FOR UPDATE`,
      [id]
    );

    if (!rows.length) {
      await connection.rollback();
      return fail("Tagihan tidak ditemukan.");
    }

    if (Number(rows[0].total_dibayar) > 0) {
      await connection.rollback();
      return fail("Tagihan sudah memiliki pembayaran. Lakukan proses pengembalian dana terlebih dahulu.");
    }

    if (rows[0].status === "dibatalkan") {
      await connection.rollback();
      return fail("Tagihan sudah dibatalkan.");
    }

    await connection.execute(
      `UPDATE tagihan
       SET status = 'dibatalkan'
       WHERE id = ?`,
      [id]
    );

    await connection.commit();

    await refreshKeuangan();

    return success("Tagihan berhasil dibatalkan.");
  } catch (error) {
    await connection.rollback();
    return fail(errorMessage(error));
  } finally {
    connection.release();
  }
}

// ======================================================
// 8. HAPUS TAGIHAN
// ======================================================

export async function hapusTagihan(
  idInput: number
): Promise<ActionResult> {
  const connection = await pool.getConnection();

  try {
    await requireRole(["admin"]);

    const id = validId(String(idInput));

    await connection.beginTransaction();

    const [rows] = await connection.execute<RowDataPacket[]>(
      `SELECT id, total_dibayar
       FROM tagihan
       WHERE id = ?
       FOR UPDATE`,
      [id]
    );

    if (!rows.length) {
      await connection.rollback();
      return fail("Tagihan tidak ditemukan.");
    }

    if (Number(rows[0].total_dibayar) > 0) {
      await connection.rollback();
      return fail("Tagihan yang sudah memiliki pembayaran tidak boleh dihapus.");
    }

    await connection.execute(
      "DELETE FROM tagihan WHERE id = ?",
      [id]
    );

    await connection.commit();

    await refreshKeuangan();

    return success("Tagihan berhasil dihapus.");
  } catch (error) {
    await connection.rollback();
    return fail(errorMessage(error));
  } finally {
    connection.release();
  }
}
