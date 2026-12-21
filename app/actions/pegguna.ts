
"use server";

import "server-only";

import pool from "@/lib/db";
import { requireRole } from "@/lib/auth";

import bcrypt from "bcryptjs";
import {
  ResultSetHeader,
  RowDataPacket,
} from "mysql2";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

type Role = "admin" | "pimpinan" | "santri";

function getValue(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

// ==========================================
// TAMBAH PENGGUNA
// ==========================================

export async function tambahPengguna(formData: FormData) {
  await requireRole(["admin"]);

  const role = getValue(formData, "peran") as Role;
  const password = String(formData.get("password") ?? "");
  const email = getValue(formData, "email") || null;

  if (!["admin", "pimpinan", "santri"].includes(role)) {
    throw new Error("Role tidak valid.");
  }

  if (password.length < 8) {
    throw new Error("Password minimal 8 karakter.");
  }

  if (
    email &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    throw new Error("Format email tidak valid.");
  }

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    let username = "";
    let nama = "";

    if (role === "santri") {
      const nis = getValue(formData, "nis");

      if (!nis) {
        throw new Error("NIS wajib dipilih.");
      }

      const [santriRows] = await connection.execute<RowDataPacket[]>(
        `SELECT id, nis, nama_lengkap, pengguna_id
         FROM santri
         WHERE nis = ?
         LIMIT 1
         FOR UPDATE`,
        [nis]
      );

      const santri = santriRows[0];

      if (!santri) {
        throw new Error("Data santri tidak ditemukan.");
      }

      if (santri.pengguna_id !== null) {
        throw new Error("Santri sudah memiliki akun.");
      }

      username = santri.nis;
      nama = santri.nama_lengkap;

    } else {
      username = getValue(formData, "nama_pengguna");
      nama = getValue(formData, "nama_lengkap");

      if (!username || !nama) {
        throw new Error("Username dan nama wajib diisi.");
      }
    }

    const [existing] = await connection.execute<RowDataPacket[]>(
      `SELECT id
       FROM pengguna
       WHERE nama_pengguna = ?
          OR (? IS NOT NULL AND email = ?)
       LIMIT 1`,
      [username, email, email]
    );

    if (existing.length > 0) {
      throw new Error("Username atau email sudah digunakan.");
    }

    const hash = await bcrypt.hash(password, 12);

    const [result] = await connection.execute<ResultSetHeader>(
      `INSERT INTO pengguna
       (nama_pengguna, email, kata_sandi,
        nama_lengkap, peran, aktif)
       VALUES (?, ?, ?, ?, ?, 1)`,
      [username, email, hash, nama, role]
    );

    // Hubungkan akun dengan data santri
    if (role === "santri") {
      const [update] = await connection.execute<ResultSetHeader>(
        `UPDATE santri
         SET pengguna_id = ?
         WHERE nis = ? AND pengguna_id IS NULL`,
        [result.insertId, username]
      );

      if (update.affectedRows !== 1) {
        throw new Error("Gagal menghubungkan akun santri.");
      }
    }

    await connection.commit();

  } catch (error) {
    await connection.rollback();
    throw error;

  } finally {
    connection.release();
  }

  revalidatePath("/admin/pengguna");
  redirect("/admin/pengguna");
}

// ==========================================
// UPDATE PENGGUNA
// ==========================================


export async function updatePengguna(
  id: number,
  formData: FormData
) {
  await requireRole(["admin"]);

  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new Error("ID pengguna tidak valid.");
  }

  const nama = getValue(formData, "nama_lengkap");
  const email = getValue(formData, "email") || null;
  const password = String(formData.get("password") ?? "");

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Format email tidak valid.");
  }

  if (password && password.length < 8) {
    throw new Error("Password minimal 8 karakter.");
  }

  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT id, peran
     FROM pengguna
     WHERE id = ?
     LIMIT 1`,
    [id]
  );

  const user = rows[0];

  if (!user) {
    throw new Error("Pengguna tidak ditemukan.");
  }

  if (user.peran !== "santri" && !nama) {
    throw new Error("Nama lengkap wajib diisi.");
  }

  // Periksa email sebelum melakukan UPDATE.
  if (email) {
    const [emailRows] = await pool.execute<RowDataPacket[]>(
      `SELECT id
       FROM pengguna
       WHERE email = ? AND id <> ?
       LIMIT 1`,
      [email, id]
    );

    if (emailRows.length > 0) {
      throw new Error("Email sudah digunakan akun lain.");
    }
  }

  const hash = password
    ? await bcrypt.hash(password, 12)
    : null;

  if (user.peran === "santri") {
    if (hash) {
      await pool.execute(
        `UPDATE pengguna
         SET email = ?, kata_sandi = ?
         WHERE id = ?`,
        [email, hash, id]
      );
    } else {
      await pool.execute(
        `UPDATE pengguna SET email = ? WHERE id = ?`,
        [email, id]
      );
    }
  } else {
    if (hash) {
      await pool.execute(
        `UPDATE pengguna
         SET nama_lengkap = ?, email = ?, kata_sandi = ?
         WHERE id = ?`,
        [nama, email, hash, id]
      );
    } else {
      await pool.execute(
        `UPDATE pengguna
         SET nama_lengkap = ?, email = ?
         WHERE id = ?`,
        [nama, email, id]
      );
    }
  }

  revalidatePath("/admin/pengguna");
}

// ==========================================
// AKTIF / NONAKTIF PENGGUNA
// ==========================================

export async function ubahStatusPengguna(
  id: number,
  aktif: number
) {
  const admin = await requireRole(["admin"]);

  if (
    !Number.isSafeInteger(id) ||
    id <= 0 ||
    ![0, 1].includes(aktif)
  ) {
    throw new Error("Data tidak valid.");
  }

  if (admin.id === id && aktif === 0) {
    throw new Error("Anda tidak dapat menonaktifkan akun sendiri.");
  }

  const [result] = await pool.execute<ResultSetHeader>(
    `UPDATE pengguna
     SET aktif = ?
     WHERE id = ?`,
    [aktif, id]
  );

  if (result.affectedRows === 0) {
    throw new Error("Pengguna tidak ditemukan.");
  }

  revalidatePath("/admin/pengguna");
}

// ==========================================
// HAPUS / PUTUS AKUN SANTRI
// ==========================================

export async function putusAkunSantri(id: number) {
  await requireRole(["admin"]);

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [rows] = await connection.execute<RowDataPacket[]>(
      `SELECT id, peran
       FROM pengguna
       WHERE id = ?
       FOR UPDATE`,
      [id]
    );

    const user = rows[0];

    if (!user || user.peran !== "santri") {
      throw new Error("Akun santri tidak ditemukan.");
    }

    await connection.execute(
      `UPDATE santri
       SET pengguna_id = NULL
       WHERE pengguna_id = ?`,
      [id]
    );

    await connection.execute(
      `DELETE FROM pengguna
       WHERE id = ?`,
      [id]
    );

    await connection.commit();

  } catch (error) {
    await connection.rollback();
    throw error;

  } finally {
    connection.release();
  }

  revalidatePath("/admin/pengguna");
  redirect("/admin/pengguna");
}
