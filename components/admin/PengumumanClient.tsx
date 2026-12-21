"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Swal from "sweetalert2";
import {
  tambahPengumuman,
  publikasikanPengumuman,
  hapusPengumuman,
  type PengumumanItem,
} from "@/app/actions/komunikasi/pengumuman";

interface Props {
  data: PengumumanItem[];
  kelasList: { id: number; nama: string }[];
  kamarList: { id: number; nama_kamar: string; gedung: string | null }[];
}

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

export default function PengumumanClient({
  data,
  kelasList,
  kamarList,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [showModal, setShowModal] = useState(false);
  const [detail, setDetail] = useState<PengumumanItem | null>(null);
  const [target, setTarget] = useState<"semua" | "kelas" | "kamar">("semua");
  const [search, setSearch] = useState("");

  const filtered = data.filter((item) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      item.judul.toLowerCase().includes(q) ||
      item.isi.toLowerCase().includes(q) ||
      String(item.nama_target ?? "").toLowerCase().includes(q)
    );
  });

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    startTransition(async () => {
      const res = await tambahPengumuman(formData);
      if (!res.success) {
        Swal.fire("Gagal", res.message, "error");
        return;
      }
      setShowModal(false);
      await Swal.fire("Berhasil", res.message, "success");
      router.refresh();
    });
  }

  async function handlePublish(item: PengumumanItem) {
    const confirm = await Swal.fire({
      title: "Publikasikan Pengumuman?",
      text:
        item.kirim_wa === 1
          ? "Pengumuman akan tampil ke santri dan notifikasi WA akan masuk antrian."
          : "Pengumuman akan tampil ke santri.",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Publikasikan",
      cancelButtonText: "Batal",
    });
    if (!confirm.isConfirmed) return;

    startTransition(async () => {
      const res = await publikasikanPengumuman(item.id);
      if (!res.success) {
        Swal.fire("Gagal", res.message, "error");
        return;
      }
      await Swal.fire("Berhasil", res.message, "success");
      router.refresh();
    });
  }

  async function handleDelete(item: PengumumanItem) {
    const confirm = await Swal.fire({
      title: "Hapus Pengumuman?",
      text: `Hapus "${item.judul}"?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Ya, Hapus",
      cancelButtonText: "Batal",
      confirmButtonColor: "#dc3545",
    });
    if (!confirm.isConfirmed) return;

    startTransition(async () => {
      const res = await hapusPengumuman(item.id);
      if (!res.success) {
        Swal.fire("Gagal", res.message, "error");
        return;
      }
      await Swal.fire("Berhasil", res.message, "success");
      router.refresh();
    });
  }

  return (
    <>
      <div className="card border-0 shadow-sm">
        <div className="card-header bg-white py-3 d-flex justify-content-between align-items-center flex-wrap gap-2">
          <div className="input-group" style={{ maxWidth: 320 }}>
            <span className="input-group-text bg-white">
              <i className="bi bi-search" />
            </span>
            <input
              type="text"
              className="form-control"
              placeholder="Cari judul atau isi pengumuman..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setTarget("semua");
              setShowModal(true);
            }}
          >
            <i className="bi bi-plus-lg me-1" />
            Buat Pengumuman
          </button>
        </div>

        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th className="ps-3">Judul</th>
                <th>Target</th>
                <th>Kirim WA</th>
                <th>Status</th>
                <th>Dibuat</th>
                <th className="text-end pe-3">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-5 text-secondary">
                    <i className="bi bi-megaphone fs-1 d-block mb-2" />
                    Belum ada pengumuman.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id}>
                    <td className="ps-3">
                      <div className="fw-semibold">{item.judul}</div>
                      <small className="text-secondary">
                        {item.isi.length > 75
                          ? `${item.isi.slice(0, 75)}...`
                          : item.isi}
                      </small>
                    </td>
                    <td>
                      <span className="badge bg-light text-dark border">
                        {item.nama_target ?? item.target}
                      </span>
                    </td>
                    <td>
                      {item.kirim_wa === 1 ? (
                        <span className="badge bg-success bg-opacity-10 text-success">
                          <i className="bi bi-whatsapp me-1" />
                          Ya ({item.jumlah_antrian_wa} antrian)
                        </span>
                      ) : (
                        <span className="badge bg-secondary bg-opacity-10 text-secondary">
                          Tidak
                        </span>
                      )}
                    </td>
                    <td>
                      {item.dipublikasi_pada ? (
                        <span className="badge bg-success">Terbit</span>
                      ) : (
                        <span className="badge bg-warning text-dark">Draf</span>
                      )}
                    </td>
                    <td className="small text-secondary">
                      {formatDateTime(item.dipublikasi_pada ?? item.dibuat_pada)}
                    </td>
                    <td className="text-end pe-3">
                      <div className="btn-group btn-group-sm">
                        <button
                          type="button"
                          className="btn btn-outline-primary"
                          onClick={() => setDetail(item)}
                        >
                          <i className="bi bi-eye" />
                        </button>
                        {!item.dipublikasi_pada && (
                          <button
                            type="button"
                            className="btn btn-outline-success"
                            disabled={isPending}
                            onClick={() => handlePublish(item)}
                            title="Publikasikan"
                          >
                            <i className="bi bi-send" />
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-outline-danger"
                          disabled={isPending}
                          onClick={() => handleDelete(item)}
                        >
                          <i className="bi bi-trash" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Buat Pengumuman */}
      {showModal && (
        <div
          className="modal d-block"
          tabIndex={-1}
          role="dialog"
          style={{ backgroundColor: "rgba(0,0,0,.5)" }}
        >
          <div className="modal-dialog modal-lg modal-dialog-centered">
            <form className="modal-content" onSubmit={handleSubmit}>
              <div className="modal-header">
                <h5 className="modal-title fw-bold">Buat Pengumuman Baru</h5>
                <button
                  type="button"
                  className="btn-close"
                  disabled={isPending}
                  onClick={() => setShowModal(false)}
                />
              </div>

              <div className="modal-body">
                <div className="mb-3">
                  <label className="form-label fw-semibold">
                    Judul Pengumuman *
                  </label>
                  <input
                    type="text"
                    name="judul"
                    className="form-control"
                    maxLength={150}
                    required
                    placeholder="Contoh: Jadwal Libur Semester Ganjil"
                  />
                </div>

                <div className="row g-3 mb-3">
                  <div className="col-md-6">
                    <label className="form-label fw-semibold">
                      Target Penerima *
                    </label>
                    <select
                      name="target"
                      className="form-select"
                      value={target}
                      onChange={(e) =>
                        setTarget(
                          e.target.value as "semua" | "kelas" | "kamar"
                        )
                      }
                    >
                      <option value="semua">Semua Santri Aktif</option>
                      <option value="kelas">Per Kelas</option>
                      <option value="kamar">Per Kamar</option>
                    </select>
                  </div>

                  {target === "kelas" && (
                    <div className="col-md-6">
                      <label className="form-label fw-semibold">
                        Pilih Kelas *
                      </label>
                      <select
                        name="target_id"
                        className="form-select"
                        required
                      >
                        <option value="">-- Pilih Kelas --</option>
                        {kelasList.map((k) => (
                          <option key={k.id} value={k.id}>
                            {k.nama}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {target === "kamar" && (
                    <div className="col-md-6">
                      <label className="form-label fw-semibold">
                        Pilih Kamar *
                      </label>
                      <select
                        name="target_id"
                        className="form-select"
                        required
                      >
                        <option value="">-- Pilih Kamar --</option>
                        {kamarList.map((km) => (
                          <option key={km.id} value={km.id}>
                            {km.gedung
                              ? `${km.gedung} - ${km.nama_kamar}`
                              : km.nama_kamar}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                <div className="mb-3">
                  <label className="form-label fw-semibold">
                    Isi Pengumuman *
                  </label>
                  <textarea
                    name="isi"
                    className="form-control"
                    rows={5}
                    required
                    placeholder="Tulis pengumuman lengkap di sini..."
                  />
                </div>

                <div className="row g-3">
                  <div className="col-md-6">
                    <label className="form-label fw-semibold">
                      Kirim Notifikasi WhatsApp (Fonnte)
                    </label>
                    <select
                      name="kirim_wa"
                      className="form-select"
                      defaultValue="1"
                    >
                      <option value="1">
                        Ya, antrikan WA ke wali santri target
                      </option>
                      <option value="0">Tidak (hanya tampil di portal)</option>
                    </select>
                  </div>
                  <div className="col-md-6">
                    <label className="form-label fw-semibold">
                      Status Publikasi
                    </label>
                    <select
                      name="publikasikan"
                      className="form-select"
                      defaultValue="1"
                    >
                      <option value="1">Publikasikan Sekarang</option>
                      <option value="0">Simpan sebagai Draf</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  disabled={isPending}
                  onClick={() => setShowModal(false)}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={isPending}
                >
                  {isPending ? "Menyimpan..." : "Simpan Pengumuman"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Detail */}
      {detail && (
        <div
          className="modal d-block"
          tabIndex={-1}
          role="dialog"
          style={{ backgroundColor: "rgba(0,0,0,.5)" }}
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title fw-bold">{detail.judul}</h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setDetail(null)}
                />
              </div>
              <div className="modal-body">
                <div className="d-flex gap-2 mb-3">
                  <span className="badge bg-light text-dark border">
                    Target: {detail.nama_target ?? detail.target}
                  </span>
                  <span
                    className={`badge ${detail.dipublikasi_pada ? "bg-success" : "bg-warning text-dark"}`}
                  >
                    {detail.dipublikasi_pada ? "Terbit" : "Draf"}
                  </span>
                </div>
                <p style={{ whiteSpace: "pre-wrap" }} className="mb-3">
                  {detail.isi}
                </p>
                <small className="text-secondary d-block">
                  Dibuat oleh: {detail.nama_pembuat ?? "Admin"} ·{" "}
                  {formatDateTime(detail.dibuat_pada)}
                </small>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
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
