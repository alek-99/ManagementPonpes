
"use server";

import "server-only";

import pool from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { randomUUID } from "node:crypto";
import {
  mkdir,
  writeFile,
  unlink,
} from "node:fs/promises";
import path from "node:path";

import {
  ambilTagihanTerkunci,
  validasiAlokasi,
  buatTransaksi,
  terapkanPembayaran,
  type AlokasiPembayaran,
} from "@/lib/keuangan/transaksi-helper";

import { revalidatePath } from "next/cache";

import type {
  RowDataPacket,
  PoolConnection,
} from "mysql2/promise";

// =====================================================
// KONFIGURASI FILE
// =====================================================

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "application/pdf",
] as const;

const STORAGE_DIRECTORY = path.join(
  process.cwd(),
  "storage",
  "app",
  "private",
  "bukti-transfer"
);

// =====================================================
// HELPER PENYIMPANAN BUKTI TRANSFER
// =====================================================

async function simpanBuktiTransfer(
  file: File
): Promise<string> {
  if (!(file instanceof File) || file.size <= 0) {
    throw new Error("Bukti transfer wajib diunggah.");
  }

  if (file.size > MAX_FILE_SIZE) {
    throw new Error("Ukuran bukti maksimal 5 MB.");
  }

  if (
    !ALLOWED_TYPES.includes(
      file.type as (typeof ALLOWED_TYPES)[number]
    )
  ) {
    throw new Error(
      "Format bukti harus JPG, PNG, atau PDF."
    );
  }

  const extensions: Record<string, string> = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "application/pdf": ".pdf",
  };

  const buffer = Buffer.from(
    await file.arrayBuffer()
  );

  // Validasi signature file.
  const validSignature =
    (
      file.type === "image/jpeg" &&
      buffer.subarray(0, 3).equals(
        Buffer.from([0xff, 0xd8, 0xff])
      )
    ) ||
    (
      file.type === "image/png" &&
      buffer.subarray(0, 8).equals(
        Buffer.from([
          137, 80, 78, 71, 13, 10, 26, 10,
        ])
      )
    ) ||
    (
      file.type === "application/pdf" &&
      buffer.subarray(0, 5).toString() === "%PDF-"
    );

  if (!validSignature) {
    throw new Error(
      "Isi file tidak sesuai format yang dipilih."
    );
  }

  const filename =
    `${randomUUID()}${extensions[file.type]}`;

  await mkdir(STORAGE_DIRECTORY, {
    recursive: true,
  });

  await writeFile(
    path.join(STORAGE_DIRECTORY, filename),
    buffer,
    {
      flag: "wx",
      mode: 0o600,
    }
  );

  // Simpan nama file saja ke database.
  return filename;
}

// =====================================================
// HELPER MENGHAPUS BUKTI TRANSFER
// =====================================================

async function hapusBuktiTransfer(
  filename: string
): Promise<void> {
  // Pastikan hanya nama file yang dapat digunakan.
  if (
    !filename ||
    path.basename(filename) !== filename
  ) {
    return;
  }

  await unlink(
    path.join(STORAGE_DIRECTORY, filename)
  ).catch(() => undefined);
}

// =====================================================
// HELPER INVALIDASI CACHE
// =====================================================

function refreshHalamanPembayaran() {
  revalidatePath("/santri/tagihan");
  revalidatePath("/santri/pembayaran");
  revalidatePath("/admin/transaksi");
  revalidatePath("/admin/tagihan");
}

// =====================================================
// SANTRI MENGAJUKAN PEMBAYARAN TRANSFER
// =====================================================

export async function ajukanPembayaranTransfer(
  formData: FormData
) {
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
      alokasi.length === 0 ||
      alokasi.some(
        (item) =>
          !item ||
          !Number.isSafeInteger(item.tagihan_id) ||
          !Number.isSafeInteger(item.jumlah_dibayar) ||
          item.tagihan_id <= 0 ||
          item.jumlah_dibayar <= 0
      )
    ) {
      throw new Error();
    }

    // Cegah tagihan yang sama dikirim berulang.
    const tagihanIds = alokasi.map(
      (item) => item.tagihan_id
    );

    if (
      new Set(tagihanIds).size !== tagihanIds.length
    ) {
      throw new Error();
    }
  } catch {
    return {
      success: false,
      message: "Format alokasi pembayaran tidak valid.",
    };
  }

  const conn = await pool.getConnection();

  let buktiPath: string | null = null;
  let transactionStarted = false;

  try {
    await conn.beginTransaction();
    transactionStarted = true;

    // Ambil data santri berdasarkan akun login.
    const [santriRows] = await conn.execute<
      RowDataPacket[]
    >(
      `
      SELECT id
      FROM santri
      WHERE pengguna_id = ?
        AND status = 'aktif'
      LIMIT 1
      FOR UPDATE
      `,
      [user.id]
    );

    if (!santriRows.length) {
      throw new Error(
        "Data santri tidak ditemukan atau tidak aktif."
      );
    }

    const santriId = Number(santriRows[0].id);

    // Ambil tagihan dengan row lock.
    const tagihan = await ambilTagihanTerkunci(
      conn,
      alokasi.map((item) => item.tagihan_id),
      santriId
    );

    // Validasi nominal berdasarkan data database.
    const total = await validasiAlokasi(
      conn,
      tagihan,
      alokasi
    );

    if (!Number.isSafeInteger(total) || total <= 0) {
      throw new Error(
        "Total pembayaran tidak valid."
      );
    }

    // Simpan bukti transfer ke storage privat.
    buktiPath = await simpanBuktiTransfer(file);

    // Buat transaksi menunggu verifikasi.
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
    transactionStarted = false;

    refreshHalamanPembayaran();

    return {
      success: true,
      message:
        "Bukti transfer berhasil dikirim dan menunggu verifikasi.",
      data: {
        transaksiId: transaksi.id,
        kode: transaksi.kode,
      },
    };
  } catch (error) {
    if (transactionStarted) {
      await conn.rollback().catch(() => undefined);
    }

    // Hapus file jika transaksi database gagal.
    if (buktiPath) {
      await hapusBuktiTransfer(buktiPath);
    }

    console.error(
      "AJUKAN PEMBAYARAN TRANSFER:",
      error
    );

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

// =====================================================
// ADMIN VERIFIKASI PEMBAYARAN TRANSFER
// =====================================================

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

  const catatanBersih =
    typeof catatan === "string"
      ? catatan.trim().slice(0, 500)
      : "";

  const conn = await pool.getConnection();

  let transactionStarted = false;

  try {
    await conn.beginTransaction();
    transactionStarted = true;

    // Kunci transaksi agar tidak diverifikasi bersamaan.
    const [rows] = await conn.execute<
      RowDataPacket[]
    >(
      `
      SELECT
        id,
        metode,
        status,
        total_bayar
      FROM transaksi_pembayaran
      WHERE id = ?
      FOR UPDATE
      `,
      [transaksiId]
    );

    const transaksi = rows[0];

    if (!transaksi) {
      throw new Error(
        "Transaksi pembayaran tidak ditemukan."
      );
    }

    if (
      transaksi.metode !== "transfer_manual" ||
      transaksi.status !== "menunggu"
    ) {
      throw new Error(
        "Transaksi tidak ditemukan atau sudah diproses."
      );
    }

    if (keputusan === "terima") {
      // Terapkan pembayaran dan ubah status transaksi.
      await terapkanPembayaran(
        conn,
        transaksiId
      );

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
          catatanBersih ||
            "Transfer diverifikasi admin.",
          transaksiId,
        ]
      );
    } else {
      // Tolak pengajuan transfer.
      const [result] = await conn.execute(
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
          catatanBersih ||
            "Bukti transfer ditolak admin.",
          transaksiId,
        ]
      );

      if (
        (result as { affectedRows: number })
          .affectedRows !== 1
      ) {
        throw new Error(
          "Gagal memperbarui status transaksi."
        );
      }
    }

    await conn.commit();
    transactionStarted = false;

    refreshHalamanPembayaran();

    return {
      success: true,
      message:
        keputusan === "terima"
          ? "Pembayaran transfer berhasil diverifikasi."
          : "Pengajuan transfer berhasil ditolak.",
    };
  } catch (error) {
    if (transactionStarted) {
      await conn.rollback().catch(() => undefined);
    }

    console.error(
      "VERIFIKASI PEMBAYARAN TRANSFER:",
      error
    );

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
