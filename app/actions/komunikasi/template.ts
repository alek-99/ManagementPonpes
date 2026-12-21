"use server";

import "server-only";

import pool from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";

export interface TemplateNotifikasiItem {
  id: number;
  kode: string;
  judul: string;
  isi_pesan: string;
  aktif: number;
}

export async function getTemplates(): Promise<TemplateNotifikasiItem[]> {
  await requireRole(["admin"]);

  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT id, kode, judul, isi_pesan, aktif FROM template_notifikasi ORDER BY id ASC`
  );

  return JSON.parse(JSON.stringify(rows)) as TemplateNotifikasiItem[];
}

export async function tambahTemplate(
  formData: FormData
): Promise<{ success: boolean; message: string }> {
  const user = await requireRole(["admin"]);

  try {
    const kode = String(formData.get("kode") ?? "")
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_]/g, "_");
    const judul = String(formData.get("judul") ?? "").trim();
    const isiPesan = String(formData.get("isi_pesan") ?? "").trim();
    const aktif = String(formData.get("aktif") ?? "1") === "1" ? 1 : 0;

    if (!kode || kode.length > 40) {
      return { success: false, message: "Kode template wajib diisi (maks 40 karakter)." };
    }
    if (!judul || judul.length > 100) {
      return { success: false, message: "Judul template wajib diisi (maks 100 karakter)." };
    }
    if (!isiPesan) {
      return { success: false, message: "Isi pesan template wajib diisi." };
    }

    const [res] = await pool.execute<ResultSetHeader>(
      `INSERT INTO template_notifikasi (kode, judul, isi_pesan, aktif) VALUES (?, ?, ?, ?)`,
      [kode, judul, isiPesan, aktif]
    );

    await pool.execute(
      `INSERT INTO log_aktivitas (pengguna_id, aksi, tabel, data_id, data_baru)
       VALUES (?, 'tambah', 'template_notifikasi', ?, ?)`,
      [user.id, res.insertId, JSON.stringify({ kode, judul, aktif })]
    );

    revalidatePath("/admin/template-notifikasi");
    return { success: true, message: "Template notifikasi berhasil ditambahkan." };
  } catch (error) {
    const msg =
      error instanceof Error && error.message.includes("Duplicate")
        ? "Kode template sudah digunakan."
        : error instanceof Error
          ? error.message
          : "Gagal menambah template.";
    return { success: false, message: msg };
  }
}

export async function updateTemplate(
  id: number,
  formData: FormData
): Promise<{ success: boolean; message: string }> {
  const user = await requireRole(["admin"]);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return { success: false, message: "ID template tidak valid." };
  }

  try {
    const judul = String(formData.get("judul") ?? "").trim();
    const isiPesan = String(formData.get("isi_pesan") ?? "").trim();
    const aktif = String(formData.get("aktif") ?? "1") === "1" ? 1 : 0;

    if (!judul || judul.length > 100) {
      return { success: false, message: "Judul template wajib diisi (maks 100 karakter)." };
    }
    if (!isiPesan) {
      return { success: false, message: "Isi pesan template wajib diisi." };
    }

    const [oldRows] = await pool.execute<RowDataPacket[]>(
      `SELECT kode, judul, isi_pesan, aktif FROM template_notifikasi WHERE id = ? LIMIT 1`,
      [id]
    );
    if (!oldRows.length) {
      return { success: false, message: "Template tidak ditemukan." };
    }

    await pool.execute(
      `UPDATE template_notifikasi SET judul = ?, isi_pesan = ?, aktif = ? WHERE id = ?`,
      [judul, isiPesan, aktif, id]
    );

    await pool.execute(
      `INSERT INTO log_aktivitas (pengguna_id, aksi, tabel, data_id, data_lama, data_baru)
       VALUES (?, 'ubah', 'template_notifikasi', ?, ?, ?)`,
      [
        user.id,
        id,
        JSON.stringify(oldRows[0]),
        JSON.stringify({ judul, isi_pesan: isiPesan, aktif }),
      ]
    );

    revalidatePath("/admin/template-notifikasi");
    return { success: true, message: "Template notifikasi berhasil diperbarui." };
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : "Gagal memperbarui template.",
    };
  }
}

export async function toggleTemplateStatus(
  id: number
): Promise<{ success: boolean; message: string }> {
  await requireRole(["admin"]);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return { success: false, message: "ID template tidak valid." };
  }

  await pool.execute(
    `UPDATE template_notifikasi SET aktif = IF(aktif = 1, 0, 1) WHERE id = ?`,
    [id]
  );

  revalidatePath("/admin/template-notifikasi");
  return { success: true, message: "Status template diperbarui." };
}

export async function hapusTemplate(
  id: number
): Promise<{ success: boolean; message: string }> {
  const user = await requireRole(["admin"]);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return { success: false, message: "ID template tidak valid." };
  }

  try {
    const [oldRows] = await pool.execute<RowDataPacket[]>(
      `SELECT kode, judul FROM template_notifikasi WHERE id = ? LIMIT 1`,
      [id]
    );
    if (!oldRows.length) {
      return { success: false, message: "Template tidak ditemukan." };
    }

    await pool.execute(`DELETE FROM template_notifikasi WHERE id = ?`, [id]);

    await pool.execute(
      `INSERT INTO log_aktivitas (pengguna_id, aksi, tabel, data_id, data_lama)
       VALUES (?, 'hapus', 'template_notifikasi', ?, ?)`,
      [user.id, id, JSON.stringify(oldRows[0])]
    );

    revalidatePath("/admin/template-notifikasi");
    return { success: true, message: "Template berhasil dihapus." };
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : "Gagal menghapus template.",
    };
  }
}
