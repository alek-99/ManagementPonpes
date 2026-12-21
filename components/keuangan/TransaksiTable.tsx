
"use client";

import Link from "next/link";
import { useState } from "react";

interface Transaksi {
  id: number;
  kode_transaksi: string;
  nis: string;
  nama_santri: string;
  metode: string;
  total_bayar: number | string;
  biaya_admin: number | string;
  status: string;
  dibayar_pada: string | Date | null;
  dibuat_pada: string | Date;
  nomor_kuitansi?: string | null;
}

interface Props {
  data: Transaksi[];
  total: number;
  halaman: number;
  totalHalaman: number;
  role: "admin" | "pimpinan";
}

const statusConfig: Record<string, string> = {
  menunggu: "warning text-dark",
  berhasil: "success",
  gagal: "danger",
  kedaluwarsa: "secondary",
  dibatalkan: "dark",
};

const metodeLabel: Record<string, string> = {
  kaserapay: "KaseraPay",
  tunai: "Tunai",
  transfer_manual: "Transfer Manual",
};

function rupiah(value: number | string) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}

function formatTanggal(value: string | Date | null) {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "-";

  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeZone: "Asia/Jakarta",
  }).format(date);
}

export default function TransaksiTable({
  data,
  total,
  halaman,
  totalHalaman,
  role,
}: Props) {
  const [keyword, setKeyword] = useState("");

  const filtered = data.filter((item) => {
    const q = keyword.trim().toLowerCase();

    if (!q) return true;

    return [
      item.kode_transaksi,
      item.nama_santri,
      item.nis,
    ].some((value) =>
      String(value ?? "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="card border-0 shadow-sm">
      <div className="card-header bg-white py-3">
        <div className="row align-items-center g-3">
          <div className="col-lg-6">
            <h5 className="fw-bold mb-1">Transaksi Pembayaran</h5>
            <p className="text-secondary small mb-0">
              Riwayat pembayaran seluruh santri.
            </p>
          </div>

          <div className="col-lg-6">
            <div className="d-flex flex-wrap gap-2 justify-content-lg-end">
              <div className="input-group" style={{ maxWidth: 280 }}>
                <span className="input-group-text bg-white">
                  <i className="bi bi-search" />
                </span>
                <input
                  className="form-control"
                  placeholder="Cari transaksi atau santri..."
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                />
              </div>

              {role === "admin" && (
                <Link
                  href="/admin/verifikasi"
                  className="btn btn-outline-primary"
                >
                  <i className="bi bi-shield-check me-1" />
                  Verifikasi
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="table-responsive">
        <table className="table table-hover align-middle mb-0">
          <thead className="table-light">
            <tr>
              <th className="ps-3">Transaksi</th>
              <th>Santri</th>
              <th>Metode</th>
              <th>Nominal</th>
              <th>Status</th>
              <th>Tanggal</th>
              <th className="text-end pe-3">Aksi</th>
            </tr>
          </thead>

          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-center py-5">
                  <i className="bi bi-inbox fs-1 text-secondary d-block mb-2" />
                  <span className="text-secondary">
                    Tidak ada transaksi ditemukan.
                  </span>
                </td>
              </tr>
            ) : (
              filtered.map((item) => (
                <tr key={item.id}>
                  <td className="ps-3">
                    <div className="fw-semibold">
                      {item.kode_transaksi}
                    </div>
                    <small className="text-secondary">
                      ID #{item.id}
                    </small>
                  </td>

                  <td>
                    <div className="fw-semibold">
                      {item.nama_santri}
                    </div>
                    <small className="text-secondary">
                      NIS: {item.nis}
                    </small>
                  </td>

                  <td>
                    <span className="badge bg-light text-dark border">
                      {metodeLabel[item.metode] ?? item.metode}
                    </span>
                  </td>

                  <td className="fw-semibold">
                    {rupiah(item.total_bayar)}
                  </td>

                  <td>
                    <span
                      className={`badge bg-${statusConfig[item.status] ?? "secondary"}`}
                    >
                      {item.status.replaceAll("_", " ")}
                    </span>
                  </td>

                  <td className="small">
                    {formatTanggal(
                      item.dibayar_pada ?? item.dibuat_pada
                    )}
                  </td>

                  <td className="text-end pe-3">
                    <Link
                      href={
                        role === "admin"
                          ? `/admin/transaksi/${item.id}`
                          : `/pimpinan/keuangan/transaksi/${item.id}`
                      }
                      className="btn btn-sm btn-outline-primary"
                      title="Lihat detail"
                    >
                      <i className="bi bi-eye me-1" />
                      Detail
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="card-footer bg-white d-flex flex-wrap justify-content-between align-items-center gap-2">
        <small className="text-secondary">
          Menampilkan {filtered.length} dari {total} transaksi pada halaman ini
        </small>

        <div className="btn-group btn-group-sm">
          <Link
            href={`?halaman=${Math.max(1, halaman - 1)}`}
            className={`btn btn-outline-secondary ${halaman <= 1 ? "disabled" : ""}`}
          >
            Sebelumnya
          </Link>
          <span className="btn btn-light border">
            {halaman} / {Math.max(totalHalaman, 1)}
          </span>
          <Link
            href={`?halaman=${Math.min(totalHalaman, halaman + 1)}`}
            className={`btn btn-outline-secondary ${halaman >= totalHalaman ? "disabled" : ""}`}
          >
            Berikutnya
          </Link>
        </div>
      </div>
    </div>
  );
}
