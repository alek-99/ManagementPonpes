"use server";

import "server-only";

import pool from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";

export interface KategoriPengeluaranItem {
  id: number;
  nama: string;
  jumlah_pengeluaran: number;
}

export interface PengeluaranItem {
  id: number;
  kategori_pengeluaran_id: number;
  nama_kategori: string;
  tanggal: string;
  uraian: string;
  nominal: number;
  bukti: string | null;
  dicatat_oleh: number | null;
  nama_pencatat: string | null;
  dibuat_pada: string;
}

export interface ActionResult {
  success: boolean;
  message: string;
  id?: number;
}

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "application/pdf"];
const BUKTI_DIR = path.join(
  process.cwd(),
  "storage",
  "app",
  "private",
  "bukti-pengeluaran"
);

function validDate(input: string, field = "Tanggal"): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input)) {
    throw new Error(`${field} harus berformat YYYY-MM-DD.`);
  }
  const date = new Date(`${input}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== input) {
    throw new Error(`${field} tidak valid.`);
  }
  return input;
}

function validNominal(input: string): number {
  const nominal = Number(input);
  if (!Number.isFinite(nominal) || nominal <= 0 || nominal > 9_999_999_999.99) {
    throw new Error("Nominal pengeluaran harus lebih dari 0.");
  }
  return Math.round(nominal * 100) / 100;
}

async function simpanBuktiPengeluaran(file: File): Promise<string> {
  if (file.size <= 0) {
    throw new Error("File bukti tidak valid.");
  }
  if (file.size > MAX_FILE_SIZE) {
    throw new Error("Ukuran bukti maksimal 5 MB.");
  }
  if (!ALLOWED_TYPES.includes(file.type)) {
    throw new Error("Format bukti harus JPG, PNG, atau PDF.");
  }

  const extensions: Record<string, string> = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "application/pdf": ".pdf",
  };

  const buffer = Buffer.from(await file.arrayBuffer());
  const validSignature =
    (file.type === "image/jpeg" &&
      buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) ||
    (file.type === "image/png" &&
      buffer
        .subarray(0, 8)
        .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) ||
    (file.type === "image/pdf" &&
      buffer.subarray(0, 5).toString() === "%PDF-");

  if (!validSignature) {
    throw new Error("Isi file bukti tidak sesuai format yang dipilih.");
  }

  const filename = `${randomUUID()}${extensions[file.type]}`;
  await mkdir(BUKTI_DIR, { recursive: true });
  await writeFile(path.join(BUKTI_DIR, filename), buffer, { flag: "wx" });

  return filename;
}

async function hapusFileBukti(filename: string | null) {
  if (!filename || !/^[a-f0-9-]+\.(jpg|png|pdf)$/i.test(filename)) return;
  try {
    await unlink(path.join(BUKTI_DIR, filename));
  } catch {
    // Abaikan jika file sudah tidak ada
  }
}

// ======================================================
// KATEGORI PENGELUARAN
// ======================================================

export async function getKategoriPengeluaran(): Promise<
  KategoriPengeluaranItem[]
> {
  await requireRole(["admin", "pimpinan"]);

  const [rows] = await pool.execute<RowDataPacket[]>(`
    SELECT
      kp.id,
      kp.nama,
      COUNT(p.id) AS jumlah_pengeluaran
    FROM kategori_pengeluaran kp
    LEFT JOIN pengeluaran p ON p.kategori_pengeluaran_id = kp.id
    GROUP BY kp.id, kp.nama
    ORDER BY kp.nama ASC
  `);

  return JSON.parse(JSON.stringify(rows)) as KategoriPengeluaranItem[];
}

export async function tambahKategoriPengeluaran(
  formData: FormData
): Promise<ActionResult> {
  const user = await requireRole(["admin"]);

  try {
    const nama = String(formData.get("nama") ?? "").trim();
    if (!nama || nama.length > 80) {
      return {
        success: false,
        message: "Nama kategori wajib diisi (maksimal 80 karakter).",
      };
    }

    const [res] = await pool.execute<ResultSetHeader>(
      `INSERT INTO kategori_pengeluaran (nama) VALUES (?)`,
      [nama]
    );

    await pool.execute(
      `INSERT INTO log_aktivitas (pengguna_id, aksi, tabel, data_id, data_baru)
       VALUES (?, 'tambah', 'kategori_pengeluaran', ?, ?)`,
      [user.id, res.insertId, JSON.stringify({ nama })]
    );

    revalidatePath("/admin/pengeluaran");
    return {
      success: true,
      message: "Kategori pengeluaran berhasil ditambahkan.",
      id: res.insertId,
    };
  } catch (error) {
    const msg =
      error instanceof Error && error.message.includes("Duplicate")
        ? "Nama kategori pengeluaran sudah ada."
        : error instanceof Error
          ? error.message
          : "Gagal menambah kategori.";
    return { success: false, message: msg };
  }
}

export async function updateKategoriPengeluaran(
  id: number,
  formData: FormData
): Promise<ActionResult> {
  const user = await requireRole(["admin"]);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return { success: false, message: "ID kategori tidak valid." };
  }

  try {
    const nama = String(formData.get("nama") ?? "").trim();
    if (!nama || nama.length > 80) {
      return {
        success: false,
        message: "Nama kategori wajib diisi (maksimal 80 karakter).",
      };
    }

    const [oldRows] = await pool.execute<RowDataPacket[]>(
      `SELECT nama FROM kategori_pengeluaran WHERE id = ? LIMIT 1`,
      [id]
    );
    if (!oldRows.length) {
      return { success: false, message: "Kategori tidak ditemukan." };
    }

    await pool.execute(
      `UPDATE kategori_pengeluaran SET nama = ? WHERE id = ?`,
      [nama, id]
    );

    await pool.execute(
      `INSERT INTO log_aktivitas (pengguna_id, aksi, tabel, data_id, data_lama, data_baru)
       VALUES (?, 'ubah', 'kategori_pengeluaran', ?, ?, ?)`,
      [
        user.id,
        id,
        JSON.stringify({ nama: oldRows[0].nama }),
        JSON.stringify({ nama }),
      ]
    );

    revalidatePath("/admin/pengeluaran");
    return { success: true, message: "Kategori pengeluaran berhasil diperbarui." };
  } catch (error) {
    const msg =
      error instanceof Error && error.message.includes("Duplicate")
        ? "Nama kategori pengeluaran sudah ada."
        : error instanceof Error
          ? error.message
          : "Gagal memperbarui kategori.";
    return { success: false, message: msg };
  }
}

export async function hapusKategoriPengeluaran(
  id: number
): Promise<ActionResult> {
  const user = await requireRole(["admin"]);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return { success: false, message: "ID kategori tidak valid." };
  }

  try {
    const [usedRows] = await pool.execute<RowDataPacket[]>(
      `SELECT COUNT(*) AS total FROM pengeluaran WHERE kategori_pengeluaran_id = ?`,
      [id]
    );

    if (Number(usedRows[0]?.total ?? 0) > 0) {
      return {
        success: false,
        message: "Kategori tidak dapat dihapus karena masih digunakan oleh data pengeluaran.",
      };
    }

    const [oldRows] = await pool.execute<RowDataPacket[]>(
      `SELECT nama FROM kategori_pengeluaran WHERE id = ? LIMIT 1`,
      [id]
    );
    if (!oldRows.length) {
      return { success: false, message: "Kategori tidak ditemukan." };
    }

    await pool.execute(`DELETE FROM kategori_pengeluaran WHERE id = ?`, [id]);

    await pool.execute(
      `INSERT INTO log_aktivitas (pengguna_id, aksi, tabel, data_id, data_lama)
       VALUES (?, 'hapus', 'kategori_pengeluaran', ?, ?)`,
      [user.id, id, JSON.stringify({ nama: oldRows[0].nama })]
    );

    revalidatePath("/admin/pengeluaran");
    return { success: true, message: "Kategori pengeluaran berhasil dihapus." };
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error ? error.message : "Gagal menghapus kategori.",
    };
  }
}

// ======================================================
// PENGELUARAN
// ======================================================

export async function getPengeluaran(filters?: {
  pencarian?: string;
  kategoriId?: number;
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
    conditions.push(`(p.uraian LIKE ? OR kp.nama LIKE ?)`);
    const q = `%${pencarian}%`;
    params.push(q, q);
  }

  if (
    filters?.kategoriId &&
    Number.isSafeInteger(filters.kategoriId) &&
    filters.kategoriId > 0
  ) {
    conditions.push("p.kategori_pengeluaran_id = ?");
    params.push(filters.kategoriId);
  }

  if (filters?.dari && /^\d{4}-\d{2}-\d{2}$/.test(filters.dari)) {
    conditions.push("p.tanggal >= ?");
    params.push(filters.dari);
  }

  if (filters?.sampai && /^\d{4}-\d{2}-\d{2}$/.test(filters.sampai)) {
    conditions.push("p.tanggal <= ?");
    params.push(filters.sampai);
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const [rows] = await pool.execute<RowDataPacket[]>(
    `
    SELECT
      p.id,
      p.kategori_pengeluaran_id,
      kp.nama AS nama_kategori,
      DATE_FORMAT(p.tanggal, '%Y-%m-%d') AS tanggal,
      p.uraian,
      p.nominal,
      p.bukti,
      p.dicatat_oleh,
      u.nama_lengkap AS nama_pencatat,
      p.dibuat_pada
    FROM pengeluaran p
    INNER JOIN kategori_pengeluaran kp ON kp.id = p.kategori_pengeluaran_id
    LEFT JOIN pengguna u ON u.id = p.dicatat_oleh
    ${where}
    ORDER BY p.tanggal DESC, p.id DESC
    LIMIT ${batas} OFFSET ${offset}
    `,
    params
  );

  const [summaryRows] = await pool.execute<RowDataPacket[]>(
    `
    SELECT
      COUNT(*) AS total,
      COALESCE(SUM(p.nominal), 0) AS total_nominal
    FROM pengeluaran p
    INNER JOIN kategori_pengeluaran kp ON kp.id = p.kategori_pengeluaran_id
    ${where}
    `,
    params
  );

  const [bulanIniRows] = await pool.execute<RowDataPacket[]>(`
    SELECT COALESCE(SUM(nominal), 0) AS total_bulan_ini
    FROM pengeluaran
    WHERE YEAR(tanggal) = YEAR(CURDATE())
      AND MONTH(tanggal) = MONTH(CURDATE())
  `);

  const total = Number(summaryRows[0]?.total ?? 0);

  return {
    data: JSON.parse(JSON.stringify(rows)) as PengeluaranItem[],
    total,
    halaman,
    batas,
    totalHalaman: Math.max(1, Math.ceil(total / batas)),
    ringkasan: {
      totalBulanIni: Number(bulanIniRows[0]?.total_bulan_ini ?? 0),
      totalFilter: Number(summaryRows[0]?.total_nominal ?? 0),
      jumlahTransaksi: total,
    },
  };
}

export async function tambahPengeluaran(
  formData: FormData
): Promise<ActionResult> {
  const user = await requireRole(["admin"]);

  try {
    const kategoriId = Number(formData.get("kategori_pengeluaran_id"));
    if (!Number.isSafeInteger(kategoriId) || kategoriId <= 0) {
      return { success: false, message: "Kategori pengeluaran wajib dipilih." };
    }

    const tanggal = validDate(
      String(formData.get("tanggal") ?? "").trim(),
      "Tanggal pengeluaran"
    );
    const uraian = String(formData.get("uraian") ?? "").trim();
    if (!uraian || uraian.length > 255) {
      return {
        success: false,
        message: "Uraian wajib diisi (maksimal 255 karakter).",
      };
    }

    const nominal = validNominal(String(formData.get("nominal") ?? ""));

    let buktiFilename: string | null = null;
    const file = formData.get("bukti");
    if (file instanceof File && file.size > 0) {
      buktiFilename = await simpanBuktiPengeluaran(file);
    }

    const [res] = await pool.execute<ResultSetHeader>(
      `
      INSERT INTO pengeluaran (
        kategori_pengeluaran_id,
        tanggal,
        uraian,
        nominal,
        bukti,
        dicatat_oleh
      )
      VALUES (?, ?, ?, ?, ?, ?)
      `,
      [kategoriId, tanggal, uraian, nominal, buktiFilename, user.id]
    );

    await pool.execute(
      `INSERT INTO log_aktivitas (pengguna_id, aksi, tabel, data_id, data_baru)
       VALUES (?, 'tambah', 'pengeluaran', ?, ?)`,
      [
        user.id,
        res.insertId,
        JSON.stringify({ kategoriId, tanggal, uraian, nominal }),
      ]
    );

    revalidatePath("/admin/pengeluaran");
    revalidatePath("/admin");

    return {
      success: true,
      message: "Pengeluaran berhasil dicatat.",
      id: res.insertId,
    };
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error ? error.message : "Gagal mencatat pengeluaran.",
    };
  }
}

export async function updatePengeluaran(
  id: number,
  formData: FormData
): Promise<ActionResult> {
  const user = await requireRole(["admin"]);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return { success: false, message: "ID pengeluaran tidak valid." };
  }

  try {
    const [oldRows] = await pool.execute<RowDataPacket[]>(
      `SELECT kategori_pengeluaran_id, DATE_FORMAT(tanggal, '%Y-%m-%d') AS tanggal, uraian, nominal, bukti
       FROM pengeluaran WHERE id = ? LIMIT 1`,
      [id]
    );

    if (!oldRows.length) {
      return { success: false, message: "Data pengeluaran tidak ditemukan." };
    }

    const oldData = oldRows[0];

    const kategoriId = Number(formData.get("kategori_pengeluaran_id"));
    if (!Number.isSafeInteger(kategoriId) || kategoriId <= 0) {
      return { success: false, message: "Kategori pengeluaran wajib dipilih." };
    }

    const tanggal = validDate(
      String(formData.get("tanggal") ?? "").trim(),
      "Tanggal pengeluaran"
    );
    const uraian = String(formData.get("uraian") ?? "").trim();
    if (!uraian || uraian.length > 255) {
      return {
        success: false,
        message: "Uraian wajib diisi (maksimal 255 karakter).",
      };
    }

    const nominal = validNominal(String(formData.get("nominal") ?? ""));

    let buktiFilename: string | null = oldData.bukti;
    const file = formData.get("bukti");
    if (file instanceof File && file.size > 0) {
      buktiFilename = await simpanBuktiPengeluaran(file);
      if (oldData.bukti) {
        await hapusFileBukti(oldData.bukti);
      }
    }

    await pool.execute(
      `
      UPDATE pengeluaran
      SET
        kategori_pengeluaran_id = ?,
        tanggal = ?,
        uraian = ?,
        nominal = ?,
        bukti = ?
      WHERE id = ?
      `,
      [kategoriId, tanggal, uraian, nominal, buktiFilename, id]
    );

    await pool.execute(
      `INSERT INTO log_aktivitas (pengguna_id, aksi, tabel, data_id, data_lama, data_baru)
       VALUES (?, 'ubah', 'pengeluaran', ?, ?, ?)`,
      [
        user.id,
        id,
        JSON.stringify({
          kategoriId: oldData.kategori_pengeluaran_id,
          tanggal: oldData.tanggal,
          uraian: oldData.uraian,
          nominal: Number(oldData.nominal),
        }),
        JSON.stringify({ kategoriId, tanggal, uraian, nominal }),
      ]
    );

    revalidatePath("/admin/pengeluaran");
    revalidatePath("/admin");

    return { success: true, message: "Pengeluaran berhasil diperbarui." };
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Gagal memperbarui pengeluaran.",
    };
  }
}

export async function hapusPengeluaran(id: number): Promise<ActionResult> {
  const user = await requireRole(["admin"]);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return { success: false, message: "ID pengeluaran tidak valid." };
  }

  try {
    const [oldRows] = await pool.execute<RowDataPacket[]>(
      `SELECT kategori_pengeluaran_id, DATE_FORMAT(tanggal, '%Y-%m-%d') AS tanggal, uraian, nominal, bukti
       FROM pengeluaran WHERE id = ? LIMIT 1`,
      [id]
    );

    if (!oldRows.length) {
      return { success: false, message: "Data pengeluaran tidak ditemukan." };
    }

    const oldData = oldRows[0];

    await pool.execute(`DELETE FROM pengeluaran WHERE id = ?`, [id]);

    if (oldData.bukti) {
      await hapusFileBukti(oldData.bukti);
    }

    await pool.execute(
      `INSERT INTO log_aktivitas (pengguna_id, aksi, tabel, data_id, data_lama)
       VALUES (?, 'hapus', 'pengeluaran', ?, ?)`,
      [
        user.id,
        id,
        JSON.stringify({
          kategoriId: oldData.kategori_pengeluaran_id,
          tanggal: oldData.tanggal,
          uraian: oldData.uraian,
          nominal: Number(oldData.nominal),
        }),
      ]
    );

    revalidatePath("/admin/pengeluaran");
    revalidatePath("/admin");

    return { success: true, message: "Pengeluaran berhasil dihapus." };
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error ? error.message : "Gagal menghapus pengeluaran.",
    };
  }
}
