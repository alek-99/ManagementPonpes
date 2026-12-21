"use client";

import { useState, useTransition } from "react";
import { verifikasiPembayaranTransfer } from "@/app/actions/keuangan/pembayaran-transfer";

interface Transfer {
  id: number;
  kode_transaksi: string;
  nama_santri: string;
  nis: string;
  total_bayar: number | string;
  bukti_transfer: string | null;
  dibuat_pada: string | Date;
  catatan?: string | null;
}

export default function VerifikasiClient({ data }: { data: Transfer[] }) {
  const [selected, setSelected] = useState<Transfer | null>(null);
  const [catatan, setCatatan] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isPending, startTransition] = useTransition();

  function proses(keputusan: "terima" | "tolak") {
    if (!selected) return;

    setError("");
    setSuccess("");

    startTransition(async () => {
      try {
        await verifikasiPembayaranTransfer(
          selected.id,
          keputusan,
          catatan.trim() || undefined
        );

        setSuccess(
          keputusan === "terima"
            ? "Pembayaran berhasil diverifikasi."
            : "Pengajuan pembayaran berhasil ditolak."
        );

        setSelected(null);
        setCatatan("");

        window.location.reload();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Gagal memproses verifikasi."
        );
      }
    });
  }

  const rupiah = (value: number | string) =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(Number(value) || 0);

  return (
    <>
      {success && (
        <div className="alert alert-success alert-dismissible">
          {success}
          <button
            type="button"
            className="btn-close"
            onClick={() => setSuccess("")}
          />
        </div>
      )}

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="card border-0 shadow-sm">
        <div className="card-header bg-white py-3">
          <h5 className="fw-bold mb-1">Menunggu Verifikasi</h5>
          <small className="text-secondary">
            Periksa kesesuaian nominal dan bukti pembayaran.
          </small>
        </div>

        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th className="ps-3">Santri</th>
                <th>Kode Transaksi</th>
                <th>Nominal</th>
                <th>Bukti</th>
                <th className="text-end pe-3">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {data.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-5 text-secondary">
                    Tidak ada transfer yang menunggu verifikasi.
                  </td>
                </tr>
              ) : (
                data.map((item) => (
                  <tr key={item.id}>
                    <td className="ps-3">
                      <div className="fw-semibold">{item.nama_santri}</div>
                      <small className="text-secondary">NIS: {item.nis}</small>
                    </td>
                    <td>{item.kode_transaksi}</td>
                    <td className="fw-semibold">{rupiah(item.total_bayar)}</td>
                    <td>
                      {item.bukti_transfer ? (
                        <a
                          href={`/api/admin/transaksi/${item.id}/bukti`}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-sm btn-outline-primary"
                        >
                          <i className="bi bi-file-earmark-image me-1" />
                          Lihat Bukti
                        </a>
                      ) : (
                        <span className="badge bg-danger">Tidak tersedia</span>
                      )}
                    </td>
                    <td className="text-end pe-3">
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => setSelected(item)}
                      >
                        Periksa
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selected && (
        <div
          className="modal d-block"
          tabIndex={-1}
          role="dialog"
          style={{ backgroundColor: "rgba(0,0,0,.5)" }}
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title fw-bold">Verifikasi Pembayaran</h5>
                <button
                  type="button"
                  className="btn-close"
                  disabled={isPending}
                  onClick={() => setSelected(null)}
                />
              </div>

              <div className="modal-body">
                <div className="bg-light rounded p-3 mb-3">
                  <div className="small text-secondary">Nama santri</div>
                  <div className="fw-semibold">{selected.nama_santri}</div>

                  <hr />

                  <div className="small text-secondary">Nominal transfer</div>
                  <h4 className="fw-bold text-success mb-0">
                    {rupiah(selected.total_bayar)}
                  </h4>
                </div>

                {selected.bukti_transfer && (
                  <a
                    href={`/api/admin/transaksi/${selected.id}/bukti`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-outline-primary w-100 mb-3"
                  >
                    <i className="bi bi-eye me-2" />
                    Buka Bukti Transfer
                  </a>
                )}

                <label className="form-label fw-semibold">
                  Catatan verifikasi
                </label>
                <textarea
                  className="form-control"
                  rows={3}
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  placeholder="Catatan atau alasan penolakan..."
                />
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  disabled={isPending}
                  onClick={() => setSelected(null)}
                >
                  Tutup
                </button>

                <button
                  type="button"
                  className="btn btn-danger"
                  disabled={isPending}
                  onClick={() => proses("tolak")}
                >
                  Tolak
                </button>

                <button
                  type="button"
                  className="btn btn-success"
                  disabled={isPending || !selected.bukti_transfer}
                  onClick={() => proses("terima")}
                >
                  {isPending ? "Memproses..." : "Terima Pembayaran"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
