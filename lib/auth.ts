
import "server-only";
import pool from "@/lib/db";
import { RowDataPacket } from "mysql2";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export type UserRole = "admin" | "pimpinan" | "santri";

export interface SessionUser {
  id: number;
  nama_pengguna: string;
  nama_lengkap: string;
  peran: UserRole;
}

const COOKIE_NAME = "ponpes_session";

const secret = process.env.AUTH_SECRET;

if (!secret || new TextEncoder().encode(secret).length < 32) {
  throw new Error("AUTH_SECRET minimal 32 byte.");
}

const secretKey = new TextEncoder().encode(secret);

const isValidRole = (role: unknown): role is UserRole => {
  return (
    role === "admin" ||
    role === "pimpinan" ||
    role === "santri"
  );
};

export async function createSession(user: SessionUser) {
  const token = await new SignJWT({
    id: user.id,
    nama_pengguna: user.nama_pengguna,
    nama_lengkap: user.nama_lengkap,
    peran: user.peran,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("8h")
    .sign(secretKey);

  const cookieStore = await cookies();

  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 8,
  });
}

interface CurrentUserRow extends RowDataPacket {
  id: number;
  nama_pengguna: string;
  nama_lengkap: string;
  peran: UserRole;
  aktif: number;
}

export async function getSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;

  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, secretKey);

    if (typeof payload.id !== "number") {
      throw new Error("Invalid session");
    }

    // Ambil data terbaru dari MySQL
    const [rows] = await pool.execute<CurrentUserRow[]>(
      `SELECT
        id,
        nama_pengguna,
        nama_lengkap,
        peran,
        aktif
       FROM pengguna
       WHERE id = ?
       LIMIT 1`,
      [payload.id]
    );

    const user = rows[0];

    if (
      !user ||
      user.aktif !== 1 ||
      !["admin", "pimpinan", "santri"].includes(user.peran)
    ) {
      cookieStore.delete(COOKIE_NAME);
      return null;
    }

    return {
      id: user.id,
      nama_pengguna: user.nama_pengguna,
      nama_lengkap: user.nama_lengkap,
      peran: user.peran,
    };

  } catch {
    cookieStore.delete(COOKIE_NAME);
    return null;
  }
}

export async function getCurrentUser() {
  return getSession();
}

export async function requireAuth() {
  const user = await getSession();

  if (!user) {
    redirect("/login");
  }

  return user;
}

export async function requireRole(allowedRoles: UserRole[]) {
  const user = await requireAuth();

  if (!allowedRoles.includes(user.peran)) {
    redirect(getDashboardPath(user.peran));
  }

  return user;
}

export function getDashboardPath(role: UserRole) {
  const paths: Record<UserRole, string> = {
    admin: "/admin",
    pimpinan: "/pimpinan",
    santri: "/santri",
  };

  return paths[role];
}

export async function destroySession() {
  const cookieStore = await cookies();

  cookieStore.delete(COOKIE_NAME);
}
