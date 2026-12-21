
"use client";

import { useState } from "react";
import { exportWorkbookXlsx } from "@/lib/keuangan/export-excel";

interface Props {
  data: {
    ringkasan: Record<string, string | number | null | undefined>;
    perMetode: Record<string, string | number | null | undefined>[];
    perBulan: Record<string, string | number | null | undefined>[];
    perJenis: Record<string, string | number | null | undefined>[];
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

  function handleExportExcel() {
    exportWorkbookXlsx("laporan-pembayaran.xlsx", [
      {
        name: "Ringkasan",
        headers: ["Keterangan", "Nilai"],
        rows: [
          ["Total Penerimaan", Number(data.ringkasan.total_penerimaan ?? 0)],
          ["Total Biaya Admin", Number(data.ringkasan.total_biaya_admin ?? 0)],
          ["Jumlah Transaksi", Number(data.ringkasan.jumlah_transaksi ?? 0)],
          ["Santri Membayar (Unik)", Number(data.ringkasan.jumlah_santri ?? 0)],
        ],
      },
      {
        name: "Per Metode",
        headers: ["Metode", "Jumlah Transaksi", "Penerimaan", "Biaya Admin"],
        rows: data.perMetode.map((m) => [
          String(m.metode ?? "").replaceAll("_", " "),
          Number(m.jumlah_transaksi ?? 0),
          Number(m.total_bayar ?? 0),
          Number(m.biaya_admin ?? 0),
        ]),
      },
      {
        name: "Per Bulan",
        headers: ["Periode", "Jumlah Transaksi", "Penerimaan", "Biaya Admin"],
        rows: data.perBulan.map((b) => [
          b.bulan,
          Number(b.jumlah_transaksi ?? 0),
          Number(b.total_bayar ?? 0),
          Number(b.biaya_admin ?? 0),
        ]),
      },
      {
        name: "Per Jenis Pembayaran",
        headers: ["Jenis Pembayaran", "Jumlah Transaksi", "Total Pembayaran"],
        rows: data.perJenis.map((j) => [
          j.nama_pembayaran,
          Number(j.jumlah_transaksi ?? 0),
          Number(j.total_bayar ?? 0),
        ]),
      },
    ]);
  }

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

          <div className="d-flex gap-2">
            <button
              type="button"
              className="btn btn-outline-success btn-sm"
              onClick={handleExportExcel}
            >
              <i className="bi bi-file-earmark-excel me-1" />
              Unduh Excel
            </button>
            <button
              type="button"
              className="btn btn-outline-primary btn-sm"
              onClick={() => window.print()}
            >
              <i className="bi bi-printer me-1" />
              Cetak Laporan
            </button>
          </div>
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
                <tr key={String(item.metode ?? "")}>
                  <td className="ps-3 fw-semibold">
                    {String(item.metode ?? "").replaceAll("_", " ")}
                  </td>
                  <td>{item.jumlah_transaksi}</td>
                  <td className="text-success fw-semibold">
                    {rupiah(item.total_bayar ?? 0)}
                  </td>
                  <td>{rupiah(item.biaya_admin ?? 0)}</td>
                </tr>
              ))}

            {jenis === "bulan" &&
              data.perBulan.map((item) => (
                <tr key={String(item.bulan ?? "")}>
                  <td className="ps-3 fw-semibold">{item.bulan}</td>
                  <td>{item.jumlah_transaksi}</td>
                  <td className="text-success fw-semibold">
                    {rupiah(item.total_bayar ?? 0)}
                  </td>
                  <td>{rupiah(item.biaya_admin ?? 0)}</td>
                </tr>
              ))}

            {jenis === "jenis" &&
              data.perJenis.map((item) => (
                <tr key={String(item.jenis_pembayaran_id ?? "")}>
                  <td className="ps-3 fw-semibold">
                    {item.nama_pembayaran}
                  </td>
                  <td>{item.jumlah_transaksi}</td>
                  <td className="text-success fw-semibold">
                    {rupiah(item.total_bayar ?? 0)}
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
