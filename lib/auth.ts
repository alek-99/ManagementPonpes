
import "server-only";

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

export async function getSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();

  const token = cookieStore.get(COOKIE_NAME)?.value;

  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, secretKey, {
      algorithms: ["HS256"],
    });

    if (
      typeof payload.id !== "number" ||
      !Number.isInteger(payload.id) ||
      typeof payload.nama_pengguna !== "string" ||
      typeof payload.nama_lengkap !== "string" ||
      !isValidRole(payload.peran)
    ) {
      return null;
    }

    return {
      id: payload.id,
      nama_pengguna: payload.nama_pengguna,
      nama_lengkap: payload.nama_lengkap,
      peran: payload.peran,
    };
  } catch {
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
