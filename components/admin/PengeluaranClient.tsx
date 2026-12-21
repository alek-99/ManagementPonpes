"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Swal from "sweetalert2";
import {
  tambahPengeluaran,
  updatePengeluaran,
  hapusPengeluaran,
  tambahKategoriPengeluaran,
  updateKategoriPengeluaran,
  hapusKategoriPengeluaran,
  type KategoriPengeluaranItem,
  type PengeluaranItem,
} from "@/app/actions/keuangan/pengeluaran";
import { rupiah, tanggal } from "@/lib/keuangan/format";

interface Props {
  data: PengeluaranItem[];
  kategori: KategoriPengeluaranItem[];
  total: number;
  halaman: number;
  totalHalaman: number;
  ringkasan: {
    totalBulanIni: number;
    totalFilter: number;
    jumlahTransaksi: number;
  };
  initialFilters: {
    pencarian: string;
    kategoriId: string;
    dari: string;
    sampai: string;
  };
}

export default function PengeluaranClient({
  data,
  kategori,
  total,
  halaman,
  totalHalaman,
  ringkasan,
  initialFilters,
}: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<"pengeluaran" | "kategori">("pengeluaran");
  const [isPending, startTransition] = useTransition();

  // Filter states
  const [pencarian, setPencarian] = useState(initialFilters.pencarian);
  const [kategoriId, setKategoriId] = useState(initialFilters.kategoriId);
  const [dari, setDari] = useState(initialFilters.dari);
  const [sampai, setSampai] = useState(initialFilters.sampai);

  // Modal Pengeluaran
  const [showPengeluaranModal, setShowPengeluaranModal] = useState(false);
  const [editPengeluaran, setEditPengeluaran] =
    useState<PengeluaranItem | null>(null);

  // Modal Kategori
  const [showKategoriModal, setShowKategoriModal] = useState(false);
  const [editKategori, setEditKategori] =
    useState<KategoriPengeluaranItem | null>(null);

  const todayStr = new Date().toISOString().slice(0, 10);

  function applyFilter(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (pencarian.trim()) params.set("pencarian", pencarian.trim());
    if (kategoriId) params.set("kategoriId", kategoriId);
    if (dari) params.set("dari", dari);
    if (sampai) params.set("sampai", sampai);
    params.set("halaman", "1");
    router.push(`/admin/pengeluaran?${params.toString()}`);
  }

  function resetFilter() {
    setPencarian("");
    setKategoriId("");
    setDari("");
    setSampai("");
    router.push("/admin/pengeluaran");
  }

  function buildPageHref(targetPage: number) {
    const params = new URLSearchParams();
    if (initialFilters.pencarian)
      params.set("pencarian", initialFilters.pencarian);
    if (initialFilters.kategoriId)
      params.set("kategoriId", initialFilters.kategoriId);
    if (initialFilters.dari) params.set("dari", initialFilters.dari);
    if (initialFilters.sampai) params.set("sampai", initialFilters.sampai);
    params.set("halaman", String(targetPage));
    return `/admin/pengeluaran?${params.toString()}`;
  }

  function openAddPengeluaran() {
    setEditPengeluaran(null);
    setShowPengeluaranModal(true);
  }

  function openEditPengeluaran(item: PengeluaranItem) {
    setEditPengeluaran(item);
    setShowPengeluaranModal(true);
  }

  function handleSavePengeluaran(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    startTransition(async () => {
      const res = editPengeluaran
        ? await updatePengeluaran(editPengeluaran.id, formData)
        : await tambahPengeluaran(formData);

      if (!res.success) {
        Swal.fire("Gagal", res.message, "error");
        return;
      }

      setShowPengeluaranModal(false);
      await Swal.fire("Berhasil", res.message, "success");
      router.refresh();
    });
  }

  async function handleDeletePengeluaran(item: PengeluaranItem) {
    const confirm = await Swal.fire({
      title: "Hapus Pengeluaran?",
      text: `Hapus "${item.uraian}" (${rupiah(item.nominal)})?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Ya, Hapus",
      cancelButtonText: "Batal",
      confirmButtonColor: "#dc3545",
    });

    if (!confirm.isConfirmed) return;

    startTransition(async () => {
      const res = await hapusPengeluaran(item.id);
      if (!res.success) {
        Swal.fire("Gagal", res.message, "error");
        return;
      }
      await Swal.fire("Berhasil", res.message, "success");
      router.refresh();
    });
  }

  function openAddKategori() {
    setEditKategori(null);
    setShowKategoriModal(true);
  }

  function openEditKategori(item: KategoriPengeluaranItem) {
    setEditKategori(item);
    setShowKategoriModal(true);
  }

  function handleSaveKategori(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    startTransition(async () => {
      const res = editKategori
        ? await updateKategoriPengeluaran(editKategori.id, formData)
        : await tambahKategoriPengeluaran(formData);

      if (!res.success) {
        Swal.fire("Gagal", res.message, "error");
        return;
      }

      setShowKategoriModal(false);
      await Swal.fire("Berhasil", res.message, "success");
      router.refresh();
    });
  }

  async function handleDeleteKategori(item: KategoriPengeluaranItem) {
    const confirm = await Swal.fire({
      title: "Hapus Kategori?",
      text: `Hapus kategori "${item.nama}"?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Ya, Hapus",
      cancelButtonText: "Batal",
      confirmButtonColor: "#dc3545",
    });

    if (!confirm.isConfirmed) return;

    startTransition(async () => {
      const res = await hapusKategoriPengeluaran(item.id);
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
      {/* Ringkasan */}
      <div className="row g-3 mb-4">
        <div className="col-md-4">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body d-flex align-items-center gap-3">
              <div className="rounded-3 bg-danger bg-opacity-10 text-danger p-3">
                <i className="bi bi-cash-stack fs-4" />
              </div>
              <div>
                <div className="small text-secondary">
                  Pengeluaran Bulan Ini
                </div>
                <div className="fs-5 fw-bold">
                  {rupiah(ringkasan.totalBulanIni)}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="col-md-4">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body d-flex align-items-center gap-3">
              <div className="rounded-3 bg-primary bg-opacity-10 text-primary p-3">
                <i className="bi bi-funnel fs-4" />
              </div>
              <div>
                <div className="small text-secondary">
                  Total Sesuai Filter ({ringkasan.jumlahTransaksi} item)
                </div>
                <div className="fs-5 fw-bold">
                  {rupiah(ringkasan.totalFilter)}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="col-md-4">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body d-flex align-items-center gap-3">
              <div className="rounded-3 bg-secondary bg-opacity-10 text-secondary p-3">
                <i className="bi bi-tags fs-4" />
              </div>
              <div>
                <div className="small text-secondary">Kategori Pengeluaran</div>
                <div className="fs-5 fw-bold">{kategori.length} Kategori</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <ul className="nav nav-tabs mb-3">
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${tab === "pengeluaran" ? "active fw-semibold" : ""}`}
            onClick={() => setTab("pengeluaran")}
          >
            <i className="bi bi-list-ul me-1" />
            Daftar Pengeluaran
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${tab === "kategori" ? "active fw-semibold" : ""}`}
            onClick={() => setTab("kategori")}
          >
            <i className="bi bi-tags me-1" />
            Kategori Pengeluaran ({kategori.length})
          </button>
        </li>
      </ul>

      {tab === "pengeluaran" ? (
        <>
          <div className="card border-0 shadow-sm mb-4">
            <div className="card-body">
              <form onSubmit={applyFilter} className="row g-2 align-items-end">
                <div className="col-md-3">
                  <label className="form-label small fw-semibold">
                    Cari Uraian / Kategori
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Kata kunci..."
                    value={pencarian}
                    onChange={(e) => setPencarian(e.target.value)}
                  />
                </div>

                <div className="col-md-3">
                  <label className="form-label small fw-semibold">
                    Kategori
                  </label>
                  <select
                    className="form-select"
                    value={kategoriId}
                    onChange={(e) => setKategoriId(e.target.value)}
                  >
                    <option value="">Semua Kategori</option>
                    {kategori.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.nama}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-md-2">
                  <label className="form-label small fw-semibold">Dari</label>
                  <input
                    type="date"
                    className="form-control"
                    value={dari}
                    onChange={(e) => setDari(e.target.value)}
                  />
                </div>

                <div className="col-md-2">
                  <label className="form-label small fw-semibold">Sampai</label>
                  <input
                    type="date"
                    className="form-control"
                    value={sampai}
                    onChange={(e) => setSampai(e.target.value)}
                  />
                </div>

                <div className="col-md-2 d-flex gap-2">
                  <button type="submit" className="btn btn-primary w-100">
                    Filter
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={resetFilter}
                    title="Reset filter"
                  >
                    <i className="bi bi-arrow-counterclockwise" />
                  </button>
                </div>
              </form>
            </div>
          </div>

          <div className="card border-0 shadow-sm">
            <div className="card-header bg-white py-3 d-flex justify-content-between align-items-center">
              <h5 className="fw-bold mb-0">Catatan Kas Keluar</h5>
              <button
                type="button"
                className="btn btn-primary"
                onClick={openAddPengeluaran}
              >
                <i className="bi bi-plus-lg me-1" />
                Catat Pengeluaran
              </button>
            </div>

            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th className="ps-3">Tanggal</th>
                    <th>Kategori</th>
                    <th>Uraian</th>
                    <th>Nominal</th>
                    <th>Bukti</th>
                    <th>Pencatat</th>
                    <th className="text-end pe-3">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {data.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-5 text-secondary">
                        Belum ada catatan pengeluaran.
                      </td>
                    </tr>
                  ) : (
                    data.map((item) => (
                      <tr key={item.id}>
                        <td className="ps-3 small">
                          {tanggal(item.tanggal)}
                        </td>
                        <td>
                          <span className="badge bg-light text-dark border">
                            {item.nama_kategori}
                          </span>
                        </td>
                        <td>{item.uraian}</td>
                        <td className="fw-semibold text-danger">
                          {rupiah(item.nominal)}
                        </td>
                        <td>
                          {item.bukti ? (
                            <a
                              href={`/api/admin/pengeluaran/${item.id}/bukti`}
                              target="_blank"
                              rel="noreferrer"
                              className="btn btn-sm btn-outline-primary"
                            >
                              <i className="bi bi-paperclip me-1" />
                              Lihat
                            </a>
                          ) : (
                            <span className="text-secondary small">-</span>
                          )}
                        </td>
                        <td className="small text-secondary">
                          {item.nama_pencatat ?? "-"}
                        </td>
                        <td className="text-end pe-3">
                          <div className="btn-group btn-group-sm">
                            <button
                              type="button"
                              className="btn btn-outline-secondary"
                              onClick={() => openEditPengeluaran(item)}
                            >
                              <i className="bi bi-pencil" />
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline-danger"
                              disabled={isPending}
                              onClick={() => handleDeletePengeluaran(item)}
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

            <div className="card-footer bg-white d-flex flex-wrap justify-content-between align-items-center gap-2">
              <small className="text-secondary">
                Total {total} catatan pengeluaran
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
        </>
      ) : (
        <div className="card border-0 shadow-sm">
          <div className="card-header bg-white py-3 d-flex justify-content-between align-items-center">
            <h5 className="fw-bold mb-0">Master Kategori Pengeluaran</h5>
            <button
              type="button"
              className="btn btn-primary"
              onClick={openAddKategori}
            >
              <i className="bi bi-plus-lg me-1" />
              Tambah Kategori
            </button>
          </div>
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th className="ps-3">Nama Kategori</th>
                  <th>Jumlah Transaksi</th>
                  <th className="text-end pe-3">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {kategori.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="text-center py-5 text-secondary">
                      Belum ada kategori pengeluaran.
                    </td>
                  </tr>
                ) : (
                  kategori.map((item) => (
                    <tr key={item.id}>
                      <td className="ps-3 fw-semibold">{item.nama}</td>
                      <td>{item.jumlah_pengeluaran}</td>
                      <td className="text-end pe-3">
                        <div className="btn-group btn-group-sm">
                          <button
                            type="button"
                            className="btn btn-outline-secondary"
                            onClick={() => openEditKategori(item)}
                          >
                            <i className="bi bi-pencil" />
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline-danger"
                            disabled={isPending || item.jumlah_pengeluaran > 0}
                            onClick={() => handleDeleteKategori(item)}
                            title={
                              item.jumlah_pengeluaran > 0
                                ? "Tidak bisa dihapus karena masih digunakan"
                                : "Hapus kategori"
                            }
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
      )}

      {/* Modal Tambah / Edit Pengeluaran */}
      {showPengeluaranModal && (
        <div
          className="modal d-block"
          tabIndex={-1}
          role="dialog"
          style={{ backgroundColor: "rgba(0,0,0,.5)" }}
        >
          <div className="modal-dialog modal-dialog-centered">
            <form
              className="modal-content"
              onSubmit={handleSavePengeluaran}
            >
              <div className="modal-header">
                <h5 className="modal-title fw-bold">
                  {editPengeluaran ? "Edit Pengeluaran" : "Catat Pengeluaran"}
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  disabled={isPending}
                  onClick={() => setShowPengeluaranModal(false)}
                />
              </div>
              <div className="modal-body">
                <div className="mb-3">
                  <label className="form-label fw-semibold">Kategori *</label>
                  <select
                    name="kategori_pengeluaran_id"
                    className="form-select"
                    required
                    defaultValue={
                      editPengeluaran?.kategori_pengeluaran_id ?? ""
                    }
                  >
                    <option value="">-- Pilih Kategori --</option>
                    {kategori.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.nama}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="row g-3 mb-3">
                  <div className="col-sm-6">
                    <label className="form-label fw-semibold">Tanggal *</label>
                    <input
                      type="date"
                      name="tanggal"
                      className="form-control"
                      required
                      defaultValue={editPengeluaran?.tanggal ?? todayStr}
                    />
                  </div>
                  <div className="col-sm-6">
                    <label className="form-label fw-semibold">
                      Nominal (Rp) *
                    </label>
                    <input
                      type="number"
                      name="nominal"
                      className="form-control"
                      min={1}
                      step="1"
                      required
                      defaultValue={editPengeluaran?.nominal ?? ""}
                    />
                  </div>
                </div>

                <div className="mb-3">
                  <label className="form-label fw-semibold">Uraian *</label>
                  <input
                    type="text"
                    name="uraian"
                    className="form-control"
                    maxLength={255}
                    required
                    placeholder="Contoh: Belanja bahan dapur bulan Desember"
                    defaultValue={editPengeluaran?.uraian ?? ""}
                  />
                </div>

                <div className="mb-0">
                  <label className="form-label fw-semibold">
                    Bukti / Nota (JPG, PNG, PDF maks 5MB)
                  </label>
                  <input
                    type="file"
                    name="bukti"
                    className="form-control"
                    accept="image/jpeg,image/png,application/pdf"
                  />
                  {editPengeluaran?.bukti && (
                    <small className="text-secondary d-block mt-1">
                      Kosongkan jika tidak ingin mengganti bukti yang sudah ada.
                    </small>
                  )}
                </div>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  disabled={isPending}
                  onClick={() => setShowPengeluaranModal(false)}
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

      {/* Modal Tambah / Edit Kategori */}
      {showKategoriModal && (
        <div
          className="modal d-block"
          tabIndex={-1}
          role="dialog"
          style={{ backgroundColor: "rgba(0,0,0,.5)" }}
        >
          <div className="modal-dialog modal-dialog-centered">
            <form className="modal-content" onSubmit={handleSaveKategori}>
              <div className="modal-header">
                <h5 className="modal-title fw-bold">
                  {editKategori
                    ? "Edit Kategori Pengeluaran"
                    : "Tambah Kategori Pengeluaran"}
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  disabled={isPending}
                  onClick={() => setShowKategoriModal(false)}
                />
              </div>
              <div className="modal-body">
                <label className="form-label fw-semibold">
                  Nama Kategori *
                </label>
                <input
                  type="text"
                  name="nama"
                  className="form-control"
                  maxLength={80}
                  required
                  placeholder="Contoh: Operasional Dapur"
                  defaultValue={editKategori?.nama ?? ""}
                />
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  disabled={isPending}
                  onClick={() => setShowKategoriModal(false)}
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
