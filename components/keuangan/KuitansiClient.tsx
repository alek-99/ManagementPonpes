"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  getKuitansiDetail,
  type KuitansiDetail,
  type KuitansiListItem,
} from "@/app/actions/keuangan/kuitansi";
import { bulan, rupiah } from "@/lib/keuangan/format";

interface Props {
  data: KuitansiListItem[];
  total: number;
  halaman: number;
  totalHalaman: number;
  initialPencarian: string;
  initialMetode: string;
}

const metodeLabel: Record<string, string> = {
  kaserapay: "KaseraPay",
  tunai: "Tunai",
  transfer_manual: "Transfer Manual",
};

function formatTanggal(value: string | null) {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(d);
}

export default function KuitansiClient({
  data,
  total,
  halaman,
  totalHalaman,
  initialPencarian,
  initialMetode,
}: Props) {
  const router = useRouter();
  const [pencarian, setPencarian] = useState(initialPencarian);
  const [metode, setMetode] = useState(initialMetode);
  const [detail, setDetail] = useState<KuitansiDetail | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [isPending, startTransition] = useTransition();

  function applyFilter(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (pencarian.trim()) params.set("pencarian", pencarian.trim());
    if (metode) params.set("metode", metode);
    params.set("halaman", "1");
    router.push(`/admin/kuitansi?${params.toString()}`);
  }

  function resetFilter() {
    setPencarian("");
    setMetode("");
    router.push("/admin/kuitansi");
  }

  function openDetail(id: number) {
    setErrorMsg("");
    startTransition(async () => {
      try {
        const res = await getKuitansiDetail(id);
        if (!res) {
          setErrorMsg("Data kuitansi tidak ditemukan.");
          return;
        }
        setDetail(res);
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : "Gagal memuat detail kuitansi."
        );
      }
    });
  }

  function buildPageHref(targetPage: number) {
    const params = new URLSearchParams();
    if (initialPencarian) params.set("pencarian", initialPencarian);
    if (initialMetode) params.set("metode", initialMetode);
    params.set("halaman", String(targetPage));
    return `/admin/kuitansi?${params.toString()}`;
  }

  return (
    <>
      {errorMsg && (
        <div className="alert alert-danger alert-dismissible">
          {errorMsg}
          <button
            type="button"
            className="btn-close"
            onClick={() => setErrorMsg("")}
          />
        </div>
      )}

      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body">
          <form onSubmit={applyFilter} className="row g-2 align-items-end">
            <div className="col-md-5">
              <label className="form-label small fw-semibold">
                Cari Kuitansi / Transaksi / Santri
              </label>
              <input
                type="text"
                className="form-control"
                placeholder="No. kuitansi, kode transaksi, nama, atau NIS..."
                value={pencarian}
                onChange={(e) => setPencarian(e.target.value)}
              />
            </div>

            <div className="col-md-3">
              <label className="form-label small fw-semibold">
                Metode Pembayaran
              </label>
              <select
                className="form-select"
                value={metode}
                onChange={(e) => setMetode(e.target.value)}
              >
                <option value="">Semua Metode</option>
                <option value="tunai">Tunai</option>
                <option value="kaserapay">KaseraPay</option>
                <option value="transfer_manual">Transfer Manual</option>
              </select>
            </div>

            <div className="col-md-4 d-flex gap-2">
              <button type="submit" className="btn btn-primary">
                <i className="bi bi-search me-1" />
                Filter
              </button>
              <button
                type="button"
                className="btn btn-outline-secondary"
                onClick={resetFilter}
              >
                Reset
              </button>
            </div>
          </form>
        </div>
      </div>

      <div className="card border-0 shadow-sm">
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th className="ps-3">No. Kuitansi</th>
                <th>Santri</th>
                <th>Metode</th>
                <th>Total Bayar</th>
                <th>Diterbitkan</th>
                <th className="text-end pe-3">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {data.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-5 text-secondary">
                    <i className="bi bi-receipt-cutoff fs-1 d-block mb-2" />
                    Belum ada kuitansi yang diterbitkan.
                  </td>
                </tr>
              ) : (
                data.map((item) => (
                  <tr key={item.id}>
                    <td className="ps-3">
                      <div className="fw-semibold">{item.nomor_kuitansi}</div>
                      <small className="text-secondary">
                        {item.kode_transaksi}
                      </small>
                    </td>
                    <td>
                      <div className="fw-semibold">{item.nama_santri}</div>
                      <small className="text-secondary">
                        NIS: {item.nis}
                        {item.nama_kelas ? ` · ${item.nama_kelas}` : ""}
                      </small>
                    </td>
                    <td>
                      <span className="badge bg-light text-dark border">
                        {metodeLabel[item.metode] ?? item.metode}
                      </span>
                    </td>
                    <td className="fw-semibold text-success">
                      {rupiah(item.total_bayar)}
                    </td>
                    <td className="small">
                      {formatTanggal(item.diterbitkan_pada)}
                    </td>
                    <td className="text-end pe-3">
                      <div className="btn-group btn-group-sm">
                        <button
                          type="button"
                          className="btn btn-outline-primary"
                          disabled={isPending}
                          onClick={() => openDetail(item.id)}
                        >
                          <i className="bi bi-eye me-1" />
                          Detail
                        </button>
                        <a
                          href={`/api/admin/kuitansi/${item.id}/pdf`}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-outline-danger"
                        >
                          <i className="bi bi-file-earmark-pdf me-1" />
                          PDF
                        </a>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="card-footer bg-white d-flex flex-wrap justify-content-between align-items-center gap-2">
          <small className="text-secondary">
            Total {total} kuitansi diterbitkan
          </small>
          <div className="btn-group btn-group-sm">
            <Link
              href={buildPageHref(Math.max(1, halaman - 1))}
              className={`btn btn-outline-secondary ${halaman <= 1 ? "disabled" : ""}`}
            >
              Sebelumnya
            </Link>
            <span className="btn btn-light border">
              {halaman} / {totalHalaman}
            </span>
            <Link
              href={buildPageHref(Math.min(totalHalaman, halaman + 1))}
              className={`btn btn-outline-secondary ${halaman >= totalHalaman ? "disabled" : ""}`}
            >
              Berikutnya
            </Link>
          </div>
        </div>
      </div>

      {detail && (
        <div
          className="modal d-block"
          tabIndex={-1}
          role="dialog"
          style={{ backgroundColor: "rgba(0,0,0,.5)" }}
        >
          <div className="modal-dialog modal-lg modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <div>
                  <h5 className="modal-title fw-bold mb-0">
                    Detail Kuitansi {detail.nomor_kuitansi}
                  </h5>
                  <small className="text-secondary">{detail.nama_pondok}</small>
                </div>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setDetail(null)}
                />
              </div>

              <div className="modal-body">
                <div className="row g-3 mb-3 bg-light rounded p-3">
                  <div className="col-sm-6">
                    <div className="small text-secondary">Santri</div>
                    <div className="fw-semibold">
                      {detail.nama_santri} ({detail.nis})
                    </div>
                    <div className="small text-secondary mt-2">Metode</div>
                    <div>{metodeLabel[detail.metode] ?? detail.metode}</div>
                  </div>
                  <div className="col-sm-6">
                    <div className="small text-secondary">Kode Transaksi</div>
                    <div className="fw-semibold">{detail.kode_transaksi}</div>
                    <div className="small text-secondary mt-2">
                      Tanggal Bayar
                    </div>
                    <div>
                      {formatTanggal(
                        detail.dibayar_pada ?? detail.diterbitkan_pada
                      )}
                    </div>
                  </div>
                </div>

                <h6 className="fw-bold mb-2">Rincian Pembayaran</h6>
                <div className="table-responsive">
                  <table className="table table-sm table-bordered mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>No. Tagihan</th>
                        <th>Jenis Pembayaran</th>
                        <th>Periode</th>
                        <th className="text-end">Jumlah</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.items.map((row) => (
                        <tr key={row.id}>
                          <td>{row.nomor_tagihan}</td>
                          <td>{row.nama_pembayaran}</td>
                          <td>
                            {row.periode_bulan
                              ? `${bulan(row.periode_bulan)} ${row.periode_tahun}`
                              : row.periode_tahun}
                          </td>
                          <td className="text-end fw-semibold">
                            {rupiah(row.jumlah_dibayar)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr>
                        <th colSpan={3} className="text-end">
                          Total Dibayar
                        </th>
                        <th className="text-end text-success">
                          {rupiah(detail.total_bayar)}
                        </th>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              <div className="modal-footer">
                <Link
                  href={`/admin/transaksi/${detail.transaksi_id}`}
                  className="btn btn-outline-secondary"
                >
                  Lihat Transaksi
                </Link>
                <a
                  href={`/api/admin/kuitansi/${detail.id}/pdf`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-danger"
                >
                  <i className="bi bi-file-earmark-pdf me-1" />
                  Unduh PDF
                </a>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setDetail(null)}
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
