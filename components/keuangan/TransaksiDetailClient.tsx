"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Swal from "sweetalert2";
import { batalkanTransaksi } from "@/app/actions/keuangan/transaksi";
import { bulan, rupiah } from "@/lib/keuangan/format";

interface DetailItem {
  id: number;
  tagihan_id: number;
  nomor_tagihan: string;
  nama_pembayaran: string;
  periode_bulan: number | null;
  periode_tahun: number;
  jumlah_dibayar: number | string;
}

interface WebhookLog {
  id: number;
  referensi: string | null;
  valid: number;
  status_proses: string;
  pesan_error: string | null;
  diterima_pada: string;
}

interface TransaksiDetailData {
  id: number;
  kode_transaksi: string;
  santri_id: number;
  nis: string;
  nama_santri: string;
  no_hp: string | null;
  metode: "kaserapay" | "tunai" | "transfer_manual";
  total_bayar: number | string;
  biaya_admin: number | string;
  status: "menunggu" | "berhasil" | "gagal" | "kedaluwarsa" | "dibatalkan";
  kaserapay_referensi: string | null;
  kaserapay_channel: string | null;
  nomor_va: string | null;
  url_pembayaran: string | null;
  kedaluwarsa_pada: string | null;
  dibayar_pada: string | null;
  dibuat_pada: string;
  bukti_transfer: string | null;
  nama_pencatat: string | null;
  catatan: string | null;
  detail: DetailItem[];
  kuitansi: {
    id: number;
    nomor_kuitansi: string;
    diterbitkan_pada: string;
  } | null;
  webhookLogs: WebhookLog[];
}

const statusBadge: Record<string, string> = {
  menunggu: "bg-warning text-dark",
  berhasil: "bg-success",
  gagal: "bg-danger",
  kedaluwarsa: "bg-secondary",
  dibatalkan: "bg-dark",
};

const metodeLabel: Record<string, string> = {
  kaserapay: "KaseraPay",
  tunai: "Tunai",
  transfer_manual: "Transfer Manual",
};

function formatDateTime(value: string | null) {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(d);
}

export default function TransaksiDetailClient({
  data,
}: {
  data: TransaksiDetailData;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  async function handleBatalkan() {
    const result = await Swal.fire({
      title: "Batalkan Transaksi?",
      input: "text",
      inputLabel: "Alasan pembatalan (opsional)",
      inputPlaceholder: "Contoh: Santri salah pilih tagihan",
      showCancelButton: true,
      confirmButtonText: "Ya, Batalkan",
      cancelButtonText: "Tutup",
      confirmButtonColor: "#dc3545",
    });

    if (!result.isConfirmed) return;

    startTransition(async () => {
      const res = await batalkanTransaksi(data.id, result.value || undefined);
      if (!res.success) {
        Swal.fire("Gagal", res.message, "error");
        return;
      }
      await Swal.fire("Berhasil", res.message, "success");
      router.refresh();
    });
  }

  return (
    <div className="row g-4">
      <div className="col-lg-8">
        <div className="card border-0 shadow-sm mb-4">
          <div className="card-header bg-white py-3 d-flex justify-content-between align-items-center flex-wrap gap-2">
            <div>
              <h5 className="fw-bold mb-0">{data.kode_transaksi}</h5>
              <small className="text-secondary">
                Dibuat pada {formatDateTime(data.dibuat_pada)}
              </small>
            </div>
            <span className={`badge ${statusBadge[data.status] ?? "bg-secondary"} fs-6`}>
              {data.status.toUpperCase()}
            </span>
          </div>

          <div className="card-body">
            <div className="row g-3 mb-4">
              <div className="col-sm-6">
                <div className="small text-secondary">Santri</div>
                <div className="fw-semibold">{data.nama_santri}</div>
                <small className="text-secondary">NIS: {data.nis}</small>
              </div>
              <div className="col-sm-6">
                <div className="small text-secondary">Metode Pembayaran</div>
                <div className="fw-semibold">
                  {metodeLabel[data.metode] ?? data.metode}
                  {data.kaserapay_channel ? ` (${data.kaserapay_channel})` : ""}
                </div>
                {data.nama_pencatat && (
                  <small className="text-secondary">
                    Dicatat oleh: {data.nama_pencatat}
                  </small>
                )}
              </div>

              <div className="col-sm-6">
                <div className="small text-secondary">Total Bayar</div>
                <div className="fs-5 fw-bold text-success">
                  {rupiah(data.total_bayar)}
                </div>
                {Number(data.biaya_admin) > 0 && (
                  <small className="text-secondary">
                    Biaya admin (ditanggung ponpes): {rupiah(data.biaya_admin)}
                  </small>
                )}
              </div>

              <div className="col-sm-6">
                <div className="small text-secondary">Waktu Dibayar</div>
                <div className="fw-semibold">
                  {formatDateTime(data.dibayar_pada)}
                </div>
                {data.kedaluwarsa_pada && data.status === "menunggu" && (
                  <small className="text-warning">
                    Kedaluwarsa: {formatDateTime(data.kedaluwarsa_pada)}
                  </small>
                )}
              </div>

              {data.kaserapay_referensi && (
                <div className="col-sm-6">
                  <div className="small text-secondary">Referensi KaseraPay</div>
                  <div className="fw-semibold">{data.kaserapay_referensi}</div>
                </div>
              )}

              {data.nomor_va && (
                <div className="col-sm-6">
                  <div className="small text-secondary">Nomor VA</div>
                  <div className="fw-semibold">{data.nomor_va}</div>
                </div>
              )}

              {data.catatan && (
                <div className="col-12">
                  <div className="small text-secondary">Catatan</div>
                  <div className="bg-light rounded p-2 small">{data.catatan}</div>
                </div>
              )}
            </div>

            <h6 className="fw-bold mb-2">Rincian Tagihan Dibayar</h6>
            <div className="table-responsive">
              <table className="table table-sm table-bordered align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>No. Tagihan</th>
                    <th>Jenis Pembayaran</th>
                    <th>Periode</th>
                    <th className="text-end">Jumlah Dibayar</th>
                  </tr>
                </thead>
                <tbody>
                  {data.detail.map((item) => (
                    <tr key={item.id}>
                      <td>{item.nomor_tagihan}</td>
                      <td>{item.nama_pembayaran}</td>
                      <td>
                        {item.periode_bulan
                          ? `${bulan(item.periode_bulan)} ${item.periode_tahun}`
                          : item.periode_tahun}
                      </td>
                      <td className="text-end fw-semibold">
                        {rupiah(item.jumlah_dibayar)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {data.metode === "kaserapay" && (
          <div className="card border-0 shadow-sm">
            <div className="card-header bg-white py-3 d-flex justify-content-between align-items-center">
              <h6 className="fw-bold mb-0">Riwayat Webhook KaseraPay</h6>
              <Link
                href="/admin/transaksi/webhook"
                className="btn btn-sm btn-outline-secondary"
              >
                Semua Log Webhook
              </Link>
            </div>
            <div className="table-responsive">
              <table className="table table-sm align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th className="ps-3">Waktu</th>
                    <th>Referensi</th>
                    <th>Signature</th>
                    <th>Status</th>
                    <th>Keterangan</th>
                  </tr>
                </thead>
                <tbody>
                  {data.webhookLogs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="text-center py-4 text-secondary">
                        Belum ada log webhook untuk transaksi ini.
                      </td>
                    </tr>
                  ) : (
                    data.webhookLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="ps-3 small">
                          {formatDateTime(log.diterima_pada)}
                        </td>
                        <td className="small">{log.referensi ?? "-"}</td>
                        <td>
                          <span
                            className={`badge ${log.valid ? "bg-success" : "bg-danger"}`}
                          >
                            {log.valid ? "Valid" : "Tidak Valid"}
                          </span>
                        </td>
                        <td>
                          <span className="badge bg-light text-dark border">
                            {log.status_proses}
                          </span>
                        </td>
                        <td className="small text-secondary">
                          {log.pesan_error ?? "-"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <div className="col-lg-4">
        {data.kuitansi && (
          <div className="card border-0 shadow-sm mb-4">
            <div className="card-body">
              <h6 className="fw-bold mb-2">Kuitansi Resmi</h6>
              <p className="mb-1 fw-semibold text-primary">
                {data.kuitansi.nomor_kuitansi}
              </p>
              <p className="small text-secondary mb-3">
                Diterbitkan: {formatDateTime(data.kuitansi.diterbitkan_pada)}
              </p>
              <a
                href={`/api/admin/kuitansi/${data.kuitansi.id}/pdf`}
                target="_blank"
                rel="noreferrer"
                className="btn btn-danger w-100"
              >
                <i className="bi bi-file-earmark-pdf me-1" />
                Unduh Kuitansi PDF
              </a>
            </div>
          </div>
        )}

        {data.metode === "transfer_manual" && (
          <div className="card border-0 shadow-sm mb-4">
            <div className="card-body">
              <h6 className="fw-bold mb-2">Bukti Transfer Manual</h6>
              {data.bukti_transfer ? (
                <a
                  href={`/api/admin/transaksi/${data.id}/bukti`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-outline-primary w-100"
                >
                  <i className="bi bi-file-earmark-image me-1" />
                  Buka Bukti Transfer
                </a>
              ) : (
                <span className="text-secondary small">
                  Tidak ada bukti transfer terlampir.
                </span>
              )}

              {data.status === "menunggu" && (
                <Link
                  href="/admin/verifikasi"
                  className="btn btn-primary w-100 mt-2"
                >
                  <i className="bi bi-shield-check me-1" />
                  Proses di Halaman Verifikasi
                </Link>
              )}
            </div>
          </div>
        )}

        {data.status === "menunggu" && (
          <div className="card border-0 shadow-sm">
            <div className="card-body">
              <h6 className="fw-bold mb-2">Tindakan Admin</h6>
              <p className="small text-secondary">
                Transaksi yang masih menunggu dapat dibatalkan apabila diperlukan.
              </p>
              <button
                type="button"
                className="btn btn-outline-danger w-100"
                disabled={isPending}
                onClick={handleBatalkan}
              >
                <i className="bi bi-x-circle me-1" />
                {isPending ? "Memproses..." : "Batalkan Transaksi"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
