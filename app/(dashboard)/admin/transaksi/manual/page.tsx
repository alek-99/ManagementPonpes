import "server-only";

import pool from "@/lib/db";
import { requireRole } from "@/lib/auth";
import type { RowDataPacket } from "mysql2/promise";

import TransaksiManualClient from "./TransaksiManual";

export const metadata = {
  title: "Input Transaksi Manual",
};

interface SantriRow extends RowDataPacket {
  id: number;
  nis: string;
  nama_lengkap: string;
}

export default async function TransaksiManualPage() {
  await requireRole(["admin"]);

  const [rows] = await pool.execute<SantriRow[]>(
    `
    SELECT
      id,
      nis,
      nama_lengkap

    FROM santri

    WHERE status = 'aktif'

    ORDER BY nama_lengkap ASC
    `
  );

  const santri = rows.map((item) => ({
    id: Number(item.id),
    nis: String(item.nis),
    nama_lengkap: String(item.nama_lengkap),
  }));

  return (
    <div className="container-fluid py-3">

      <div className="row mb-3">
        <div className="col-12">

          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">

            <div>
              <h3 className="mb-1">
                Input Transaksi Manual
              </h3>

              <p className="text-muted mb-0">
                Catat pembayaran tunai santri dan alokasikan
                pembayaran ke tagihan.
              </p>
            </div>

            <a
              href="/admin/transaksi"
              className="btn btn-outline-secondary"
            >
              <i className="bi bi-arrow-left me-1" />
              Kembali
            </a>

          </div>

        </div>
      </div>

      <TransaksiManualClient santri={santri} />

    </div>
  );
}