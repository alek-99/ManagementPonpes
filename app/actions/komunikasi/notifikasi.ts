"use server";

import "server-only";

import pool from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import {
  kirimPesanFonnte,
  normalisasiNomorWa,
  renderTemplatePesan,
} from "@/lib/notifikasi/fonnte";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";

export interface NotifikasiWaItem {
  id: number;
  santri_id: number | null;
  nama_santri: string | null;
  nis: string | null;
  nama_wali: string | null;
  jenis: string;
  nomor_tujuan: string;
  pesan: string;
  status: "antrian" | "terkirim" | "gagal" | "dibatalkan";
  fonnte_id: string | null;
  respons_api: unknown;
  jumlah_percobaan: number;
  dijadwalkan_pada: string | null;
  dikirim_pada: string | null;
  dibuat_pada: string;
}

export async function getNotifikasiAdmin(filters?: {
  pencarian?: string;
  status?: string;
  jenis?: string;
  halaman?: number;
  batas?: number;
}) {
  await requireRole(["admin"]);

  const halaman = Math.max(1, Math.floor(filters?.halaman ?? 1));
  const batas = Math.min(100, Math.max(1, Math.floor(filters?.batas ?? 20)));
  const offset = (halaman - 1) * batas;

  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (filters?.pencarian?.trim()) {
    conditions.push(`(
      nw.nomor_tujuan LIKE ?
      OR nw.pesan LIKE ?
      OR s.nama_lengkap LIKE ?
      OR s.nis LIKE ?
    )`);
    const q = `%${filters.pencarian.trim()}%`;
    params.push(q, q, q, q);
  }

  if (
    filters?.status &&
    ["antrian", "terkirim", "gagal", "dibatalkan"].includes(filters.status)
  ) {
    conditions.push("nw.status = ?");
    params.push(filters.status);
  }

  if (
    filters?.jenis &&
    [
      "tagihan_baru",
      "pengingat_jatuh_tempo",
      "tunggakan",
      "pembayaran_berhasil",
      "pengumuman",
      "lainnya",
    ].includes(filters.jenis)
  ) {
    conditions.push("nw.jenis = ?");
    params.push(filters.jenis);
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const [rows] = await pool.execute<RowDataPacket[]>(
    `
    SELECT
      nw.id,
      nw.santri_id,
      s.nama_lengkap AS nama_santri,
      s.nis,
      ws.nama AS nama_wali,
      nw.jenis,
      nw.nomor_tujuan,
      nw.pesan,
      nw.status,
      nw.fonnte_id,
      nw.respons_api,
      nw.jumlah_percobaan,
      nw.dijadwalkan_pada,
      nw.dikirim_pada,
      nw.dibuat_pada
    FROM notifikasi_wa nw
    LEFT JOIN santri s ON s.id = nw.santri_id
    LEFT JOIN wali_santri ws ON ws.id = nw.wali_santri_id
    ${where}
    ORDER BY nw.dibuat_pada DESC, nw.id DESC
    LIMIT ${batas} OFFSET ${offset}
    `,
    params
  );

  const [countRows] = await pool.execute<RowDataPacket[]>(
    `
    SELECT COUNT(*) AS total
    FROM notifikasi_wa nw
    LEFT JOIN santri s ON s.id = nw.santri_id
    ${where}
    `,
    params
  );

  const [statRows] = await pool.execute<RowDataPacket[]>(`
    SELECT
      SUM(status = 'antrian') AS antrian,
      SUM(status = 'terkirim') AS terkirim,
      SUM(status = 'gagal') AS gagal,
      SUM(status = 'dibatalkan') AS dibatalkan
    FROM notifikasi_wa
  `);

  const total = Number(countRows[0]?.total ?? 0);
  const st = statRows[0] ?? {};

  return {
    data: JSON.parse(JSON.stringify(rows)) as NotifikasiWaItem[],
    total,
    halaman,
    batas,
    totalHalaman: Math.max(1, Math.ceil(total / batas)),
    statistik: {
      antrian: Number(st.antrian ?? 0),
      terkirim: Number(st.terkirim ?? 0),
      gagal: Number(st.gagal ?? 0),
      dibatalkan: Number(st.dibatalkan ?? 0),
    },
  };
}

export async function getSantriWaliOptions() {
  await requireRole(["admin"]);

  const [rows] = await pool.execute<RowDataPacket[]>(`
    SELECT
      ws.id AS wali_id,
      ws.santri_id,
      ws.nama AS nama_wali,
      ws.hubungan,
      ws.no_whatsapp,
      s.nama_lengkap AS nama_santri,
      s.nis
    FROM wali_santri ws
    INNER JOIN santri s ON s.id = ws.santri_id
    WHERE s.status = 'aktif'
    ORDER BY s.nama_lengkap ASC, ws.id ASC
  `);

  return JSON.parse(JSON.stringify(rows)) as {
    wali_id: number;
    santri_id: number;
    nama_wali: string;
    hubungan: string;
    no_whatsapp: string;
    nama_santri: string;
    nis: string;
  }[];
}

export async function kirimPesanManual(
  formData: FormData
): Promise<{ success: boolean; message: string }> {
  await requireRole(["admin"]);

  try {
    const waliIdRaw = Number(formData.get("wali_santri_id"));
    const nomorCustom = String(formData.get("nomor_tujuan") ?? "").trim();
    const templateIdRaw = Number(formData.get("template_id"));
    const pesanInput = String(formData.get("pesan") ?? "").trim();
    const kirimLangsung = String(formData.get("kirim_langsung") ?? "1") === "1";

    let santriId: number | null = null;
    let waliId: number | null = null;
    let namaSantri = "";
    let nomorTujuan = normalisasiNomorWa(nomorCustom);

    if (Number.isSafeInteger(waliIdRaw) && waliIdRaw > 0) {
      const [waliRows] = await pool.execute<RowDataPacket[]>(
        `
        SELECT ws.id, ws.santri_id, ws.no_whatsapp, s.nama_lengkap
        FROM wali_santri ws
        INNER JOIN santri s ON s.id = ws.santri_id
        WHERE ws.id = ?
        LIMIT 1
        `,
        [waliIdRaw]
      );
      if (waliRows.length) {
        waliId = Number(waliRows[0].id);
        santriId = Number(waliRows[0].santri_id);
        namaSantri = String(waliRows[0].nama_lengkap);
        nomorTujuan = normalisasiNomorWa(String(waliRows[0].no_whatsapp));
      }
    }

    if (!nomorTujuan || nomorTujuan.length < 9) {
      return { success: false, message: "Nomor WhatsApp tujuan tidak valid." };
    }
    if (!pesanInput) {
      return { success: false, message: "Isi pesan wajib diisi." };
    }

    const templateId =
      Number.isSafeInteger(templateIdRaw) && templateIdRaw > 0
        ? templateIdRaw
        : null;

    const pesanFinal = namaSantri
      ? renderTemplatePesan(pesanInput, { nama_santri: namaSantri })
      : pesanInput;

    const [res] = await pool.execute<ResultSetHeader>(
      `
      INSERT INTO notifikasi_wa (
        santri_id, wali_santri_id, template_id, jenis, nomor_tujuan, pesan, status, dijadwalkan_pada
      )
      VALUES (?, ?, ?, 'lainnya', ?, ?, 'antrian', NOW())
      `,
      [santriId, waliId, templateId, nomorTujuan, pesanFinal]
    );

    if (kirimLangsung) {
      const sendRes = await kirimPesanFonnte(nomorTujuan, pesanFinal);
      await pool.execute(
        `
        UPDATE notifikasi_wa
        SET
          status = ?,
          fonnte_id = ?,
          respons_api = ?,
          jumlah_percobaan = jumlah_percobaan + 1,
          dikirim_pada = IF(? = 1, NOW(), dikirim_pada)
        WHERE id = ?
        `,
        [
          sendRes.success ? "terkirim" : "gagal",
          sendRes.fonnteId,
          JSON.stringify(sendRes.raw ?? { message: sendRes.message }),
          sendRes.success ? 1 : 0,
          res.insertId,
        ]
      );

      revalidatePath("/admin/notifikasi");
      return {
        success: sendRes.success,
        message: sendRes.success
          ? "Pesan berhasil dikirim via Fonnte."
          : `Masuk log gagal: ${sendRes.message}`,
      };
    }

    revalidatePath("/admin/notifikasi");
    return { success: true, message: "Pesan berhasil dimasukkan ke antrian WA." };
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : "Gagal memproses pesan.",
    };
  }
}

export async function kirimUlangNotifikasi(
  id: number
): Promise<{ success: boolean; message: string }> {
  await requireRole(["admin"]);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return { success: false, message: "ID notifikasi tidak valid." };
  }

  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT id, nomor_tujuan, pesan, status FROM notifikasi_wa WHERE id = ? LIMIT 1`,
    [id]
  );

  if (!rows.length) {
    return { success: false, message: "Notifikasi tidak ditemukan." };
  }

  const row = rows[0];
  if (row.status === "terkirim") {
    return { success: false, message: "Notifikasi ini sudah terkirim." };
  }

  const sendRes = await kirimPesanFonnte(
    String(row.nomor_tujuan),
    String(row.pesan)
  );

  await pool.execute(
    `
    UPDATE notifikasi_wa
    SET
      status = ?,
      fonnte_id = COALESCE(?, fonnte_id),
      respons_api = ?,
      jumlah_percobaan = jumlah_percobaan + 1,
      dikirim_pada = IF(? = 1, NOW(), dikirim_pada)
    WHERE id = ?
    `,
    [
      sendRes.success ? "terkirim" : "gagal",
      sendRes.fonnteId,
      JSON.stringify(sendRes.raw ?? { message: sendRes.message }),
      sendRes.success ? 1 : 0,
      id,
    ]
  );

  revalidatePath("/admin/notifikasi");
  return {
    success: sendRes.success,
    message: sendRes.success
      ? "Notifikasi berhasil dikirim ulang."
      : `Gagal mengirim ulang: ${sendRes.message}`,
  };
}

export async function prosesAntrianWa(
  batas = 10
): Promise<{ success: boolean; message: string }> {
  await requireRole(["admin"]);

  const limit = Math.min(30, Math.max(1, Math.floor(batas)));

  const [rows] = await pool.execute<RowDataPacket[]>(
    `
    SELECT id, nomor_tujuan, pesan
    FROM notifikasi_wa
    WHERE status = 'antrian'
      AND jumlah_percobaan < 3
      AND (dijadwalkan_pada IS NULL OR dijadwalkan_pada <= NOW())
    ORDER BY id ASC
    LIMIT ${limit}
    `
  );

  if (!rows.length) {
    return { success: true, message: "Tidak ada antrian WA yang siap dikirim." };
  }

  let sukses = 0;
  let gagal = 0;

  for (let i = 0; i < rows.length; i++) {
    const item = rows[i];
    const sendRes = await kirimPesanFonnte(
      String(item.nomor_tujuan),
      String(item.pesan)
    );

    await pool.execute(
      `
      UPDATE notifikasi_wa
      SET
        status = ?,
        fonnte_id = COALESCE(?, fonnte_id),
        respons_api = ?,
        jumlah_percobaan = jumlah_percobaan + 1,
        dikirim_pada = IF(? = 1, NOW(), dikirim_pada)
      WHERE id = ?
      `,
      [
        sendRes.success ? "terkirim" : "gagal",
        sendRes.fonnteId,
        JSON.stringify(sendRes.raw ?? { message: sendRes.message }),
        sendRes.success ? 1 : 0,
        item.id,
      ]
    );

    if (sendRes.success) sukses++;
    else gagal++;

    // Jeda singkat antar pesan agar tidak terkena pembatasan rate limit WA
    if (i < rows.length - 1) {
      await new Promise((resolve) => setTimeout(resolve, 350));
    }
  }

  revalidatePath("/admin/notifikasi");
  return {
    success: true,
    message: `Diproses ${rows.length} antrian: ${sukses} terkirim, ${gagal} gagal.`,
  };
}

export async function batalkanNotifikasi(
  id: number
): Promise<{ success: boolean; message: string }> {
  await requireRole(["admin"]);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return { success: false, message: "ID notifikasi tidak valid." };
  }

  await pool.execute(
    `UPDATE notifikasi_wa SET status = 'dibatalkan' WHERE id = ? AND status IN ('antrian', 'gagal')`,
    [id]
  );

  revalidatePath("/admin/notifikasi");
  return { success: true, message: "Notifikasi dibatalkan." };
}

export async function getNotifikasiSantri() {
  const user = await requireRole(["santri"]);

  const [santriRows] = await pool.execute<RowDataPacket[]>(
    `SELECT id FROM santri WHERE pengguna_id = ? LIMIT 1`,
    [user.id]
  );

  if (!santriRows.length) {
    return [];
  }

  const santriId = Number(santriRows[0].id);

  const [rows] = await pool.execute<RowDataPacket[]>(
    `
    SELECT
      id,
      jenis,
      pesan,
      status,
      dikirim_pada,
      dibuat_pada
    FROM notifikasi_wa
    WHERE santri_id = ?
      AND status <> 'dibatalkan'
    ORDER BY dibuat_pada DESC
    LIMIT 50
    `,
    [santriId]
  );

  return JSON.parse(JSON.stringify(rows)) as {
    id: number;
    jenis: string;
    pesan: string;
    status: string;
    dikirim_pada: string | null;
    dibuat_pada: string;
  }[];
}
