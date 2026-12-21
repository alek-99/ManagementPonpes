"use server";

import "server-only";

import pool from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import type { RowDataPacket } from "mysql2/promise";

export interface PengaturanMap {
  nama_pondok: string;
  tanggal_terbit_tagihan: string;
  tanggal_jatuh_tempo: string;
  pengingat_h_minus: string;
  masa_berlaku_pembayaran_jam: string;
  izinkan_bayar_sebagian: string;
  biaya_admin_ditanggung: string;
}

const DEFAULTS: PengaturanMap = {
  nama_pondok: "Pondok Pesantren",
  tanggal_terbit_tagihan: "1",
  tanggal_jatuh_tempo: "10",
  pengingat_h_minus: "3",
  masa_berlaku_pembayaran_jam: "24",
  izinkan_bayar_sebagian: "1",
  biaya_admin_ditanggung: "ponpes",
};

const KETERANGAN: Record<keyof PengaturanMap, string> = {
  nama_pondok: "Nama lembaga di header & kuitansi",
  tanggal_terbit_tagihan: "Tanggal tiap bulan tagihan otomatis dibuat",
  tanggal_jatuh_tempo: "Tanggal jatuh tempo tiap bulan",
  pengingat_h_minus: "Kirim pengingat H-n sebelum jatuh tempo",
  masa_berlaku_pembayaran_jam: "Kedaluwarsa link/VA KaseraPay",
  izinkan_bayar_sebagian: "1 = santri boleh bayar sebagian tagihan (diizinkan)",
  biaya_admin_ditanggung: "Biaya admin KaseraPay ditanggung ponpes",
};

export async function getPengaturan(): Promise<PengaturanMap> {
  await requireRole(["admin", "pimpinan"]);

  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT kunci, nilai FROM pengaturan`
  );

  const map: PengaturanMap = { ...DEFAULTS };
  for (const row of rows) {
    const kunci = String(row.kunci) as keyof PengaturanMap;
    if (kunci in map && row.nilai !== null && row.nilai !== undefined) {
      map[kunci] = String(row.nilai);
    }
  }

  return map;
}

export async function simpanPengaturan(
  formData: FormData
): Promise<{ success: boolean; message: string }> {
  const user = await requireRole(["admin"]);

  try {
    const namaPondok = String(formData.get("nama_pondok") ?? "").trim();
    if (!namaPondok || namaPondok.length > 150) {
      return {
        success: false,
        message: "Nama pondok wajib diisi (maksimal 150 karakter).",
      };
    }

    const tglTerbit = Number(formData.get("tanggal_terbit_tagihan"));
    if (!Number.isSafeInteger(tglTerbit) || tglTerbit < 1 || tglTerbit > 28) {
      return {
        success: false,
        message: "Tanggal terbit tagihan harus antara 1 sampai 28.",
      };
    }

    const tglTempo = Number(formData.get("tanggal_jatuh_tempo"));
    if (!Number.isSafeInteger(tglTempo) || tglTempo < 1 || tglTempo > 28) {
      return {
        success: false,
        message: "Tanggal jatuh tempo harus antara 1 sampai 28.",
      };
    }

    const hMinus = Number(formData.get("pengingat_h_minus"));
    if (!Number.isSafeInteger(hMinus) || hMinus < 0 || hMinus > 14) {
      return {
        success: false,
        message: "Pengingat H-n harus antara 0 sampai 14 hari.",
      };
    }

    const masaBerlaku = Number(formData.get("masa_berlaku_pembayaran_jam"));
    if (!Number.isSafeInteger(masaBerlaku) || masaBerlaku < 1 || masaBerlaku > 168) {
      return {
        success: false,
        message: "Masa berlaku pembayaran harus antara 1 sampai 168 jam.",
      };
    }

    const izinkanSebagian =
      String(formData.get("izinkan_bayar_sebagian") ?? "1") === "1" ? "1" : "0";

    const biayaAdmin =
      String(formData.get("biaya_admin_ditanggung") ?? "ponpes") === "santri"
        ? "santri"
        : "ponpes";

    const nextValues: PengaturanMap = {
      nama_pondok: namaPondok,
      tanggal_terbit_tagihan: String(tglTerbit),
      tanggal_jatuh_tempo: String(tglTempo),
      pengingat_h_minus: String(hMinus),
      masa_berlaku_pembayaran_jam: String(masaBerlaku),
      izinkan_bayar_sebagian: izinkanSebagian,
      biaya_admin_ditanggung: biayaAdmin,
    };

    const oldValues = await getPengaturan();

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      for (const [kunci, nilai] of Object.entries(nextValues) as [
        keyof PengaturanMap,
        string,
      ][]) {
        await conn.execute(
          `
          INSERT INTO pengaturan (kunci, nilai, keterangan)
          VALUES (?, ?, ?)
          ON DUPLICATE KEY UPDATE
            nilai = VALUES(nilai),
            keterangan = COALESCE(keterangan, VALUES(keterangan))
          `,
          [kunci, nilai, KETERANGAN[kunci]]
        );
      }

      await conn.execute(
        `
        INSERT INTO log_aktivitas (pengguna_id, aksi, tabel, data_lama, data_baru)
        VALUES (?, 'ubah', 'pengaturan', ?, ?)
        `,
        [user.id, JSON.stringify(oldValues), JSON.stringify(nextValues)]
      );

      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }

    revalidatePath("/admin/pengaturan");
    revalidatePath("/admin/kuitansi");

    return {
      success: true,
      message: "Pengaturan pondok berhasil disimpan.",
    };
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Gagal menyimpan pengaturan pondok.",
    };
  }
}
