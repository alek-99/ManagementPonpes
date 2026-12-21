
"use server";

import "server-only";

import pool from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { revalidatePath } from "next/cache";

import {
  ambilTagihanTerkunci,
  validasiAlokasi,
  buatTransaksi,
  type AlokasiPembayaran,
} from "@/lib/keuangan/transaksi-helper";

import {
  buatPembayaranKaseraPay,
} from "@/lib/keuangan/kaserapay";

export async function mulaiPembayaranKaseraPay(
  alokasi: AlokasiPembayaran[]
) {
  const user = await requireRole(["santri"]);

  if (
    !Array.isArray(alokasi) ||
    !alokasi.length ||
    alokasi.length > 50
  ) {
    return {
      success: false,
      message: "Pilihan tagihan tidak valid.",
    };
  }

  const conn = await pool.getConnection();

  let transaksiId: number | null = null;

  try {
    await conn.beginTransaction();

    const [santriRows] = await conn.execute<
      import("mysql2/promise").RowDataPacket[]
    >(
      `
      SELECT
        s.id,
        s.nama_lengkap,
        s.no_hp,
        p.email
      FROM santri s
      INNER JOIN pengguna p ON p.id = s.pengguna_id
      WHERE s.pengguna_id = ?
        AND s.status = 'aktif'
      LIMIT 1
      `,
      [user.id]
    );

    if (!santriRows.length) {
      throw new Error("Data santri tidak ditemukan.");
    }

    const santri = santriRows[0];

    const santriId = Number(santri.id);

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

    const transaksi = await buatTransaksi(conn, {
      santriId,
      metode: "kaserapay",
      totalBayar: total,
      status: "menunggu",
      alokasi,
      catatan: "Menunggu pembayaran KaseraPay.",
    });

    transaksiId = transaksi.id;

    // Commit dahulu agar external request tidak dilakukan
    // ketika database masih menahan row lock.
    await conn.commit();

    const response = await buatPembayaranKaseraPay({
      kode: transaksi.kode,
      total,
      namaSantri: santri.nama_lengkap,
      email: santri.email,
      nomorHp: santri.no_hp,
      deskripsi: `Pembayaran pondok - ${transaksi.kode}`,
    });

    if (!response.id) {
      throw new Error("KaseraPay tidak memberikan ID transaksi.");
    }

    if (
      Number(response.amount) !== total ||
      !response.checkout_url
    ) {
      throw new Error(
        "Respons pembayaran KaseraPay tidak sesuai dengan transaksi."
      );
    }

    const updateConn = await pool.getConnection();

    try {
      await updateConn.beginTransaction();

      await updateConn.execute(
        `
        UPDATE transaksi_pembayaran
        SET
          kaserapay_referensi = ?,
          url_pembayaran = ?,
          biaya_admin = ?,
          kedaluwarsa_pada = ?
        WHERE id = ?
          AND status = 'menunggu'
        `,
        [
          response.id,
          response.checkout_url,
          Number(response.fee ?? 0),
          response.expires_at
            ? new Date(response.expires_at)
            : null,
          transaksi.id,
        ]
      );

      await updateConn.commit();
    } catch (error) {
      await updateConn.rollback();
      throw error;
    } finally {
      updateConn.release();
    }

    revalidatePath("/santri/pembayaran");

    return {
      success: true,
      message: "Tagihan berhasil dibuat. Silakan lanjutkan pembayaran.",
      data: {
        transaksiId: transaksi.id,
        kode: transaksi.kode,
        urlPembayaran: response.checkout_url,
        referensi: response.id,
        nominal: total,
        biayaAdmin: Number(response.fee ?? 0),
        kedaluwarsa: response.expires_at ?? null,
        qrString: response.payment?.qr_string ?? null,
      },
    };
  } catch (error) {
    // Jangan langsung membatalkan transaksi jika request provider
    // mengalami timeout. Bisa saja transaksi sudah dibuat di provider.
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Gagal membuat pembayaran KaseraPay.",
      data: transaksiId
        ? { transaksiId }
        : undefined,
    };
  } finally {
    conn.release();
  }
}
