"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type {
  TunggakanDetailItem,
  TunggakanPerKelas,
  TunggakanPerSantri,
} from "@/app/actions/keuangan/laporan-tunggakan";
import { bulan, rupiah, tanggal } from "@/lib/keuangan/format";
import { exportWorkbookXlsx } from "@/lib/keuangan/export-excel";

interface Props {
  ringkasan: {
    jumlahTagihanTertunggak: number;
    jumlahSantriMenunggak: number;
    totalTunggakan: number;
    jatuhTempoTertua: string | null;
  };
  perSantri: TunggakanPerSantri[];
  detailTagihan: TunggakanDetailItem[];
  perKelas: TunggakanPerKelas[];
  kelasList: { id: number; nama: string }[];
  jenisList: { id: number; nama: string }[];
  initialFilters: {
    pencarian: string;
    kelasId: string;
    jenisId: string;
  };
}

function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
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

export default function LaporanTunggakanClient({
  ringkasan,
  perSantri,
  detailTagihan,
  perKelas,
  kelasList,
  jenisList,
  initialFilters,
}: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<"santri" | "detail" | "kelas">("santri");
  const [pencarian, setPencarian] = useState(initialFilters.pencarian);
  const [kelasId, setKelasId] = useState(initialFilters.kelasId);
  const [jenisId, setJenisId] = useState(initialFilters.jenisId);

  function applyFilter(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (pencarian.trim()) params.set("pencarian", pencarian.trim());
    if (kelasId) params.set("kelasId", kelasId);
    if (jenisId) params.set("jenisId", jenisId);
    router.push(`/admin/laporan/tunggakan?${params.toString()}`);
  }

  function handleExportExcel() {
    exportWorkbookXlsx("laporan-tunggakan.xlsx", [
      {
        name: "Ringkasan",
        headers: ["Keterangan", "Nilai"],
        rows: [
          ["Total Tunggakan", ringkasan.totalTunggakan],
          ["Jumlah Santri Menunggak", ringkasan.jumlahSantriMenunggak],
          ["Jumlah Tagihan Tertunggak", ringkasan.jumlahTagihanTertunggak],
          ["Jatuh Tempo Tertua", ringkasan.jatuhTempoTertua ?? "-"],
        ],
      },
      {
        name: "Per Santri",
        headers: [
          "NIS",
          "Nama Santri",
          "Kelas",
          "Kamar",
          "Jumlah Tagihan",
          "Jatuh Tempo Tertua",
          "Total Tunggakan",
        ],
        rows: perSantri.map((r) => [
          r.nis,
          r.nama_lengkap,
          r.kelas ?? "-",
          r.kamar ?? "-",
          r.jumlah_tagihan_tertunggak,
          r.jatuh_tempo_tertua,
          Number(r.total_tunggakan),
        ]),
      },
      {
        name: "Detail Tagihan",
        headers: [
          "No. Tagihan",
          "NIS",
          "Nama Santri",
          "Kelas",
          "Jenis Pembayaran",
          "Periode",
          "Jatuh Tempo",
          "Terlambat (Hari)",
          "Total Tagihan",
          "Total Dibayar",
          "Sisa Tagihan",
        ],
        rows: detailTagihan.map((r) => [
          r.nomor_tagihan,
          r.nis,
          r.nama_lengkap,
          r.kelas ?? "-",
          r.nama_pembayaran,
          r.periode_bulan
            ? `${bulan(r.periode_bulan)} ${r.periode_tahun}`
            : String(r.periode_tahun),
          r.jatuh_tempo,
          r.hari_terlambat,
          Number(r.total_tagihan),
          Number(r.total_dibayar),
          Number(r.sisa_tagihan),
        ]),
      },
      {
        name: "Per Kelas",
        headers: ["Kelas", "Jumlah Santri", "Jumlah Tagihan", "Total Tunggakan"],
        rows: perKelas.map((r) => [
          r.nama_kelas,
          r.jumlah_santri,
          r.jumlah_tagihan,
          Number(r.total_tunggakan),
        ]),
      },
    ]);
  }

  function handleExportCsv() {
    if (tab === "santri") {
      downloadCsv(
        "laporan-tunggakan-per-santri.csv",
        ["NIS", "Nama Santri", "Kelas", "Kamar", "Jumlah Tagihan", "Jatuh Tempo Tertua", "Total Tunggakan"],
        perSantri.map((r) => [
          r.nis,
          r.nama_lengkap,
          r.kelas ?? "-",
          r.kamar ?? "-",
          r.jumlah_tagihan_tertunggak,
          r.jatuh_tempo_tertua,
          r.total_tunggakan,
        ])
      );
    } else if (tab === "detail") {
      downloadCsv(
        "laporan-tunggakan-detail.csv",
        ["No. Tagihan", "NIS", "Nama Santri", "Kelas", "Jenis Pembayaran", "Periode", "Jatuh Tempo", "Terlambat (Hari)", "Sisa Tagihan"],
        detailTagihan.map((r) => [
          r.nomor_tagihan,
          r.nis,
          r.nama_lengkap,
          r.kelas ?? "-",
          r.nama_pembayaran,
          r.periode_bulan ? `${bulan(r.periode_bulan)} ${r.periode_tahun}` : r.periode_tahun,
          r.jatuh_tempo,
          r.hari_terlambat,
          r.sisa_tagihan,
        ])
      );
    } else {
      downloadCsv(
        "laporan-tunggakan-per-kelas.csv",
        ["Kelas", "Jumlah Santri", "Jumlah Tagihan", "Total Tunggakan"],
        perKelas.map((r) => [
          r.nama_kelas,
          r.jumlah_santri,
          r.jumlah_tagihan,
          r.total_tunggakan,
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
                <i className="bi bi-exclamation-triangle fs-4" />
              </div>
              <div>
                <div className="small text-secondary">Total Tunggakan</div>
                <div className="fs-5 fw-bold text-danger">
                  {rupiah(ringkasan.totalTunggakan)}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="col-sm-6 col-xl-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body d-flex align-items-center gap-3">
              <div className="rounded-3 bg-warning bg-opacity-10 text-warning p-3">
                <i className="bi bi-people fs-4" />
              </div>
              <div>
                <div className="small text-secondary">Santri Menunggak</div>
                <div className="fs-5 fw-bold">
                  {ringkasan.jumlahSantriMenunggak} Santri
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="col-sm-6 col-xl-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body d-flex align-items-center gap-3">
              <div className="rounded-3 bg-primary bg-opacity-10 text-primary p-3">
                <i className="bi bi-receipt fs-4" />
              </div>
              <div>
                <div className="small text-secondary">Tagihan Tertunggak</div>
                <div className="fs-5 fw-bold">
                  {ringkasan.jumlahTagihanTertunggak} Tagihan
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="col-sm-6 col-xl-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body d-flex align-items-center gap-3">
              <div className="rounded-3 bg-secondary bg-opacity-10 text-secondary p-3">
                <i className="bi bi-calendar-x fs-4" />
              </div>
              <div>
                <div className="small text-secondary">Jatuh Tempo Tertua</div>
                <div className="fs-6 fw-bold">
                  {ringkasan.jatuhTempoTertua
                    ? tanggal(ringkasan.jatuhTempoTertua)
                    : "-"}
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
            <div className="col-md-4">
              <label className="form-label small fw-semibold">
                Cari Santri / No. Tagihan
              </label>
              <input
                type="text"
                className="form-control"
                placeholder="Nama santri, NIS, atau nomor tagihan..."
                value={pencarian}
                onChange={(e) => setPencarian(e.target.value)}
              />
            </div>

            <div className="col-md-3">
              <label className="form-label small fw-semibold">Kelas</label>
              <select
                className="form-select"
                value={kelasId}
                onChange={(e) => setKelasId(e.target.value)}
              >
                <option value="">Semua Kelas</option>
                {kelasList.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.nama}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-md-3">
              <label className="form-label small fw-semibold">
                Jenis Pembayaran
              </label>
              <select
                className="form-select"
                value={jenisId}
                onChange={(e) => setJenisId(e.target.value)}
              >
                <option value="">Semua Jenis</option>
                {jenisList.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.nama}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-md-2 d-flex gap-2">
              <button type="submit" className="btn btn-primary w-100">
                Filter
              </button>
              <Link
                href="/admin/laporan/tunggakan"
                className="btn btn-outline-secondary"
                title="Reset filter"
              >
                <i className="bi bi-arrow-counterclockwise" />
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
              className={`btn btn-sm ${tab === "santri" ? "btn-primary" : "btn-outline-secondary"}`}
              onClick={() => setTab("santri")}
            >
              Per Santri ({perSantri.length})
            </button>
            <button
              type="button"
              className={`btn btn-sm ${tab === "detail" ? "btn-primary" : "btn-outline-secondary"}`}
              onClick={() => setTab("detail")}
            >
              Detail Tagihan ({detailTagihan.length})
            </button>
            <button
              type="button"
              className={`btn btn-sm ${tab === "kelas" ? "btn-primary" : "btn-outline-secondary"}`}
              onClick={() => setTab("kelas")}
            >
              Per Kelas ({perKelas.length})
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
          {tab === "santri" && (
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th className="ps-3">Santri</th>
                  <th>Kelas / Kamar</th>
                  <th className="text-center">Jml Tagihan</th>
                  <th>Jatuh Tempo Tertua</th>
                  <th className="text-end pe-3">Total Tunggakan</th>
                </tr>
              </thead>
              <tbody>
                {perSantri.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center py-5 text-secondary">
                      Tidak ada tunggakan yang tercatat.
                    </td>
                  </tr>
                ) : (
                  perSantri.map((row) => (
                    <tr key={row.santri_id}>
                      <td className="ps-3">
                        <div className="fw-semibold">{row.nama_lengkap}</div>
                        <small className="text-secondary">NIS: {row.nis}</small>
                      </td>
                      <td className="small">
                        {row.kelas ?? "-"}
                        {row.kamar ? ` · ${row.kamar}` : ""}
                      </td>
                      <td className="text-center">
                        <span className="badge bg-warning text-dark">
                          {row.jumlah_tagihan_tertunggak}
                        </span>
                      </td>
                      <td className="small">
                        {tanggal(row.jatuh_tempo_tertua)}
                      </td>
                      <td className="text-end pe-3 fw-bold text-danger">
                        {rupiah(row.total_tunggakan)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {tab === "detail" && (
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th className="ps-3">No. Tagihan</th>
                  <th>Santri</th>
                  <th>Jenis / Periode</th>
                  <th>Jatuh Tempo</th>
                  <th>Terlambat</th>
                  <th className="text-end pe-3">Sisa Tagihan</th>
                </tr>
              </thead>
              <tbody>
                {detailTagihan.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-5 text-secondary">
                      Tidak ada tagihan tertunggak.
                    </td>
                  </tr>
                ) : (
                  detailTagihan.map((row) => (
                    <tr key={row.id}>
                      <td className="ps-3 fw-semibold">{row.nomor_tagihan}</td>
                      <td>
                        <div>{row.nama_lengkap}</div>
                        <small className="text-secondary">
                          {row.nis}
                          {row.kelas ? ` · ${row.kelas}` : ""}
                        </small>
                      </td>
                      <td>
                        <div>{row.nama_pembayaran}</div>
                        <small className="text-secondary">
                          {row.periode_bulan
                            ? `${bulan(row.periode_bulan)} ${row.periode_tahun}`
                            : row.periode_tahun}
                        </small>
                      </td>
                      <td className="small">{tanggal(row.jatuh_tempo)}</td>
                      <td>
                        <span className="badge bg-danger">
                          {row.hari_terlambat} hari
                        </span>
                      </td>
                      <td className="text-end pe-3 fw-bold text-danger">
                        {rupiah(row.sisa_tagihan)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {tab === "kelas" && (
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th className="ps-3">Kelas</th>
                  <th className="text-center">Santri Menunggak</th>
                  <th className="text-center">Jumlah Tagihan</th>
                  <th className="text-end pe-3">Total Tunggakan</th>
                </tr>
              </thead>
              <tbody>
                {perKelas.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="text-center py-5 text-secondary">
                      Tidak ada data tunggakan per kelas.
                    </td>
                  </tr>
                ) : (
                  perKelas.map((row, idx) => (
                    <tr key={row.kelas_id ?? `none-${idx}`}>
                      <td className="ps-3 fw-semibold">{row.nama_kelas}</td>
                      <td className="text-center">{row.jumlah_santri}</td>
                      <td className="text-center">{row.jumlah_tagihan}</td>
                      <td className="text-end pe-3 fw-bold text-danger">
                        {rupiah(row.total_tunggakan)}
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
