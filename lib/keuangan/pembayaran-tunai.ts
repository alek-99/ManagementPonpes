
"use server";

import "server-only";

import pool from "@/lib/db";
import { requireRole } from "@/lib/auth";
import type { ResultSetHeader } from "mysql2/promise";

import {
  ambilTagihanTerkunci,
  validasiAlokasi,
  buatTransaksi,
  terapkanPembayaran,
  type AlokasiPembayaran,
} from "@/lib/keuangan/transaksi-helper";

import { revalidatePath } from "next/cache";

interface ActionResult {
  success: boolean;
  message: string;
  data?: {
    transaksiId: number;
    kode: string;
  };
}

export async function catatPembayaranTunai(input: {
  santriId: number;
  alokasi: AlokasiPembayaran[];
  catatan?: string;
}): Promise<ActionResult> {
  const user = await requireRole(["admin"]);

  if (
    !Number.isSafeInteger(input.santriId) ||
    input.santriId <= 0 ||
    !Array.isArray(input.alokasi)
  ) {
    return {
      success: false,
      message: "Data pembayaran tidak valid.",
    };
  }

  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    const ids = input.alokasi.map((item) => item.tagihan_id);

    const tagihan = await ambilTagihanTerkunci(
      conn,
      ids,
      input.santriId
    );

    const total = await validasiAlokasi(
      conn,
      tagihan,
      input.alokasi
    );

    const transaksi = await buatTransaksi(conn, {
      santriId: input.santriId,
      metode: "tunai",
      totalBayar: total,
      status: "menunggu",
      dicatatOleh: user.id,
      catatan: input.catatan?.trim() || null,
      alokasi: input.alokasi,
    });

    await terapkanPembayaran(conn, transaksi.id);

    await conn.commit();

    revalidatePath("/admin/transaksi");
    revalidatePath("/admin/tagihan");
    revalidatePath("/pimpinan/transaksi");
    revalidatePath("/santri/tagihan");

    return {
      success: true,
      message: "Pembayaran tunai berhasil dicatat.",
      data: {
        transaksiId: transaksi.id,
        kode: transaksi.kode,
      },
    };
  } catch (error) {
    await conn.rollback();

    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Gagal mencatat pembayaran tunai.",
    };
  } finally {
    conn.release();
  }
}
