"use server";

import "server-only";

import pool from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { normalisasiNomorWa } from "@/lib/notifikasi/fonnte";
import type { PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";

export interface PengumumanItem {
  id: number;
  judul: string;
  isi: string;
  target: "semua" | "kelas" | "kamar";
  target_id: number | null;
  nama_target: string | null;
  kirim_wa: number;
  dibuat_oleh: number | null;
  nama_pembuat: string | null;
  dipublikasi_pada: string | null;
  dibuat_pada: string;
  jumlah_antrian_wa: number;
}

async function antrikanWaPengumuman(
  conn: PoolConnection,
  pengumumanId: number,
  judul: string,
  isi: string,
  target: "semua" | "kelas" | "kamar",
  targetId: number | null
): Promise<number> {
  // Cegah duplikasi antrian jika sudah pernah diantrikan untuk pengumuman ini
  const [existing] = await conn.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS total FROM notifikasi_wa WHERE pengumuman_id = ?`,
    [pengumumanId]
  );
  if (Number(existing[0]?.total ?? 0) > 0) {
    return 0;
  }

  let filterTarget = "";
  const params: (string | number)[] = [];

  if (target === "kelas" && targetId) {
    filterTarget = "AND s.kelas_id = ?";
    params.push(targetId);
  } else if (target === "kamar" && targetId) {
    filterTarget = "AND s.kamar_id = ?";
    params.push(targetId);
  }

  const [waliRows] = await conn.execute<RowDataPacket[]>(
    `
    SELECT
      ws.id AS wali_santri_id,
      ws.santri_id,
      ws.no_whatsapp,
      s.nama_lengkap AS nama_santri
    FROM wali_santri ws
    INNER JOIN santri s ON s.id = ws.santri_id
    WHERE s.status = 'aktif'
      AND ws.terima_notifikasi = 1
      ${filterTarget}
    `,
    params
  );

  let count = 0;
  for (const wali of waliRows) {
    const nomor = normalisasiNomorWa(String(wali.no_whatsapp ?? ""));
    if (!nomor || nomor.length < 9) continue;

    const pesan = `*PENGUMUMAN PONDOK*\n*${judul}*\n\nAssalamualaikum wali dari *${wali.nama_santri}*,\n${isi}`;

    await conn.execute(
      `
      INSERT INTO notifikasi_wa (
        santri_id,
        wali_santri_id,
        pengumuman_id,
        jenis,
        nomor_tujuan,
        pesan,
        status,
        dijadwalkan_pada
      )
      VALUES (?, ?, ?, 'pengumuman', ?, ?, 'antrian', NOW())
      `,
      [wali.santri_id, wali.wali_santri_id, pengumumanId, nomor, pesan]
    );
    count++;
  }

  return count;
}

export async function getTargetOptions() {
  await requireRole(["admin"]);

  const [[kelas], [kamar]] = await Promise.all([
    pool.execute<RowDataPacket[]>(
      `SELECT id, nama FROM kelas WHERE aktif = 1 ORDER BY nama ASC`
    ),
    pool.execute<RowDataPacket[]>(
      `SELECT id, nama_kamar, gedung FROM kamar WHERE aktif = 1 ORDER BY gedung ASC, nama_kamar ASC`
    ),
  ]);

  return {
    kelas: JSON.parse(JSON.stringify(kelas)) as { id: number; nama: string }[],
    kamar: JSON.parse(JSON.stringify(kamar)) as {
      id: number;
      nama_kamar: string;
      gedung: string | null;
    }[],
  };
}

export async function getPengumumanAdmin(filters?: {
  pencarian?: string;
  target?: string;
}) {
  await requireRole(["admin"]);

  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (filters?.pencarian?.trim()) {
    conditions.push(`(p.judul LIKE ? OR p.isi LIKE ?)`);
    const q = `%${filters.pencarian.trim()}%`;
    params.push(q, q);
  }

  if (filters?.target && ["semua", "kelas", "kamar"].includes(filters.target)) {
    conditions.push("p.target = ?");
    params.push(filters.target);
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const [rows] = await pool.execute<RowDataPacket[]>(
    `
    SELECT
      p.id,
      p.judul,
      p.isi,
      p.target,
      p.target_id,
      CASE
        WHEN p.target = 'kelas' THEN kl.nama
        WHEN p.target = 'kamar' THEN CONCAT(COALESCE(CONCAT(km.gedung, ' - '), ''), km.nama_kamar)
        ELSE 'Semua Santri'
      END AS nama_target,
      p.kirim_wa,
      p.dibuat_oleh,
      u.nama_lengkap AS nama_pembuat,
      p.dipublikasi_pada,
      p.dibuat_pada,
      COUNT(nw.id) AS jumlah_antrian_wa
    FROM pengumuman p
    LEFT JOIN kelas kl ON p.target = 'kelas' AND kl.id = p.target_id
    LEFT JOIN kamar km ON p.target = 'kamar' AND km.id = p.target_id
    LEFT JOIN pengguna u ON u.id = p.dibuat_oleh
    LEFT JOIN notifikasi_wa nw ON nw.pengumuman_id = p.id
    ${where}
    GROUP BY p.id
    ORDER BY p.dibuat_pada DESC
    `,
    params
  );

  return JSON.parse(JSON.stringify(rows)) as PengumumanItem[];
}

export async function tambahPengumuman(
  formData: FormData
): Promise<{ success: boolean; message: string }> {
  const user = await requireRole(["admin"]);

  const judul = String(formData.get("judul") ?? "").trim();
  const isi = String(formData.get("isi") ?? "").trim();
  const targetRaw = String(formData.get("target") ?? "semua");
  const target = (["semua", "kelas", "kamar"].includes(targetRaw)
    ? targetRaw
    : "semua") as "semua" | "kelas" | "kamar";
  const targetIdRaw = Number(formData.get("target_id"));
  const targetId =
    target !== "semua" && Number.isSafeInteger(targetIdRaw) && targetIdRaw > 0
      ? targetIdRaw
      : null;
  const kirimWa = String(formData.get("kirim_wa") ?? "0") === "1" ? 1 : 0;
  const publikasikan = String(formData.get("publikasikan") ?? "1") === "1";

  if (!judul || judul.length > 150) {
    return { success: false, message: "Judul wajib diisi (maks 150 karakter)." };
  }
  if (!isi) {
    return { success: false, message: "Isi pengumuman wajib diisi." };
  }
  if (target !== "semua" && !targetId) {
    return { success: false, message: `Pilih target ${target} terlebih dahulu.` };
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [res] = await conn.execute<ResultSetHeader>(
      `
      INSERT INTO pengumuman (judul, isi, target, target_id, kirim_wa, dibuat_oleh, dipublikasi_pada)
      VALUES (?, ?, ?, ?, ?, ?, ${publikasikan ? "NOW()" : "NULL"})
      `,
      [judul, isi, target, targetId, kirimWa, user.id]
    );

    let queued = 0;
    if (publikasikan && kirimWa === 1) {
      queued = await antrikanWaPengumuman(
        conn,
        res.insertId,
        judul,
        isi,
        target,
        targetId
      );
    }

    await conn.commit();
    revalidatePath("/admin/pengumuman");
    revalidatePath("/admin/notifikasi");
    revalidatePath("/santri/pengumuman");

    return {
      success: true,
      message:
        queued > 0
          ? `Pengumuman dipublikasikan & ${queued} notifikasi WA masuk antrian.`
          : publikasikan
            ? "Pengumuman berhasil dipublikasikan."
            : "Pengumuman berhasil disimpan sebagai draf.",
    };
  } catch (error) {
    await conn.rollback();
    return {
      success: false,
      message: error instanceof Error ? error.message : "Gagal menyimpan pengumuman.",
    };
  } finally {
    conn.release();
  }
}

export async function publikasikanPengumuman(
  id: number
): Promise<{ success: boolean; message: string }> {
  await requireRole(["admin"]);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return { success: false, message: "ID pengumuman tidak valid." };
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [rows] = await conn.execute<RowDataPacket[]>(
      `SELECT id, judul, isi, target, target_id, kirim_wa, dipublikasi_pada FROM pengumuman WHERE id = ? FOR UPDATE`,
      [id]
    );
    if (!rows.length) {
      await conn.rollback();
      return { success: false, message: "Pengumuman tidak ditemukan." };
    }

    const row = rows[0];
    await conn.execute(
      `UPDATE pengumuman SET dipublikasi_pada = COALESCE(dipublikasi_pada, NOW()) WHERE id = ?`,
      [id]
    );

    let queued = 0;
    if (Number(row.kirim_wa) === 1) {
      queued = await antrikanWaPengumuman(
        conn,
        id,
        String(row.judul),
        String(row.isi),
        row.target,
        row.target_id ? Number(row.target_id) : null
      );
    }

    await conn.commit();
    revalidatePath("/admin/pengumuman");
    revalidatePath("/admin/notifikasi");
    revalidatePath("/santri/pengumuman");

    return {
      success: true,
      message:
        queued > 0
          ? `Pengumuman dipublikasikan & ${queued} notifikasi WA masuk antrian.`
          : "Pengumuman berhasil dipublikasikan.",
    };
  } catch (error) {
    await conn.rollback();
    return {
      success: false,
      message: error instanceof Error ? error.message : "Gagal mempublikasikan pengumuman.",
    };
  } finally {
    conn.release();
  }
}

export async function hapusPengumuman(
  id: number
): Promise<{ success: boolean; message: string }> {
  await requireRole(["admin"]);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return { success: false, message: "ID pengumuman tidak valid." };
  }

  await pool.execute(`DELETE FROM pengumuman WHERE id = ?`, [id]);
  revalidatePath("/admin/pengumuman");
  revalidatePath("/santri/pengumuman");

  return { success: true, message: "Pengumuman berhasil dihapus." };
}

export async function getPengumumanSantri() {
  const user = await requireRole(["santri"]);

  const [santriRows] = await pool.execute<RowDataPacket[]>(
    `SELECT id, kelas_id, kamar_id FROM santri WHERE pengguna_id = ? LIMIT 1`,
    [user.id]
  );

  const santri = santriRows[0];
  const kelasId = santri?.kelas_id ? Number(santri.kelas_id) : -1;
  const kamarId = santri?.kamar_id ? Number(santri.kamar_id) : -1;

  const [rows] = await pool.execute<RowDataPacket[]>(
    `
    SELECT
      p.id,
      p.judul,
      p.isi,
      p.target,
      CASE
        WHEN p.target = 'kelas' THEN kl.nama
        WHEN p.target = 'kamar' THEN CONCAT(COALESCE(CONCAT(km.gedung, ' - '), ''), km.nama_kamar)
        ELSE 'Semua Santri'
      END AS nama_target,
      p.dipublikasi_pada,
      u.nama_lengkap AS nama_pembuat
    FROM pengumuman p
    LEFT JOIN kelas kl ON p.target = 'kelas' AND kl.id = p.target_id
    LEFT JOIN kamar km ON p.target = 'kamar' AND km.id = p.target_id
    LEFT JOIN pengguna u ON u.id = p.dibuat_oleh
    WHERE p.dipublikasi_pada IS NOT NULL
      AND (
        p.target = 'semua'
        OR (p.target = 'kelas' AND p.target_id = ?)
        OR (p.target = 'kamar' AND p.target_id = ?)
      )
    ORDER BY p.dipublikasi_pada DESC
    LIMIT 50
    `,
    [kelasId, kamarId]
  );

  return JSON.parse(JSON.stringify(rows)) as {
    id: number;
    judul: string;
    isi: string;
    target: string;
    nama_target: string;
    dipublikasi_pada: string;
    nama_pembuat: string | null;
  }[];
}
