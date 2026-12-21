
import pool from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { RowDataPacket } from "mysql2";
import PenggunaClient from "./PenggunaClient";

export const metadata = {
  title: "Manajemen Pengguna | Admin",
};

interface Pengguna extends RowDataPacket {
  id: number;
  nama_pengguna: string;
  nama_lengkap: string;
  email: string | null;
  peran: "admin" | "pimpinan" | "santri";
  aktif: number;
  nis: string | null;
}

interface Santri extends RowDataPacket {
  id: number;
  nis: string;
  nama_lengkap: string;
}

export default async function PenggunaPage() {
  await requireRole(["admin"]);

  const [penggunaRows] = await pool.execute<Pengguna[]>(
    `SELECT
       p.id,
       p.nama_pengguna,
       p.nama_lengkap,
       p.email,
       p.peran,
       p.aktif,
       s.nis
     FROM pengguna p
     LEFT JOIN santri s ON s.pengguna_id = p.id
     ORDER BY p.id DESC`
  );

  const [santriRows] = await pool.execute<Santri[]>(
    `SELECT id, nis, nama_lengkap
     FROM santri
     WHERE pengguna_id IS NULL
     ORDER BY nama_lengkap ASC`
  );

  const pengguna = JSON.parse(JSON.stringify(penggunaRows));
  const santri = JSON.parse(JSON.stringify(santriRows));

  return (
    <PenggunaClient
      initialPengguna={pengguna}
      daftarSantri={santri}
    />
  );
}
