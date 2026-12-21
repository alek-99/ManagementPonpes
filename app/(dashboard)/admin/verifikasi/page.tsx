import Link from "next/link";
import pool from "@/lib/db";
import { requireRole } from "@/lib/auth";
import VerifikasiClient from "@/components/keuangan/VerifikasiClient";
import type { RowDataPacket } from "mysql2/promise";

export const metadata = {
  title: "Verifikasi Transfer Manual",
};

export default async function VerifikasiPage() {
  await requireRole(["admin"]);

  const [rows] = await pool.execute<RowDataPacket[]>(
    `
    SELECT
      tp.id,
      tp.kode_transaksi,
      s.nama_lengkap AS nama_santri,
      s.nis,
      tp.total_bayar,
      tp.bukti_transfer,
      tp.dibuat_pada,
      tp.catatan
    FROM transaksi_pembayaran tp
    INNER JOIN santri s ON s.id = tp.santri_id
    WHERE tp.metode = 'transfer_manual'
      AND tp.status = 'menunggu'
    ORDER BY tp.dibuat_pada ASC
    `
  );

  return (
    <div className="container-fluid py-3">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
        <div>
          <h3 className="fw-bold mb-1">Verifikasi Transfer Manual</h3>
          <p className="text-secondary mb-0">
            Periksa dan setujui bukti transfer manual dari santri.
          </p>
        </div>

        <Link href="/admin/transaksi" className="btn btn-outline-secondary">
          <i className="bi bi-arrow-left me-1" />
          Kembali ke Transaksi
        </Link>
      </div>

      <VerifikasiClient data={JSON.parse(JSON.stringify(rows))} />
    </div>
  );
}
