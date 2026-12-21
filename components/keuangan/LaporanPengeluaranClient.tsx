"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type {
  PengeluaranDaftarItem,
  PengeluaranPerBulan,
  PengeluaranPerKategori,
} from "@/app/actions/keuangan/laporan-pengeluaran";
import { rupiah, tanggal } from "@/lib/keuangan/format";
import { exportWorkbookXlsx } from "@/lib/keuangan/export-excel";

interface Props {
  ringkasan: {
    jumlahTransaksi: number;
    totalPengeluaran: number;
    rataRata: number;
    totalPemasukan: number;
    selisih: number;
  };
  perKategori: PengeluaranPerKategori[];
  perBulan: PengeluaranPerBulan[];
  daftar: PengeluaranDaftarItem[];
  kategoriList: { id: number; nama: string }[];
  initialFilters: {
    dari: string;
    sampai: string;
    kategoriId: string;
  };
}

function downloadCsv(
  filename: string,
  headers: string[],
  rows: (string | number)[][]
) {
  const escapeCell = (cell: string | number) => {
    const str = String(cell ?? "");
    return `"${str.replaceAll('"', '""')}"`;
  };
  const csv = [
    headers.map(escapeCell).join(","),
    ...rows.map((r) => r.map(escapeCell).join(",")),
  ].join("\n");

  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function LaporanPengeluaranClient({
  ringkasan,
  perKategori,
  perBulan,
  daftar,
  kategoriList,
  initialFilters,
}: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<"kategori" | "bulan" | "daftar">("kategori");
  const [dari, setDari] = useState(initialFilters.dari);
  const [sampai, setSampai] = useState(initialFilters.sampai);
  const [kategoriId, setKategoriId] = useState(initialFilters.kategoriId);

  function applyFilter(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (dari) params.set("dari", dari);
    if (sampai) params.set("sampai", sampai);
    if (kategoriId) params.set("kategoriId", kategoriId);
    router.push(`/admin/laporan/pengeluaran?${params.toString()}`);
  }

  function handleExportExcel() {
    exportWorkbookXlsx("laporan-pengeluaran.xlsx", [
      {
        name: "Ringkasan",
        headers: ["Keterangan", "Nilai"],
        rows: [
          ["Total Pengeluaran", ringkasan.totalPengeluaran],
          ["Pemasukan (Periode Sama)", ringkasan.totalPemasukan],
          ["Selisih Kas", ringkasan.selisih],
          ["Jumlah Transaksi", ringkasan.jumlahTransaksi],
        ],
      },
      {
        name: "Per Kategori",
        headers: [
          "Kategori Pengeluaran",
          "Jumlah Transaksi",
          "Porsi (%)",
          "Total Pengeluaran",
        ],
        rows: perKategori.map((r) => {
          const pct =
            ringkasan.totalPengeluaran > 0
              ? Math.round(
                  (Number(r.total_nominal) / ringkasan.totalPengeluaran) * 1000
                ) / 10
              : 0;
          return [
            r.nama_kategori,
            r.jumlah_transaksi,
            pct,
            Number(r.total_nominal),
          ];
        }),
      },
      {
        name: "Per Bulan",
        headers: ["Periode (Bulan)", "Jumlah Transaksi", "Total Pengeluaran"],
        rows: perBulan.map((r) => [
          r.bulan,
          r.jumlah_transaksi,
          Number(r.total_nominal),
        ]),
      },
      {
        name: "Rincian",
        headers: ["Tanggal", "Kategori", "Uraian", "Pencatat", "Nominal"],
        rows: daftar.map((r) => [
          r.tanggal,
          r.nama_kategori,
          r.uraian,
          r.nama_pencatat ?? "-",
          Number(r.nominal),
        ]),
      },
    ]);
  }

  function handleExportCsv() {
    if (tab === "kategori") {
      downloadCsv(
        "laporan-pengeluaran-per-kategori.csv",
        ["Kategori", "Jumlah Transaksi", "Total Pengeluaran"],
        perKategori.map((r) => [
          r.nama_kategori,
          r.jumlah_transaksi,
          r.total_nominal,
        ])
      );
    } else if (tab === "bulan") {
      downloadCsv(
        "laporan-pengeluaran-per-bulan.csv",
        ["Bulan", "Jumlah Transaksi", "Total Pengeluaran"],
        perBulan.map((r) => [r.bulan, r.jumlah_transaksi, r.total_nominal])
      );
    } else {
      downloadCsv(
        "laporan-pengeluaran-rincian.csv",
        ["Tanggal", "Kategori", "Uraian", "Nominal", "Pencatat"],
        daftar.map((r) => [
          r.tanggal,
          r.nama_kategori,
          r.uraian,
          r.nominal,
          r.nama_pencatat ?? "-",
        ])
      );
    }
  }

  return (
    <>
      {/* Ringkasan */}
      <div className="row g-3 mb-4">
        <div className="col-sm-6 col-xl-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body d-flex align-items-center gap-3">
              <div className="rounded-3 bg-danger bg-opacity-10 text-danger p-3">
                <i className="bi bi-graph-down fs-4" />
              </div>
              <div>
                <div className="small text-secondary">Total Pengeluaran</div>
                <div className="fs-5 fw-bold text-danger">
                  {rupiah(ringkasan.totalPengeluaran)}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="col-sm-6 col-xl-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body d-flex align-items-center gap-3">
              <div className="rounded-3 bg-success bg-opacity-10 text-success p-3">
                <i className="bi bi-graph-up-arrow fs-4" />
              </div>
              <div>
                <div className="small text-secondary">
                  Pemasukan (Periode Sama)
                </div>
                <div className="fs-5 fw-bold text-success">
                  {rupiah(ringkasan.totalPemasukan)}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="col-sm-6 col-xl-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body d-flex align-items-center gap-3">
              <div className="rounded-3 bg-primary bg-opacity-10 text-primary p-3">
                <i className="bi bi-wallet2 fs-4" />
              </div>
              <div>
                <div className="small text-secondary">Selisih Kas</div>
                <div
                  className={`fs-5 fw-bold ${
                    ringkasan.selisih >= 0 ? "text-primary" : "text-danger"
                  }`}
                >
                  {rupiah(ringkasan.selisih)}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="col-sm-6 col-xl-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body d-flex align-items-center gap-3">
              <div className="rounded-3 bg-secondary bg-opacity-10 text-secondary p-3">
                <i className="bi bi-receipt fs-4" />
              </div>
              <div>
                <div className="small text-secondary">Jumlah Transaksi</div>
                <div className="fs-5 fw-bold">
                  {ringkasan.jumlahTransaksi} Item
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Filter */}
      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body">
          <form onSubmit={applyFilter} className="row g-2 align-items-end">
            <div className="col-md-3">
              <label className="form-label small fw-semibold">
                Dari Tanggal
              </label>
              <input
                type="date"
                className="form-control"
                value={dari}
                onChange={(e) => setDari(e.target.value)}
              />
            </div>

            <div className="col-md-3">
              <label className="form-label small fw-semibold">
                Sampai Tanggal
              </label>
              <input
                type="date"
                className="form-control"
                value={sampai}
                onChange={(e) => setSampai(e.target.value)}
              />
            </div>

            <div className="col-md-3">
              <label className="form-label small fw-semibold">Kategori</label>
              <select
                className="form-select"
                value={kategoriId}
                onChange={(e) => setKategoriId(e.target.value)}
              >
                <option value="">Semua Kategori</option>
                {kategoriList.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.nama}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-md-3 d-flex gap-2">
              <button type="submit" className="btn btn-primary flex-fill">
                <i className="bi bi-funnel me-1" />
                Terapkan
              </button>
              <Link
                href="/admin/laporan/pengeluaran"
                className="btn btn-outline-secondary"
              >
                Reset
              </Link>
            </div>
          </form>
        </div>
      </div>

      {/* Tabel */}
      <div className="card border-0 shadow-sm">
        <div className="card-header bg-white py-3 d-flex justify-content-between align-items-center flex-wrap gap-2">
          <div className="btn-group">
            <button
              type="button"
              className={`btn btn-sm ${tab === "kategori" ? "btn-primary" : "btn-outline-secondary"}`}
              onClick={() => setTab("kategori")}
            >
              Per Kategori ({perKategori.length})
            </button>
            <button
              type="button"
              className={`btn btn-sm ${tab === "bulan" ? "btn-primary" : "btn-outline-secondary"}`}
              onClick={() => setTab("bulan")}
            >
              Per Bulan ({perBulan.length})
            </button>
            <button
              type="button"
              className={`btn btn-sm ${tab === "daftar" ? "btn-primary" : "btn-outline-secondary"}`}
              onClick={() => setTab("daftar")}
            >
              Rincian ({daftar.length})
            </button>
          </div>

          <div className="d-flex gap-2">
            <button
              type="button"
              className="btn btn-sm btn-success"
              onClick={handleExportExcel}
            >
              <i className="bi bi-file-earmark-excel me-1" />
              Unduh Excel
            </button>
            <button
              type="button"
              className="btn btn-sm btn-outline-success"
              onClick={handleExportCsv}
            >
              <i className="bi bi-file-earmark-spreadsheet me-1" />
              Unduh CSV
            </button>
            <button
              type="button"
              className="btn btn-sm btn-outline-primary"
              onClick={() => window.print()}
            >
              <i className="bi bi-printer me-1" />
              Cetak
            </button>
          </div>
        </div>

        <div className="table-responsive">
          {tab === "kategori" && (
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th className="ps-3">Kategori Pengeluaran</th>
                  <th className="text-center">Jumlah Transaksi</th>
                  <th>Porsi</th>
                  <th className="text-end pe-3">Total Pengeluaran</th>
                </tr>
              </thead>
              <tbody>
                {perKategori.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="text-center py-5 text-secondary">
                      Belum ada data pengeluaran pada periode ini.
                    </td>
                  </tr>
                ) : (
                  perKategori.map((row) => {
                    const pct =
                      ringkasan.totalPengeluaran > 0
                        ? Math.round(
                            (Number(row.total_nominal) /
                              ringkasan.totalPengeluaran) *
                              1000
                          ) / 10
                        : 0;
                    return (
                      <tr key={row.kategori_id}>
                        <td className="ps-3 fw-semibold">
                          {row.nama_kategori}
                        </td>
                        <td className="text-center">{row.jumlah_transaksi}</td>
                        <td style={{ minWidth: 160 }}>
                          <div className="d-flex align-items-center gap-2">
                            <div
                              className="progress flex-grow-1"
                              style={{ height: 6 }}
                            >
                              <div
                                className="progress-bar bg-danger"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <small className="text-secondary">{pct}%</small>
                          </div>
                        </td>
                        <td className="text-end pe-3 fw-bold text-danger">
                          {rupiah(row.total_nominal)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}

          {tab === "bulan" && (
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th className="ps-3">Periode (Bulan)</th>
                  <th className="text-center">Jumlah Transaksi</th>
                  <th className="text-end pe-3">Total Pengeluaran</th>
                </tr>
              </thead>
              <tbody>
                {perBulan.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="text-center py-5 text-secondary">
                      Belum ada data pengeluaran per bulan.
                    </td>
                  </tr>
                ) : (
                  perBulan.map((row) => (
                    <tr key={row.bulan}>
                      <td className="ps-3 fw-semibold">{row.bulan}</td>
                      <td className="text-center">{row.jumlah_transaksi}</td>
                      <td className="text-end pe-3 fw-bold text-danger">
                        {rupiah(row.total_nominal)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {tab === "daftar" && (
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th className="ps-3">Tanggal</th>
                  <th>Kategori</th>
                  <th>Uraian</th>
                  <th>Pencatat</th>
                  <th className="text-end pe-3">Nominal</th>
                </tr>
              </thead>
              <tbody>
                {daftar.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center py-5 text-secondary">
                      Belum ada rincian pengeluaran.
                    </td>
                  </tr>
                ) : (
                  daftar.map((row) => (
                    <tr key={row.id}>
                      <td className="ps-3 small">{tanggal(row.tanggal)}</td>
                      <td>
                        <span className="badge bg-light text-dark border">
                          {row.nama_kategori}
                        </span>
                      </td>
                      <td>{row.uraian}</td>
                      <td className="small text-secondary">
                        {row.nama_pencatat ?? "-"}
                      </td>
                      <td className="text-end pe-3 fw-semibold text-danger">
                        {rupiah(row.nominal)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </>
  );
}
