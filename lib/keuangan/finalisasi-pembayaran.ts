import "server-only";

import type {
    PoolConnection,
    RowDataPacket,
} from "mysql2/promise";

import { randomBytes } from "node:crypto";

interface TransaksiRow extends RowDataPacket {
    id: number;
    total_bayar: string | number;
    status: string;
    metode: string;
}

interface DetailRow extends RowDataPacket {
    tagihan_id: number;
    jumlah_dibayar: string | number;
    sisa_tagihan: string | number;
    total_tagihan: string | number;
    status_tagihan: string;
}

interface FinalisasiOptions {
    paidAt?: string | null;
    fee?: number | null;
    feeBearer?: string | null;
}

/**
 * Konversi DECIMAL MySQL menjadi sen (2 angka desimal).
 * Menghindari perbandingan uang menggunakan floating point.
 */
function toCents(value: string | number): number {
    const text = String(value);

    if (!/^\d+(\.\d{1,2})?$/.test(text)) {
        throw new Error(`Nominal database tidak valid: ${text}`);
    }

    const [whole, fraction = ""] = text.split(".");
    const cents =
        Number(whole) * 100 +
        Number((fraction + "00").slice(0, 2));

    if (!Number.isSafeInteger(cents)) {
        throw new Error("Nominal melebihi batas angka aman.");
    }

    return cents;
}

function centsToDecimal(cents: number): string {
    const whole = Math.floor(cents / 100);
    const fraction = String(cents % 100).padStart(2, "0");

    return `${whole}.${fraction}`;
}

function makeReceiptNumber(transactionId: number): string {
    const date = new Date();
    const dateText = [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0"),
    ].join("");

    return `KWT-${dateText}-${String(transactionId).padStart(8, "0")}-${randomBytes(2).toString("hex").toUpperCase()}`;
}

export async function finalizePembayaran(
    connection: PoolConnection,
    transactionId: number,
    options: FinalisasiOptions = {},
): Promise<void> {
    const [transactions] = await connection.execute<TransaksiRow[]>(
        `SELECT id, total_bayar, status, metode
         FROM transaksi_pembayaran
         WHERE id = ?
         FOR UPDATE`,
        [transactionId],
    );

    const transaksi = transactions[0];

    if (!transaksi) {
        throw new Error("Transaksi pembayaran tidak ditemukan.");
    }

    // Webhook bisa dikirim berulang. Jangan alokasikan pembayaran lagi.
    if (transaksi.status === "berhasil") {
        return;
    }

    if (transaksi.metode !== "kaserapay") {
        throw new Error("Metode transaksi bukan Kasera Pay.");
    }

    if (transaksi.status !== "menunggu") {
        throw new Error(
            `Transaksi tidak dapat difinalisasi dari status ${transaksi.status}.`,
        );
    }

    const [details] = await connection.execute<DetailRow[]>(
        `SELECT
            dt.tagihan_id,
            dt.jumlah_dibayar,
            t.sisa_tagihan,
            t.total_tagihan,
            t.status AS status_tagihan
         FROM detail_transaksi dt
         INNER JOIN tagihan t ON t.id = dt.tagihan_id
         WHERE dt.transaksi_id = ?
         ORDER BY dt.tagihan_id ASC
         FOR UPDATE`,
        [transactionId],
    );

    if (details.length === 0) {
        throw new Error("Detail transaksi pembayaran tidak ditemukan.");
    }

    const totalBayar = toCents(transaksi.total_bayar);

    const totalDetail = details.reduce(
        (sum, detail) => sum + toCents(detail.jumlah_dibayar),
        0,
    );

    if (totalDetail !== totalBayar) {
        throw new Error(
            "Total detail pembayaran tidak sama dengan total transaksi.",
        );
    }

    for (const detail of details) {
        const jumlah = toCents(detail.jumlah_dibayar);
        const sisa = toCents(detail.sisa_tagihan);

        if (detail.status_tagihan === "dibatalkan") {
            throw new Error(
                `Tagihan ${detail.tagihan_id} sudah dibatalkan.`,
            );
        }

        if (jumlah <= 0 || jumlah > sisa) {
            throw new Error(
                `Nominal pembayaran tagihan ${detail.tagihan_id} tidak valid atau melebihi sisa tagihan.`,
            );
        }

        const sisaSetelahBayar = sisa - jumlah;

        const statusBaru =
            sisaSetelahBayar === 0 ? "lunas" : "sebagian";

        const [result] = await connection.execute(
            `UPDATE tagihan
             SET
                total_dibayar = total_dibayar + ?,
                status = ?
             WHERE id = ?
               AND status <> 'dibatalkan'
               AND sisa_tagihan >= ?`,
            [
                centsToDecimal(jumlah),
                statusBaru,
                detail.tagihan_id,
                centsToDecimal(jumlah),
            ],
        );

        const affectedRows = (
            result as { affectedRows?: number }
        ).affectedRows;

        if (affectedRows !== 1) {
            throw new Error(
                `Gagal memperbarui tagihan ${detail.tagihan_id}.`,
            );
        }
    }

    // Biaya admin hanya dicatat sebagai beban pondok bila
    // Kasera menyatakan fee_bearer = merchant.
    const biayaAdmin =
        options.feeBearer === "merchant" &&
        Number.isSafeInteger(options.fee) &&
        Number(options.fee) >= 0
            ? Number(options.fee)
            : 0;

    const paidAt = options.paidAt
        ? new Date(options.paidAt)
        : new Date();

    if (Number.isNaN(paidAt.getTime())) {
        throw new Error("Waktu pembayaran dari webhook tidak valid.");
    }

    await connection.execute(
        `UPDATE transaksi_pembayaran
         SET
            status = 'berhasil',
            biaya_admin = ?,
            dibayar_pada = ?
         WHERE id = ?
           AND status = 'menunggu'`,
        [
            biayaAdmin.toFixed(2),
            paidAt,
            transactionId,
        ],
    );

    const nomorKuitansi = makeReceiptNumber(transactionId);

    await connection.execute(
        `INSERT INTO kuitansi
            (transaksi_id, nomor_kuitansi, diterbitkan_pada)
         VALUES (?, ?, NOW())`,
        [transactionId, nomorKuitansi],
    );
}