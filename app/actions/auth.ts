"use server";

import pool from "@/lib/db";

import {
  createSession,
  destroySession,
  getDashboardPath,
  getSession,
  type UserRole,
} from "@/lib/auth";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { RowDataPacket } from "mysql2";

interface Pengguna extends RowDataPacket {
  id: number;
  nama_pengguna: string;
  email: string | null;
  kata_sandi: string;
  nama_lengkap: string;
  peran: UserRole;
  aktif: number;
}

export type LoginState = {
  error?: string;
};

export async function loginAction(
  _prevState: LoginState,
  formData: FormData
): Promise<LoginState> {
  const identitas = String(
    formData.get("identitas") || ""
  ).trim();

  const password = String(
    formData.get("password") || ""
  );

  if (!identitas || !password) {
    return {
      error: "Username/NIS dan password wajib diisi.",
    };
  }

  try {
    const [rows] = await pool.execute<Pengguna[]>(
      `SELECT
        id,
        nama_pengguna,
        email,
        kata_sandi,
        nama_lengkap,
        peran,
        aktif
       FROM pengguna
       WHERE nama_pengguna = ? OR email = ?
       LIMIT 1`,
      [identitas, identitas]
    );

    const user = rows[0];

    if (!user || user.aktif !== 1) {
      return {
        error: "Akun tidak ditemukan atau dinonaktifkan.",
      };
    }

    const passwordValid = await bcrypt.compare(
      password,
      user.kata_sandi
    );

    if (!passwordValid) {
      return {
        error: "Username atau password salah.",
      };
    }

    await pool.execute(
      `UPDATE pengguna
       SET terakhir_login = NOW()
       WHERE id = ?`,
      [user.id]
    );

    await createSession({
      id: user.id,
      nama_pengguna: user.nama_pengguna,
      nama_lengkap: user.nama_lengkap,
      peran: user.peran,
    });

  } catch (error) {
    console.error("Login error:", error);

    return {
      error: "Terjadi kesalahan server. Silakan coba lagi.",
    };
  }

  // Redirect di luar try-catch karena redirect
  // Next.js bekerja dengan mekanisme exception.
  const session = await getSession();

  if (!session) {
    return {
      error: "Gagal membuat session login.",
    };
  }

  redirect(getDashboardPath(session.peran));
}

export async function logoutAction() {
  await destroySession();

  redirect("/login");
}