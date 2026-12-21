"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { WebhookLogItem } from "@/app/actions/keuangan/webhook-log";

interface Props {
  data: WebhookLogItem[];
  total: number;
  halaman: number;
  totalHalaman: number;
  initialPencarian: string;
  initialStatus: string;
}

const statusBadge: Record<string, string> = {
  diterima: "bg-info text-dark",
  diproses: "bg-success",
  gagal: "bg-danger",
  diabaikan: "bg-secondary",
};

function formatDateTime(value: string) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "medium",
    timeZone: "Asia/Jakarta",
  }).format(d);
}

export default function WebhookLogClient({
  data,
  total,
  halaman,
  totalHalaman,
  initialPencarian,
  initialStatus,
}: Props) {
  const router = useRouter();
  const [pencarian, setPencarian] = useState(initialPencarian);
  const [status, setStatus] = useState(initialStatus);
  const [selected, setSelected] = useState<WebhookLogItem | null>(null);

  function applyFilter(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (pencarian.trim()) params.set("pencarian", pencarian.trim());
    if (status) params.set("status", status);
    params.set("halaman", "1");
    router.push(`/admin/transaksi/webhook?${params.toString()}`);
  }

  function buildPageHref(targetPage: number) {
    const params = new URLSearchParams();
    if (initialPencarian) params.set("pencarian", initialPencarian);
    if (initialStatus) params.set("status", initialStatus);
    params.set("halaman", String(targetPage));
    return `/admin/transaksi/webhook?${params.toString()}`;
  }

  return (
    <>
      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body">
          <form onSubmit={applyFilter} className="row g-2 align-items-end">
            <div className="col-md-5">
              <label className="form-label small fw-semibold">
                Cari Referensi / Kode Transaksi / Error
              </label>
              <input
                type="text"
                className="form-control"
                placeholder="Referensi KaseraPay atau kode transaksi..."
                value={pencarian}
                onChange={(e) => setPencarian(e.target.value)}
              />
            </div>

            <div className="col-md-3">
              <label className="form-label small fw-semibold">
                Status Proses
              </label>
              <select
                className="form-select"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="">Semua Status</option>
                <option value="diproses">Diproses</option>
                <option value="diterima">Diterima</option>
                <option value="gagal">Gagal</option>
                <option value="diabaikan">Diabaikan</option>
              </select>
            </div>

            <div className="col-md-4 d-flex gap-2">
              <button type="submit" className="btn btn-primary">
                <i className="bi bi-search me-1" />
                Filter
              </button>
              <Link
                href="/admin/transaksi/webhook"
                className="btn btn-outline-secondary"
              >
                Reset
              </Link>
            </div>
          </form>
        </div>
      </div>

      <div className="card border-0 shadow-sm">
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th className="ps-3">Waktu</th>
                <th>Referensi</th>
                <th>Transaksi</th>
                <th>Signature</th>
                <th>Status</th>
                <th>Pesan Error</th>
                <th className="text-end pe-3">Payload</th>
              </tr>
            </thead>
            <tbody>
              {data.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-5 text-secondary">
                    Belum ada log webhook KaseraPay.
                  </td>
                </tr>
              ) : (
                data.map((item) => (
                  <tr key={item.id}>
                    <td className="ps-3 small">
                      {formatDateTime(item.diterima_pada)}
                    </td>
                    <td className="small fw-semibold">
                      {item.referensi ?? "-"}
                    </td>
                    <td>
                      {item.transaksi_id ? (
                        <Link href={`/admin/transaksi/${item.transaksi_id}`}>
                          {item.kode_transaksi ?? `#${item.transaksi_id}`}
                        </Link>
                      ) : (
                        <span className="text-secondary">-</span>
                      )}
                    </td>
                    <td>
                      <span
                        className={`badge ${item.valid ? "bg-success" : "bg-danger"}`}
                      >
                        {item.valid ? "Valid" : "Invalid"}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`badge ${statusBadge[item.status_proses] ?? "bg-secondary"}`}
                      >
                        {item.status_proses}
                      </span>
                    </td>
                    <td className="small text-secondary">
                      {item.pesan_error ?? "-"}
                    </td>
                    <td className="text-end pe-3">
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-primary"
                        onClick={() => setSelected(item)}
                      >
                        <i className="bi bi-code-square me-1" />
                        JSON
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="card-footer bg-white d-flex flex-wrap justify-content-between align-items-center gap-2">
          <small className="text-secondary">Total {total} log webhook</small>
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

      {selected && (
        <div
          className="modal d-block"
          tabIndex={-1}
          role="dialog"
          style={{ backgroundColor: "rgba(0,0,0,.5)" }}
        >
          <div className="modal-dialog modal-lg modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title fw-bold">
                  Payload Webhook #{selected.id}
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setSelected(null)}
                />
              </div>
              <div className="modal-body">
                <pre
                  className="bg-dark text-light p-3 rounded small mb-0"
                  style={{ maxHeight: 400, overflow: "auto" }}
                >
                  {JSON.stringify(selected.muatan, null, 2)}
                </pre>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setSelected(null)}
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
