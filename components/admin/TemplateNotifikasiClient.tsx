"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Swal from "sweetalert2";
import {
  tambahTemplate,
  updateTemplate,
  toggleTemplateStatus,
  hapusTemplate,
  type TemplateNotifikasiItem,
} from "@/app/actions/komunikasi/template";

export default function TemplateNotifikasiClient({
  data,
}: {
  data: TemplateNotifikasiItem[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [showModal, setShowModal] = useState(false);
  const [editItem, setEditItem] = useState<TemplateNotifikasiItem | null>(null);

  function openAdd() {
    setEditItem(null);
    setShowModal(true);
  }

  function openEdit(item: TemplateNotifikasiItem) {
    setEditItem(item);
    setShowModal(true);
  }

  function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    startTransition(async () => {
      const res = editItem
        ? await updateTemplate(editItem.id, formData)
        : await tambahTemplate(formData);

      if (!res.success) {
        Swal.fire("Gagal", res.message, "error");
        return;
      }

      setShowModal(false);
      await Swal.fire("Berhasil", res.message, "success");
      router.refresh();
    });
  }

  function handleToggle(item: TemplateNotifikasiItem) {
    startTransition(async () => {
      const res = await toggleTemplateStatus(item.id);
      if (!res.success) {
        Swal.fire("Gagal", res.message, "error");
        return;
      }
      router.refresh();
    });
  }

  async function handleDelete(item: TemplateNotifikasiItem) {
    const confirm = await Swal.fire({
      title: "Hapus Template?",
      text: `Hapus template "${item.judul}" (${item.kode})?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Ya, Hapus",
      cancelButtonText: "Batal",
      confirmButtonColor: "#dc3545",
    });
    if (!confirm.isConfirmed) return;

    startTransition(async () => {
      const res = await hapusTemplate(item.id);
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
      <div className="alert alert-info small mb-4">
        <strong>Placeholder yang didukung:</strong>{" "}
        <code>{"{nama_santri}"}</code>, <code>{"{jenis_pembayaran}"}</code>,{" "}
        <code>{"{periode}"}</code>, <code>{"{nominal}"}</code>,{" "}
        <code>{"{sisa}"}</code>, <code>{"{jatuh_tempo}"}</code>,{" "}
        <code>{"{tautan_bayar}"}</code>, <code>{"{kode_transaksi}"}</code>,{" "}
        <code>{"{total_bayar}"}</code>, <code>{"{waktu_bayar}"}</code>,{" "}
        <code>{"{tautan_kuitansi}"}</code>.
      </div>

      <div className="card border-0 shadow-sm">
        <div className="card-header bg-white py-3 d-flex justify-content-between align-items-center">
          <h5 className="fw-bold mb-0">Daftar Template Pesan</h5>
          <button type="button" className="btn btn-primary" onClick={openAdd}>
            <i className="bi bi-plus-lg me-1" />
            Tambah Template
          </button>
        </div>

        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th className="ps-3">Kode</th>
                <th>Judul</th>
                <th>Isi Pesan</th>
                <th>Status</th>
                <th className="text-end pe-3">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {data.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-5 text-secondary">
                    Belum ada template pesan.
                  </td>
                </tr>
              ) : (
                data.map((item) => (
                  <tr key={item.id}>
                    <td className="ps-3">
                      <code className="fw-semibold">{item.kode}</code>
                    </td>
                    <td className="fw-semibold">{item.judul}</td>
                    <td className="small" style={{ maxWidth: 420 }}>
                      <div style={{ whiteSpace: "pre-wrap" }}>
                        {item.isi_pesan}
                      </div>
                    </td>
                    <td>
                      <button
                        type="button"
                        className={`badge border-0 ${item.aktif === 1 ? "bg-success" : "bg-secondary"}`}
                        disabled={isPending}
                        onClick={() => handleToggle(item)}
                      >
                        {item.aktif === 1 ? "Aktif" : "Nonaktif"}
                      </button>
                    </td>
                    <td className="text-end pe-3">
                      <div className="btn-group btn-group-sm">
                        <button
                          type="button"
                          className="btn btn-outline-secondary"
                          onClick={() => openEdit(item)}
                        >
                          <i className="bi bi-pencil" />
                        </button>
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

      {showModal && (
        <div
          className="modal d-block"
          tabIndex={-1}
          role="dialog"
          style={{ backgroundColor: "rgba(0,0,0,.5)" }}
        >
          <div className="modal-dialog modal-lg modal-dialog-centered">
            <form className="modal-content" onSubmit={handleSave}>
              <div className="modal-header">
                <h5 className="modal-title fw-bold">
                  {editItem ? "Edit Template Pesan" : "Tambah Template Pesan"}
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  disabled={isPending}
                  onClick={() => setShowModal(false)}
                />
              </div>

              <div className="modal-body">
                <div className="row g-3 mb-3">
                  <div className="col-md-4">
                    <label className="form-label fw-semibold">Kode *</label>
                    <input
                      type="text"
                      name="kode"
                      className="form-control"
                      maxLength={40}
                      required
                      disabled={Boolean(editItem)}
                      defaultValue={editItem?.kode ?? ""}
                      placeholder="Contoh: TAGIHAN_BARU"
                    />
                  </div>
                  <div className="col-md-5">
                    <label className="form-label fw-semibold">Judul *</label>
                    <input
                      type="text"
                      name="judul"
                      className="form-control"
                      maxLength={100}
                      required
                      defaultValue={editItem?.judul ?? ""}
                    />
                  </div>
                  <div className="col-md-3">
                    <label className="form-label fw-semibold">Status</label>
                    <select
                      name="aktif"
                      className="form-select"
                      defaultValue={String(editItem?.aktif ?? 1)}
                    >
                      <option value="1">Aktif</option>
                      <option value="0">Nonaktif</option>
                    </select>
                  </div>
                </div>

                <div className="mb-0">
                  <label className="form-label fw-semibold">Isi Pesan *</label>
                  <textarea
                    name="isi_pesan"
                    className="form-control"
                    rows={6}
                    required
                    defaultValue={editItem?.isi_pesan ?? ""}
                  />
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
                  {isPending ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
