
"use client";

import { useState } from "react";

interface Props {
  data: {
    ringkasan: Record<string, any>;
    perMetode: Record<string, any>[];
    perBulan: Record<string, any>[];
    perJenis: Record<string, any>[];
  };
}

function rupiah(value: number | string) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}

export default function LaporanKeuangan({ data }: Props) {
  const [jenis, setJenis] = useState("metode");

  return (
    <div className="card border-0 shadow-sm">
      <div className="card-header bg-white py-3">
        <div className="d-flex justify-content-between flex-wrap gap-2">
          <div>
            <h5 className="fw-bold mb-1">Rincian Penerimaan</h5>
            <small className="text-secondary">
              Rekapitulasi pembayaran yang sudah berhasil.
            </small>
          </div>

          <button
            className="btn btn-outline-primary btn-sm"
            onClick={() => window.print()}
          >
            <i className="bi bi-printer me-1" />
            Cetak Laporan
          </button>
        </div>
      </div>

      <div className="card-body border-bottom">
        <div className="btn-group flex-wrap" role="group">
          <button
            className={`btn btn-sm ${jenis === "metode" ? "btn-primary" : "btn-outline-secondary"}`}
            onClick={() => setJenis("metode")}
          >
            Per Metode
          </button>
          <button
            className={`btn btn-sm ${jenis === "bulan" ? "btn-primary" : "btn-outline-secondary"}`}
            onClick={() => setJenis("bulan")}
          >
            Per Bulan
          </button>
          <button
            className={`btn btn-sm ${jenis === "jenis" ? "btn-primary" : "btn-outline-secondary"}`}
            onClick={() => setJenis("jenis")}
          >
            Per Jenis Pembayaran
          </button>
        </div>
      </div>

      <div className="table-responsive">
        <table className="table table-hover align-middle mb-0">
          <thead className="table-light">
            <tr>
              {jenis === "metode" && (
                <>
                  <th className="ps-3">Metode</th>
                  <th>Jumlah Transaksi</th>
                  <th>Penerimaan</th>
                  <th>Biaya Admin</th>
                </>
              )}

              {jenis === "bulan" && (
                <>
                  <th className="ps-3">Periode</th>
                  <th>Jumlah Transaksi</th>
                  <th>Penerimaan</th>
                  <th>Biaya Admin</th>
                </>
              )}

              {jenis === "jenis" && (
                <>
                  <th className="ps-3">Jenis Pembayaran</th>
                  <th>Jumlah Transaksi</th>
                  <th>Total Pembayaran</th>
                </>
              )}
            </tr>
          </thead>

          <tbody>
            {jenis === "metode" &&
              data.perMetode.map((item) => (
                <tr key={item.metode}>
                  <td className="ps-3 fw-semibold">
                    {item.metode.replaceAll("_", " ")}
                  </td>
                  <td>{item.jumlah_transaksi}</td>
                  <td className="text-success fw-semibold">
                    {rupiah(item.total_bayar)}
                  </td>
                  <td>{rupiah(item.biaya_admin)}</td>
                </tr>
              ))}

            {jenis === "bulan" &&
              data.perBulan.map((item) => (
                <tr key={item.bulan}>
                  <td className="ps-3 fw-semibold">{item.bulan}</td>
                  <td>{item.jumlah_transaksi}</td>
                  <td className="text-success fw-semibold">
                    {rupiah(item.total_bayar)}
                  </td>
                  <td>{rupiah(item.biaya_admin)}</td>
                </tr>
              ))}

            {jenis === "jenis" &&
              data.perJenis.map((item) => (
                <tr key={item.jenis_pembayaran_id}>
                  <td className="ps-3 fw-semibold">
                    {item.nama_pembayaran}
                  </td>
                  <td>{item.jumlah_transaksi}</td>
                  <td className="text-success fw-semibold">
                    {rupiah(item.total_bayar)}
                  </td>
                </tr>
              ))}

            {(
              jenis === "metode"
                ? data.perMetode
                : jenis === "bulan"
                  ? data.perBulan
                  : data.perJenis
            ).length === 0 && (
              <tr>
                <td
                  colSpan={jenis === "jenis" ? 3 : 4}
                  className="text-center py-5 text-secondary"
                >
                  Belum ada data penerimaan.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
