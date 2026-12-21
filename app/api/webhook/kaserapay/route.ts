
import "server-only";

import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";

import type {
  RowDataPacket,
  ResultSetHeader,
} from "mysql2/promise";

import { verifikasiSignatureKaseraPay } from "@/lib/keuangan/kaserapay";
import { terapkanPembayaran } from "@/lib/keuangan/transaksi-helper";

// =====================================================
// INTERFACE WEBHOOK
// =====================================================

interface KaseraWebhook {
  id: string;
  type: string;
  livemode?: boolean;
  created_at?: string;

  data: {
    payment_request_id: string;
    external_id: string;
    merchant_ref?: string;
    amount: number;
    fee?: number;
    net?: number;
    currency?: string;
    paid_at?: string;
    status: string;
  };
}

// =====================================================
// RESPONSE HELPER
// =====================================================

function response(
  success: boolean,
  message: string,
  status = 200
) {
  return NextResponse.json(
    { success, message },
    { status }
  );
}

// =====================================================
// VALIDASI PAYLOAD
// =====================================================

function validasiPayload(
  payload: unknown
): payload is KaseraWebhook {
  if (
    !payload ||
    typeof payload !== "object"
  ) {
    return false;
  }

  const event = payload as KaseraWebhook;

  if (
    typeof event.id !== "string" ||
    !event.id.trim() ||
    event.id.length > 100 ||
    typeof event.type !== "string" ||
    !event.type.trim() ||
    !event.data ||
    typeof event.data !== "object"
  ) {
    return false;
  }

  const data = event.data;

  return (
    typeof data.payment_request_id === "string" &&
    data.payment_request_id.length > 0 &&
    data.payment_request_id.length <= 255 &&
    typeof data.external_id === "string" &&
    data.external_id.length > 0 &&
    data.external_id.length <= 100 &&
    Number.isSafeInteger(data.amount) &&
    data.amount > 0 &&
    (
      data.fee === undefined ||
      (
        Number.isSafeInteger(data.fee) &&
        data.fee >= 0
      )
    ) &&
    (
      data.net === undefined ||
      (
        Number.isSafeInteger(data.net) &&
        data.net >= 0
      )
    ) &&
    (
      data.currency === undefined ||
      typeof data.currency === "string"
    ) &&
    typeof data.status === "string"
  );
}

// =====================================================
// POST WEBHOOK
// =====================================================

export async function POST(request: NextRequest) {
  // Batasi ukuran body webhook.
  const contentLength = Number(
    request.headers.get("content-length") ?? 0
  );

  if (
    contentLength > 1024 * 1024
  ) {
    return response(
      false,
      "Ukuran webhook terlalu besar.",
      413
    );
  }

  const rawBody = await request.text();

  if (
    Buffer.byteLength(rawBody, "utf8") >
    1024 * 1024
  ) {
    return response(
      false,
      "Ukuran webhook terlalu besar.",
      413
    );
  }

  // ===================================================
  // VERIFIKASI SIGNATURE
  // ===================================================

  const signature = request.headers.get(
    "kasera-signature-v1"
  );

  if (
    !signature ||
    !verifikasiSignatureKaseraPay(
      rawBody,
      signature
    )
  ) {
    return response(
      false,
      "Signature webhook tidak valid.",
      401
    );
  }

  // ===================================================
  // PARSING JSON
  // ===================================================

  let payload: KaseraWebhook;

  try {
    const parsed: unknown = JSON.parse(rawBody);

    if (!validasiPayload(parsed)) {
      return response(
        false,
        "Struktur webhook tidak valid.",
        400
      );
    }

    payload = parsed;
  } catch {
    return response(
      false,
      "JSON webhook tidak valid.",
      400
    );
  }

  const eventId = payload.id;
  const eventType = payload.type;
  const data = payload.data;

  const conn = await pool.getConnection();

  let transactionStarted = false;

  try {
    await conn.beginTransaction();
    transactionStarted = true;

    // =================================================
    // 1. DAFTARKAN EVENT SECARA IDEMPOTEN
    // =================================================

    await conn.execute<ResultSetHeader>(
      `
      INSERT IGNORE INTO log_webhook_kaserapay (
        event_id,
        transaksi_id,
        referensi,
        muatan,
        tanda_tangan,
        valid,
        status_proses
      )
      VALUES (?, NULL, ?, ?, ?, 0, 'diproses')
      `,
      [
        eventId,
        data.payment_request_id,
        rawBody,
        signature,
      ]
    );

    // Kunci event supaya tidak diproses bersamaan.
    const [logRows] = await conn.execute<
      RowDataPacket[]
    >(
      `
      SELECT
        id,
        status_proses
      FROM log_webhook_kaserapay
      WHERE event_id = ?
      FOR UPDATE
      `,
      [eventId]
    );

    const log = logRows[0];

    if (!log) {
      throw new Error(
        "Gagal membuat log webhook."
      );
    }

    const logId = Number(log.id);

    // Event yang sudah berhasil atau diabaikan
    // tidak perlu diproses ulang.
    if (
      log.status_proses === "diproses" &&
      Number(log.transaksi_id ?? 0) > 0
    ) {
      await conn.commit();
      transactionStarted = false;

      return response(
        true,
        "Webhook sudah pernah diproses."
      );
    }

    if (
      log.status_proses === "diabaikan"
    ) {
      await conn.commit();
      transactionStarted = false;

      return response(
        true,
        "Webhook sudah pernah diterima."
      );
    }

    // =================================================
    // 2. CARI TRANSAKSI LOKAL
    // =================================================

    const [transaksiRows] = await conn.execute<
      RowDataPacket[]
    >(
      `
      SELECT
        id,
        kode_transaksi,
        total_bayar,
        status,
        kaserapay_referensi,
        metode
      FROM transaksi_pembayaran
      WHERE kode_transaksi = ?
      LIMIT 1
      FOR UPDATE
      `,
      [data.external_id]
    );

    const transaksi = transaksiRows[0];

    // =================================================
    // 3. VALIDASI KECOCOKAN TRANSAKSI
    // =================================================

    if (!transaksi) {
      await conn.execute(
        `
        UPDATE log_webhook_kaserapay
        SET
          valid = 0,
          status_proses = 'diabaikan',
          pesan_error = ?
        WHERE id = ?
        `,
        [
          "Transaksi lokal tidak ditemukan.",
          logId,
        ]
      );

      await conn.commit();
      transactionStarted = false;

      return response(
        true,
        "Transaksi lokal tidak ditemukan."
      );
    }

    if (transaksi.metode !== "kaserapay") {
      await conn.execute(
        `
        UPDATE log_webhook_kaserapay
        SET
          transaksi_id = ?,
          valid = 0,
          status_proses = 'diabaikan',
          pesan_error = ?
        WHERE id = ?
        `,
        [
          transaksi.id,
          "Metode pembayaran tidak cocok.",
          logId,
        ]
      );

      await conn.commit();
      transactionStarted = false;

      return response(
        true,
        "Metode pembayaran tidak cocok."
      );
    }

    // Pastikan referensi payment request cocok.
    if (
      transaksi.kaserapay_referensi &&
      transaksi.kaserapay_referensi !==
        data.payment_request_id
    ) {
      await conn.execute(
        `
        UPDATE log_webhook_kaserapay
        SET
          transaksi_id = ?,
          valid = 0,
          status_proses = 'diabaikan',
          pesan_error = ?
        WHERE id = ?
        `,
        [
          transaksi.id,
          "Referensi pembayaran tidak cocok.",
          logId,
        ]
      );

      await conn.commit();
      transactionStarted = false;

      return response(
        true,
        "Referensi pembayaran tidak cocok."
      );
    }

    // Referensi baru boleh disimpan setelah
    // transaksi lokal ditemukan dan metode cocok.
    if (!transaksi.kaserapay_referensi) {
      const [updateReference] =
        await conn.execute<ResultSetHeader>(
          `
          UPDATE transaksi_pembayaran
          SET kaserapay_referensi = ?
          WHERE id = ?
            AND kaserapay_referensi IS NULL
          `,
          [
            data.payment_request_id,
            transaksi.id,
          ]
        );

      if (updateReference.affectedRows !== 1) {
        throw new Error(
          "Gagal menyimpan referensi KaseraPay."
        );
      }
    }

    // =================================================
    // 4. VALIDASI NOMINAL DAN MATA UANG
    // =================================================

    if (
      data.currency &&
      data.currency !== "IDR"
    ) {
      throw new Error(
        "Mata uang pembayaran bukan IDR."
      );
    }

    if (
      Number(transaksi.total_bayar) !==
      data.amount
    ) {
      throw new Error(
        "Nominal webhook berbeda dengan transaksi."
      );
    }

    // =================================================
    // 5. SIMPAN LOG VALID
    // =================================================

    await conn.execute(
      `
      UPDATE log_webhook_kaserapay
      SET
        transaksi_id = ?,
        valid = 1,
        status_proses = 'diproses',
        pesan_error = NULL
      WHERE id = ?
      `,
      [
        transaksi.id,
        logId,
      ]
    );

    // =================================================
    // 6. PEMBAYARAN BERHASIL
    // =================================================

    if (eventType === "payment.paid") {
      if (data.status !== "succeeded") {
        throw new Error(
          "Status pembayaran tidak valid."
        );
      }

      // Jangan menerapkan pembayaran dua kali.
      if (transaksi.status === "berhasil") {
        await conn.commit();
        transactionStarted = false;

        return response(
          true,
          "Transaksi sudah berhasil diproses sebelumnya."
        );
      }

      if (transaksi.status !== "menunggu") {
        throw new Error(
          "Status transaksi tidak lagi menunggu pembayaran. Perlu rekonsiliasi."
        );
      }

      // Simpan biaya admin.
      await conn.execute(
        `
        UPDATE transaksi_pembayaran
        SET biaya_admin = ?
        WHERE id = ?
        `,
        [
          data.fee ?? 0,
          transaksi.id,
        ]
      );

      // Terapkan pembayaran ke tagihan.
      await terapkanPembayaran(
        conn,
        Number(transaksi.id)
      );
    }

    // =================================================
    // 7. PEMBAYARAN KEDALUWARSA
    // =================================================

    else if (eventType === "payment.expired") {
      if (data.status !== "expired") {
        throw new Error(
          "Status expired tidak valid."
        );
      }

      if (transaksi.status === "menunggu") {
        await conn.execute(
          `
          UPDATE transaksi_pembayaran
          SET status = 'kedaluwarsa'
          WHERE id = ?
            AND status = 'menunggu'
          `,
          [transaksi.id]
        );
      }
    }

    // =================================================
    // 8. PEMBAYARAN GAGAL
    // =================================================

    else if (eventType === "payment.failed") {
      if (data.status !== "failed") {
        throw new Error(
          "Status failed tidak valid."
        );
      }

      if (transaksi.status === "menunggu") {
        await conn.execute(
          `
          UPDATE transaksi_pembayaran
          SET status = 'gagal'
          WHERE id = ?
            AND status = 'menunggu'
          `,
          [transaksi.id]
        );
      }
    }

    // =================================================
    // 9. EVENT TIDAK DIKENAL
    // =================================================

    else {
      await conn.execute(
        `
        UPDATE log_webhook_kaserapay
        SET
          valid = 0,
          status_proses = 'diabaikan',
          pesan_error = ?
        WHERE id = ?
        `,
        [
          "Jenis event tidak memerlukan pemrosesan.",
          logId,
        ]
      );

      await conn.commit();
      transactionStarted = false;

      return response(
        true,
        "Event tidak memerlukan pemrosesan."
      );
    }

    // =================================================
    // 10. SELESAIKAN LOG WEBHOOK
    // =================================================

    await conn.execute(
      `
      UPDATE log_webhook_kaserapay
      SET
        status_proses = 'diproses',
        pesan_error = NULL
      WHERE id = ?
      `,
      [logId]
    );

    await conn.commit();
    transactionStarted = false;

    return response(
      true,
      "Webhook berhasil diproses."
    );

  } catch (error) {
    if (transactionStarted) {
      await conn.rollback().catch(() => undefined);
      transactionStarted = false;
    }

    console.error(
      "KASERAPAY WEBHOOK ERROR:",
      error
    );

    // =================================================
    // SIMPAN LOG KEGAGALAN DI LUAR TRANSAKSI UTAMA
    // =================================================

    try {
      await conn.execute(
        `
        INSERT INTO log_webhook_kaserapay (
          event_id,
          transaksi_id,
          referensi,
          muatan,
          tanda_tangan,
          valid,
          status_proses,
          pesan_error
        )
        VALUES (?, NULL, ?, ?, ?, 0, 'gagal', ?)
        ON DUPLICATE KEY UPDATE
          status_proses = 'gagal',
          pesan_error = VALUES(pesan_error)
        `,
        [
          eventId,
          data.payment_request_id,
          rawBody,
          signature,
          error instanceof Error
            ? error.message.slice(0, 500)
            : "Kesalahan pemrosesan webhook.",
        ]
      );
    } catch (logError) {
      console.error(
        "GAGAL MENYIMPAN LOG WEBHOOK:",
        logError
      );
    }

    // HTTP 500 agar provider dapat mencoba
    // mengirim webhook kembali sesuai kebijakan retry.
    return response(
      false,
      "Webhook gagal diproses.",
      500
    );

  } finally {
    conn.release();
  }
}
