"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Swal from "sweetalert2";
import {
  kirimPesanManual,
  kirimUlangNotifikasi,
  prosesAntrianWa,
  batalkanNotifikasi,
  type NotifikasiWaItem,
} from "@/app/actions/komunikasi/notifikasi";
import type { TemplateNotifikasiItem } from "@/app/actions/komunikasi/template";

interface WaliOption {
  wali_id: number;
  santri_id: number;
  nama_wali: string;
  hubungan: string;
  no_whatsapp: string;
  nama_santri: string;
  nis: string;
}

interface Props {
  data: NotifikasiWaItem[];
  total: number;
  halaman: number;
  totalHalaman: number;
  statistik: {
    antrian: number;
    terkirim: number;
    gagal: number;
    dibatalkan: number;
  };
  waliOptions: WaliOption[];
  templates: TemplateNotifikasiItem[];
  initialFilters: {
    pencarian: string;
    status: string;
    jenis: string;
  };
}

const statusBadge: Record<string, string> = {
  antrian: "bg-warning text-dark",
  terkirim: "bg-success",
  gagal: "bg-danger",
  dibatalkan: "bg-secondary",
};

const jenisLabel: Record<string, string> = {
  tagihan_baru: "Tagihan Baru",
  pengingat_jatuh_tempo: "Pengingat Jatuh Tempo",
  tunggakan: "Tunggakan",
  pembayaran_berhasil: "Pembayaran Berhasil",
  pengumuman: "Pengumuman",
  lainnya: "Lainnya",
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

export default function NotifikasiWaClient({
  data,
  total,
  halaman,
  totalHalaman,
  statistik,
  waliOptions,
  templates,
  initialFilters,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [pencarian, setPencarian] = useState(initialFilters.pencarian);
  const [status, setStatus] = useState(initialFilters.status);
  const [jenis, setJenis] = useState(initialFilters.jenis);

  const [selected, setSelected] = useState<NotifikasiWaItem | null>(null);
  const [showSendModal, setShowSendModal] = useState(false);
  const [selectedWali, setSelectedWali] = useState("");
  const [nomorManual, setNomorManual] = useState("");
  const [pesanModal, setPesanModal] = useState("");

  function applyFilter(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (pencarian.trim()) params.set("pencarian", pencarian.trim());
    if (status) params.set("status", status);
    if (jenis) params.set("jenis", jenis);
    params.set("halaman", "1");
    router.push(`/admin/notifikasi?${params.toString()}`);
  }

  function buildPageHref(targetPage: number) {
    const params = new URLSearchParams();
    if (initialFilters.pencarian)
      params.set("pencarian", initialFilters.pencarian);
    if (initialFilters.status) params.set("status", initialFilters.status);
    if (initialFilters.jenis) params.set("jenis", initialFilters.jenis);
    params.set("halaman", String(targetPage));
    return `/admin/notifikasi?${params.toString()}`;
  }

  function handleProsesAntrian() {
    startTransition(async () => {
      const res = await prosesAntrianWa(10);
      await Swal.fire(
        res.success ? "Selesai" : "Gagal",
        res.message,
        res.success ? "success" : "error"
      );
      router.refresh();
    });
  }

  function handleRetry(item: NotifikasiWaItem) {
    startTransition(async () => {
      const res = await kirimUlangNotifikasi(item.id);
      await Swal.fire(
        res.success ? "Terkirim" : "Gagal",
        res.message,
        res.success ? "success" : "error"
      );
      router.refresh();
    });
  }

  async function handleCancel(item: NotifikasiWaItem) {
    const confirm = await Swal.fire({
      title: "Batalkan Notifikasi?",
      text: `Batalkan pengiriman ke ${item.nomor_tujuan}?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Ya, Batalkan",
      cancelButtonText: "Tutup",
    });
    if (!confirm.isConfirmed) return;

    startTransition(async () => {
      const res = await batalkanNotifikasi(item.id);
      if (!res.success) {
        Swal.fire("Gagal", res.message, "error");
        return;
      }
      router.refresh();
    });
  }

  function handleSendManual(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    startTransition(async () => {
      const res = await kirimPesanManual(formData);
      if (!res.success) {
        Swal.fire("Perhatian", res.message, "warning");
        router.refresh();
        return;
      }
      setShowSendModal(false);
      await Swal.fire("Berhasil", res.message, "success");
      router.refresh();
    });
  }

  return (
    <>
      {/* Ringkasan Status */}
      <div className="row g-3 mb-4">
        <div className="col-sm-6 col-xl-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body d-flex align-items-center gap-3">
              <div className="rounded-3 bg-warning bg-opacity-10 text-warning p-3">
                <i className="bi bi-hourglass-split fs-4" />
              </div>
              <div>
                <div className="small text-secondary">Dalam Antrian</div>
                <div className="fs-5 fw-bold">{statistik.antrian}</div>
              </div>
            </div>
          </div>
        </div>
        <div className="col-sm-6 col-xl-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body d-flex align-items-center gap-3">
              <div className="rounded-3 bg-success bg-opacity-10 text-success p-3">
                <i className="bi bi-check-circle fs-4" />
              </div>
              <div>
                <div className="small text-secondary">Terkirim</div>
                <div className="fs-5 fw-bold text-success">
                  {statistik.terkirim}
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="col-sm-6 col-xl-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body d-flex align-items-center gap-3">
              <div className="rounded-3 bg-danger bg-opacity-10 text-danger p-3">
                <i className="bi bi-x-circle fs-4" />
              </div>
              <div>
                <div className="small text-secondary">Gagal</div>
                <div className="fs-5 fw-bold text-danger">
                  {statistik.gagal}
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="col-sm-6 col-xl-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body d-flex align-items-center gap-3">
              <div className="rounded-3 bg-secondary bg-opacity-10 text-secondary p-3">
                <i className="bi bi-slash-circle fs-4" />
              </div>
              <div>
                <div className="small text-secondary">Dibatalkan</div>
                <div className="fs-5 fw-bold">{statistik.dibatalkan}</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Filter & Actions */}
      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body">
          <form onSubmit={applyFilter} className="row g-2 align-items-end">
            <div className="col-md-4">
              <label className="form-label small fw-semibold">
                Cari Nomor / Santri / Isi Pesan
              </label>
              <input
                type="text"
                className="form-control"
                placeholder="628xxx, nama santri, NIS..."
                value={pencarian}
                onChange={(e) => setPencarian(e.target.value)}
              />
            </div>

            <div className="col-md-2">
              <label className="form-label small fw-semibold">Status</label>
              <select
                className="form-select"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="">Semua</option>
                <option value="antrian">Antrian</option>
                <option value="terkirim">Terkirim</option>
                <option value="gagal">Gagal</option>
                <option value="dibatalkan">Dibatalkan</option>
              </select>
            </div>

            <div className="col-md-3">
              <label className="form-label small fw-semibold">Jenis</label>
              <select
                className="form-select"
                value={jenis}
                onChange={(e) => setJenis(e.target.value)}
              >
                <option value="">Semua Jenis</option>
                <option value="tagihan_baru">Tagihan Baru</option>
                <option value="pengingat_jatuh_tempo">Pengingat Tempo</option>
                <option value="tunggakan">Tunggakan</option>
                <option value="pembayaran_berhasil">Pembayaran Berhasil</option>
                <option value="pengumuman">Pengumuman</option>
                <option value="lainnya">Lainnya</option>
              </select>
            </div>

            <div className="col-md-3 d-flex gap-2">
              <button type="submit" className="btn btn-primary flex-fill">
                Filter
              </button>
              <Link
                href="/admin/notifikasi"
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
          <h5 className="fw-bold mb-0">Antrian & Log WhatsApp (Fonnte)</h5>
          <div className="d-flex gap-2">
            <button
              type="button"
              className="btn btn-outline-success"
              disabled={isPending || statistik.antrian === 0}
              onClick={handleProsesAntrian}
            >
              <i className="bi bi-send-check me-1" />
              Proses Antrian ({Math.min(10, statistik.antrian)})
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setSelectedWali("");
                setNomorManual("");
                setPesanModal("");
                setShowSendModal(true);
              }}
            >
              <i className="bi bi-plus-lg me-1" />
              Kirim Pesan Manual
            </button>
          </div>
        </div>

        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th className="ps-3">Penerima</th>
                <th>Jenis</th>
                <th>Pesan</th>
                <th>Status</th>
                <th>Waktu</th>
                <th className="text-end pe-3">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {data.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-5 text-secondary">
                    Belum ada riwayat notifikasi WhatsApp.
                  </td>
                </tr>
              ) : (
                data.map((item) => (
                  <tr key={item.id}>
                    <td className="ps-3">
                      <div className="fw-semibold">{item.nomor_tujuan}</div>
                      <small className="text-secondary">
                        {item.nama_santri
                          ? `${item.nama_santri} (${item.nis})`
                          : item.nama_wali ?? "-"}
                      </small>
                    </td>
                    <td>
                      <span className="badge bg-light text-dark border">
                        {jenisLabel[item.jenis] ?? item.jenis}
                      </span>
                    </td>
                    <td className="small" style={{ maxWidth: 300 }}>
                      {item.pesan.length > 70
                        ? `${item.pesan.slice(0, 70)}...`
                        : item.pesan}
                    </td>
                    <td>
                      <span
                        className={`badge ${statusBadge[item.status] ?? "bg-secondary"}`}
                      >
                        {item.status}
                      </span>
                      {item.jumlah_percobaan > 0 && (
                        <small className="text-secondary d-block">
                          Percobaan: {item.jumlah_percobaan}x
                        </small>
                      )}
                    </td>
                    <td className="small text-secondary">
                      {formatDateTime(item.dikirim_pada ?? item.dibuat_pada)}
                    </td>
                    <td className="text-end pe-3">
                      <div className="btn-group btn-group-sm">
                        <button
                          type="button"
                          className="btn btn-outline-primary"
                          onClick={() => setSelected(item)}
                          title="Detail & Respons API"
                        >
                          <i className="bi bi-eye" />
                        </button>
                        {(item.status === "gagal" ||
                          item.status === "antrian") && (
                          <>
                            <button
                              type="button"
                              className="btn btn-outline-success"
                              disabled={isPending}
                              onClick={() => handleRetry(item)}
                              title="Kirim Sekarang / Ulang"
                            >
                              <i className="bi bi-arrow-repeat" />
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline-danger"
                              disabled={isPending}
                              onClick={() => handleCancel(item)}
                              title="Batalkan"
                            >
                              <i className="bi bi-x-lg" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="card-footer bg-white d-flex flex-wrap justify-content-between align-items-center gap-2">
          <small className="text-secondary">Total {total} notifikasi</small>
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

      {/* Modal Detail & Respons Fonnte */}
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
                  Detail Notifikasi #{selected.id}
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setSelected(null)}
                />
              </div>
              <div className="modal-body">
                <div className="mb-3">
                  <div className="small text-secondary">Isi Pesan</div>
                  <div
                    className="bg-light rounded p-3 small"
                    style={{ whiteSpace: "pre-wrap" }}
                  >
                    {selected.pesan}
                  </div>
                </div>
                {selected.fonnte_id && (
                  <p className="small mb-2">
                    <strong>Fonnte ID:</strong> {selected.fonnte_id}
                  </p>
                )}
                <div>
                  <div className="small text-secondary mb-1">
                    Respons API Fonnte
                  </div>
                  <pre
                    className="bg-dark text-light p-3 rounded small mb-0"
                    style={{ maxHeight: 240, overflow: "auto" }}
                  >
                    {JSON.stringify(selected.respons_api ?? {}, null, 2)}
                  </pre>
                </div>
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

      {/* Modal Kirim Pesan Manual */}
      {showSendModal && (
        <div
          className="modal d-block"
          tabIndex={-1}
          role="dialog"
          style={{ backgroundColor: "rgba(0,0,0,.5)" }}
        >
          <div className="modal-dialog modal-lg modal-dialog-centered">
            <form className="modal-content" onSubmit={handleSendManual}>
              <div className="modal-header">
                <h5 className="modal-title fw-bold">
                  Kirim Pesan WhatsApp Manual
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  disabled={isPending}
                  onClick={() => setShowSendModal(false)}
                />
              </div>

              <div className="modal-body">
                <div className="row g-3 mb-3">
                  <div className="col-md-6">
                    <label className="form-label fw-semibold">
                      Pilih Wali Santri (Opsional)
                    </label>
                    <select
                      name="wali_santri_id"
                      className="form-select"
                      value={selectedWali}
                      onChange={(e) => {
                        setSelectedWali(e.target.value);
                        const found = waliOptions.find(
                          (w) => String(w.wali_id) === e.target.value
                        );
                        if (found) setNomorManual(found.no_whatsapp);
                      }}
                    >
                      <option value="">-- Atau ketik nomor manual --</option>
                      {waliOptions.map((w) => (
                        <option key={w.wali_id} value={w.wali_id}>
                          {w.nama_santri} ({w.nis}) - {w.nama_wali} (
                          {w.hubungan})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="col-md-6">
                    <label className="form-label fw-semibold">
                      Nomor WhatsApp Tujuan *
                    </label>
                    <input
                      type="text"
                      name="nomor_tujuan"
                      className="form-control"
                      required
                      placeholder="628xxxxxxxxxx"
                      value={nomorManual}
                      onChange={(e) => setNomorManual(e.target.value)}
                    />
                  </div>
                </div>

                <div className="mb-3">
                  <label className="form-label fw-semibold">
                    Gunakan Template (Opsional)
                  </label>
                  <select
                    name="template_id"
                    className="form-select"
                    onChange={(e) => {
                      const tpl = templates.find(
                        (t) => String(t.id) === e.target.value
                      );
                      if (tpl) setPesanModal(tpl.isi_pesan);
                    }}
                  >
                    <option value="">-- Tulis pesan bebas --</option>
                    {templates
                      .filter((t) => t.aktif === 1)
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.judul} ({t.kode})
                        </option>
                      ))}
                  </select>
                </div>

                <div className="mb-3">
                  <label className="form-label fw-semibold">Isi Pesan *</label>
                  <textarea
                    name="pesan"
                    className="form-control"
                    rows={5}
                    required
                    value={pesanModal}
                    onChange={(e) => setPesanModal(e.target.value)}
                    placeholder="Tulis pesan WhatsApp..."
                  />
                </div>

                <div>
                  <label className="form-label fw-semibold">Mode Kirim</label>
                  <select
                    name="kirim_langsung"
                    className="form-select"
                    defaultValue="1"
                  >
                    <option value="1">Kirim Langsung via Fonnte</option>
                    <option value="0">Masukkan ke Antrian Saja</option>
                  </select>
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  disabled={isPending}
                  onClick={() => setShowSendModal(false)}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn btn-success"
                  disabled={isPending}
                >
                  <i className="bi bi-whatsapp me-1" />
                  {isPending ? "Memproses..." : "Kirim"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
