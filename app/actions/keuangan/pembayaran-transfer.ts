
"use server";

import "server-only";

import pool from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import {
  ambilTagihanTerkunci,
  validasiAlokasi,
  buatTransaksi,
  terapkanPembayaran,
  type AlokasiPembayaran,
} from "@/lib/keuangan/transaksi-helper";

import { revalidatePath } from "next/cache";

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "application/pdf",
];

async function simpanBuktiTransfer(
  file: File
): Promise<string> {
  if (!(file instanceof File) || file.size <= 0) {
    throw new Error("Bukti transfer wajib diunggah.");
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

  // Periksa signature dasar file, bukan hanya MIME browser.
  const validSignature =
    (file.type === "image/jpeg" &&
      buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) ||
    (file.type === "image/png" &&
      buffer.subarray(0, 8).equals(
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
      )) ||
    (file.type === "application/pdf" &&
      buffer.subarray(0, 5).toString() === "%PDF-");

  if (!validSignature) {
    throw new Error("Isi file tidak sesuai format yang dipilih.");
  }

  const filename =
    `${randomUUID()}${extensions[file.type]}`;

  const directory = path.join(
    process.cwd(),
    "public",
    "uploads",
    "bukti-transfer"
  );

  await mkdir(directory, { recursive: true });

  await writeFile(
    path.join(directory, filename),
    buffer,
    { flag: "wx" }
  );

  return `/uploads/bukti-transfer/${filename}`;
}

export async function ajukanPembayaranTransfer(formData: FormData) {
  const user = await requireRole(["santri"]);

  const file = formData.get("bukti_transfer");
  const tagihanRaw = formData.get("alokasi");

  if (!(file instanceof File)) {
    return {
      success: false,
      message: "Bukti transfer wajib diunggah.",
    };
  }

  let alokasi: AlokasiPembayaran[];

  try {
    alokasi = JSON.parse(String(tagihanRaw));

    if (
      !Array.isArray(alokasi) ||
      alokasi.some(
        (item) =>
          !Number.isSafeInteger(item.tagihan_id) ||
          !Number.isSafeInteger(item.jumlah_dibayar) ||
          item.tagihan_id <= 0 ||
          item.jumlah_dibayar <= 0
      )
    ) {
      throw new Error("Alokasi pembayaran tidak valid.");
    }
  } catch {
    return {
      success: false,
      message: "Format alokasi pembayaran tidak valid.",
    };
  }

  const conn = await pool.getConnection();

  let buktiPath: string | null = null;

  try {
    await conn.beginTransaction();

    const [santriRows] = await conn.execute<
      import("mysql2/promise").RowDataPacket[]
    >(
      `
      SELECT id
      FROM santri
      WHERE pengguna_id = ?
        AND status = 'aktif'
      LIMIT 1
      `,
      [user.id]
    );

    if (!santriRows.length) {
      throw new Error("Data santri tidak ditemukan.");
    }

    const santriId = Number(santriRows[0].id);

    const tagihan = await ambilTagihanTerkunci(
      conn,
      alokasi.map((item) => item.tagihan_id),
      santriId
    );

    const total = await validasiAlokasi(
      conn,
      tagihan,
      alokasi
    );

    buktiPath = await simpanBuktiTransfer(file);

    const transaksi = await buatTransaksi(conn, {
      santriId,
      metode: "transfer_manual",
      totalBayar: total,
      status: "menunggu",
      buktiTransfer: buktiPath,
      catatan: "Menunggu verifikasi admin.",
      alokasi,
    });

    await conn.commit();

    revalidatePath("/santri/tagihan");
    revalidatePath("/santri/pembayaran");
    revalidatePath("/admin/transaksi");

    return {
      success: true,
      message: "Bukti transfer berhasil dikirim dan menunggu verifikasi.",
      data: {
        transaksiId: transaksi.id,
        kode: transaksi.kode,
      },
    };
  } catch (error) {
    await conn.rollback();

    // Hapus file jika penyimpanan database gagal.
    if (buktiPath) {
      const { unlink } = await import("node:fs/promises");

      await unlink(
        path.join(process.cwd(), "public", buktiPath.replace(/^\//, ""))
      ).catch(() => undefined);
    }

    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Gagal mengirim pembayaran.",
    };
  } finally {
    conn.release();
  }
}

/**
 * Verifikasi pembayaran transfer oleh admin.
 */
export async function verifikasiPembayaranTransfer(
  transaksiId: number,
  keputusan: "terima" | "tolak",
  catatan?: string
) {
  const user = await requireRole(["admin"]);

  if (
    !Number.isSafeInteger(transaksiId) ||
    transaksiId <= 0 ||
    !["terima", "tolak"].includes(keputusan)
  ) {
    return {
      success: false,
      message: "Parameter verifikasi tidak valid.",
    };
  }

  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    const [rows] = await conn.execute<
      import("mysql2/promise").RowDataPacket[]
    >(
      `
      SELECT id, metode, status
      FROM transaksi_pembayaran
      WHERE id = ?
      FOR UPDATE
      `,
      [transaksiId]
    );

    const transaksi = rows[0];

    if (
      !transaksi ||
      transaksi.metode !== "transfer_manual" ||
      transaksi.status !== "menunggu"
    ) {
      throw new Error(
        "Transaksi tidak ditemukan atau sudah diproses."
      );
    }

    if (keputusan === "terima") {
      await terapkanPembayaran(conn, transaksiId);

      await conn.execute(
        `
        UPDATE transaksi_pembayaran
        SET
          dicatat_oleh = ?,
          catatan = ?
        WHERE id = ?
        `,
        [
          user.id,
          catatan?.trim() || "Transfer diverifikasi admin.",
          transaksiId,
        ]
      );
    } else {
      await conn.execute(
        `
        UPDATE transaksi_pembayaran
        SET
          status = 'gagal',
          dicatat_oleh = ?,
          catatan = ?
        WHERE id = ?
          AND status = 'menunggu'
        `,
        [
          user.id,
          catatan?.trim() || "Bukti transfer ditolak admin.",
          transaksiId,
        ]
      );
    }

    await conn.commit();

    revalidatePath("/admin/transaksi");
    revalidatePath("/admin/tagihan");
    revalidatePath("/santri/pembayaran");
    revalidatePath("/santri/tagihan");

    return {
      success: true,
      message:
        keputusan === "terima"
          ? "Pembayaran transfer berhasil diverifikasi."
          : "Pengajuan transfer berhasil ditolak.",
    };
  } catch (error) {
    await conn.rollback();

    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Gagal memproses verifikasi.",
    };
  } finally {
    conn.release();
  }
}
