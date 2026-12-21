
"use client";

import { useMemo, useState, useTransition } from "react";
import {
  tambahKeringanan,
  updateKeringanan,
  hapusKeringanan,
  ubahStatusKeringanan,
} from "@/app/actions/keuangan";
import { rupiah, tanggal } from "@/lib/keuangan/format";
import Swal from "sweetalert2";

type Santri = {
  id: number;
  nis: string;
  nama_lengkap: string;
};

type Jenis = {
  id: number;
  nama: string;
};

type Keringanan = {
  id: number;
  santri_id: number;
  jenis_pembayaran_id: number | null;
  nama_keringanan: string;
  tipe: "persen" | "nominal";
  nilai: number;
  berlaku_dari: string;
  berlaku_sampai: string | null;
  alasan: string | null;
  aktif: number;
  nis: string;
  santri_nama: string;
  kelas_nama: string | null;
  jenis_nama: string | null;
};

const empty = {
  santri_id: "",
  jenis_pembayaran_id: "",
  nama_keringanan: "",
  tipe: "persen",
  nilai: "",
  berlaku_dari: "",
  berlaku_sampai: "",
  alasan: "",
  aktif: "1",
};

export default function KeringananClient({
  data,
  santri,
  jenis,
}: {
  data: Keringanan[];
  santri: Santri[];
  jenis: Jenis[];
}) {
  const [items, setItems] = useState(data);
  const [form, setForm] = useState(empty);
  const [selected, setSelected] = useState<Keringanan | null>(null);
  const [mode, setMode] = useState<"tambah" | "edit">("tambah");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("semua");
  const [loading, startTransition] = useTransition();

  const filtered = useMemo(() => {
    return items.filter((x) => {
      const keyword = search.toLowerCase();
      const match =
        x.santri_nama.toLowerCase().includes(keyword) ||
        x.nis.toLowerCase().includes(keyword) ||
        x.nama_keringanan.toLowerCase().includes(keyword);

      const status =
        filter === "semua" ||
        (filter === "aktif" && x.aktif === 1) ||
        (filter === "nonaktif" && x.aktif === 0);

      return match && status;
    });
  }, [items, search, filter]);

  function add() {
    setMode("tambah");
    setSelected(null);
    setForm(empty);
  }

  function edit(x: Keringanan) {
    setMode("edit");
    setSelected(x);
    setForm({
      santri_id: String(x.santri_id),
      jenis_pembayaran_id: x.jenis_pembayaran_id ? String(x.jenis_pembayaran_id) : "",
      nama_keringanan: x.nama_keringanan,
      tipe: x.tipe,
      nilai: String(x.nilai),
      berlaku_dari: String(x.berlaku_dari).slice(0, 10),
      berlaku_sampai: x.berlaku_sampai ? String(x.berlaku_sampai).slice(0, 10) : "",
      alasan: x.alasan ?? "",
      aktif: String(x.aktif),
    });
  }

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);

    startTransition(async () => {
      const result = mode === "tambah"
        ? await tambahKeringanan(fd)
        : await updateKeringanan(selected!.id, fd);

      if (!result.success) {
        Swal.fire("Gagal", result.message, "error");
        return;
      }

      Swal.fire("Berhasil", result.message, "success");
      window.location.reload();
    });
  }

  async function remove(x: Keringanan) {
    const confirm = await Swal.fire({
      title: "Hapus keringanan?",
      text: `${x.nama_keringanan} - ${x.santri_nama}`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Hapus",
      cancelButtonText: "Batal",
      confirmButtonColor: "#dc3545",
    });

    if (!confirm.isConfirmed) return;

    const result = await hapusKeringanan(x.id);

    if (!result.success) {
      Swal.fire("Gagal", result.message, "error");
      return;
    }

    setItems((old) => old.filter((item) => item.id !== x.id));
    Swal.fire("Berhasil", result.message, "success");
  }

  async function toggle(x: Keringanan) {
    const result = await ubahStatusKeringanan(x.id, x.aktif ? 0 : 1);

    if (!result.success) {
      Swal.fire("Gagal", result.message, "error");
      return;
    }

    setItems((old) => old.map((item) =>
      item.id === x.id ? { ...item, aktif: x.aktif ? 0 : 1 } : item
    ));
  }

  return (
    <div className="container-fluid py-3">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
        <div>
          <h3 className="fw-bold mb-1">Keringanan Santri</h3>
          <p className="text-secondary mb-0">
            Pengelolaan beasiswa dan potongan biaya santri.
          </p>
        </div>

        <button
          className="btn btn-warning"
          data-bs-toggle="modal"
          data-bs-target="#modalKeringanan"
          onClick={add}
        >
          <i className="bi bi-plus-lg me-2" />
          Tambah Keringanan
        </button>
      </div>

      <div className="row g-3 mb-3">
        <div className="col-md-4">
          <div className="card border-0 shadow-sm">
            <div className="card-body">
              <small className="text-secondary">Total Keringanan</small>
              <h4 className="fw-bold mb-0">{items.length}</h4>
            </div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="card border-0 shadow-sm">
            <div className="card-body">
              <small className="text-secondary">Aktif</small>
              <h4 className="fw-bold text-success mb-0">
                {items.filter((x) => x.aktif).length}
              </h4>
            </div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="card border-0 shadow-sm">
            <div className="card-body">
              <small className="text-secondary">Nonaktif</small>
              <h4 className="fw-bold text-secondary mb-0">
                {items.filter((x) => !x.aktif).length}
              </h4>
            </div>
          </div>
        </div>
      </div>

      <div className="card border-0 shadow-sm">
        <div className="card-header bg-white py-3">
          <div className="row g-2">
            <div className="col-md-8">
              <input
                className="form-control"
                placeholder="Cari nama santri, NIS, atau keringanan..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="col-md-4">
              <select
                className="form-select"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                <option value="semua">Semua Status</option>
                <option value="aktif">Aktif</option>
                <option value="nonaktif">Nonaktif</option>
              </select>
            </div>
          </div>
        </div>

        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th className="ps-3">No</th>
                <th>Santri</th>
                <th>Nama Keringanan</th>
                <th>Jenis Pembayaran</th>
                <th>Nilai</th>
                <th>Masa Berlaku</th>
                <th>Status</th>
                <th className="text-end pe-3">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((x, i) => (
                <tr key={x.id}>
                  <td className="ps-3">{i + 1}</td>
                  <td>
                    <div className="fw-semibold">{x.santri_nama}</div>
                    <small className="text-secondary">
                      {x.nis} {x.kelas_nama ? `• ${x.kelas_nama}` : ""}
                    </small>
                  </td>
                  <td className="fw-semibold">{x.nama_keringanan}</td>
                  <td>{x.jenis_nama ?? "Semua pembayaran"}</td>
                  <td className="fw-semibold">
                    {x.tipe === "persen" ? `${x.nilai}%` : rupiah(x.nilai)}
                  </td>
                  <td>
                    <small>{tanggal(x.berlaku_dari)}</small>
                    <br />
                    <small className="text-secondary">
                      s/d {tanggal(x.berlaku_sampai)}
                    </small>
                  </td>
                  <td>
                    <button
                      className={`btn btn-sm ${x.aktif ? "btn-success" : "btn-secondary"}`}
                      onClick={() => toggle(x)}
                    >
                      {x.aktif ? "Aktif" : "Nonaktif"}
                    </button>
                  </td>
                  <td className="text-end pe-3">
                    <div className="btn-group btn-group-sm">
                      <button
                        className="btn btn-outline-primary"
                        data-bs-toggle="modal"
                        data-bs-target="#modalDetailKeringanan"
                        onClick={() => setSelected(x)}
                      >
                        <i className="bi bi-eye" />
                      </button>
                      <button
                        className="btn btn-outline-warning"
                        data-bs-toggle="modal"
                        data-bs-target="#modalKeringanan"
                        onClick={() => edit(x)}
                      >
                        <i className="bi bi-pencil" />
                      </button>
                      <button
                        className="btn btn-outline-danger"
                        onClick={() => remove(x)}
                      >
                        <i className="bi bi-trash" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!filtered.length && (
                <tr>
                  <td colSpan={8} className="text-center py-5 text-secondary">
                    Tidak ada data keringanan.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="card-footer bg-white small text-secondary">
          Menampilkan {filtered.length} data.
        </div>
      </div>

      <div className="modal fade" id="modalKeringanan" tabIndex={-1}>
        <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
          <div className="modal-content">
            <form onSubmit={submit}>
              <div className="modal-header">
                <h5 className="modal-title fw-bold">
                  {mode === "tambah" ? "Tambah" : "Edit"} Keringanan
                </h5>
                <button type="button" className="btn-close" data-bs-dismiss="modal" />
              </div>

              <div className="modal-body">
                <div className="row g-3">
                  <div className="col-md-6">
                    <label className="form-label fw-semibold">Santri</label>
                    <select
                      name="santri_id"
                      className="form-select"
                      required
                      value={form.santri_id}
                      onChange={(e) => setForm({ ...form, santri_id: e.target.value })}
                    >
                      <option value="">Pilih santri</option>
                      {santri.map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.nis} - {x.nama_lengkap}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="col-md-6">
                    <label className="form-label fw-semibold">Jenis Pembayaran</label>
                    <select
                      name="jenis_pembayaran_id"
                      className="form-select"
                      value={form.jenis_pembayaran_id}
                      onChange={(e) => setForm({ ...form, jenis_pembayaran_id: e.target.value })}
                    >
                      <option value="">Semua jenis pembayaran</option>
                      {jenis.map((x) => (
                        <option key={x.id} value={x.id}>{x.nama}</option>
                      ))}
                    </select>
                  </div>

                  <div className="col-12">
                    <label className="form-label fw-semibold">Nama Keringanan</label>
                    <input
                      name="nama_keringanan"
                      className="form-control"
                      maxLength={100}
                      required
                      value={form.nama_keringanan}
                      onChange={(e) => setForm({ ...form, nama_keringanan: e.target.value })}
                    />
                  </div>

                  <div className="col-md-6">
                    <label className="form-label fw-semibold">Tipe</label>
                    <select
                      name="tipe"
                      className="form-select"
                      value={form.tipe}
                      onChange={(e) => setForm({ ...form, tipe: e.target.value })}
                    >
                      <option value="persen">Persentase (%)</option>
                      <option value="nominal">Nominal (Rp)</option>
                    </select>
                  </div>

                  <div className="col-md-6">
                    <label className="form-label fw-semibold">
                      Nilai {form.tipe === "persen" ? "(%)" : "(Rp)"}
                    </label>
                    <input
                      name="nilai"
                      type="number"
                      className="form-control"
                      min="0"
                      max={form.tipe === "persen" ? 100 : undefined}
                      step="0.01"
                      required
                      value={form.nilai}
                      onChange={(e) => setForm({ ...form, nilai: e.target.value })}
                    />
                  </div>

                  <div className="col-md-6">
                    <label className="form-label fw-semibold">Berlaku Dari</label>
                    <input
                      name="berlaku_dari"
                      type="date"
                      className="form-control"
                      required
                      value={form.berlaku_dari}
                      onChange={(e) => setForm({ ...form, berlaku_dari: e.target.value })}
                    />
                  </div>

                  <div className="col-md-6">
                    <label className="form-label fw-semibold">Berlaku Sampai</label>
                    <input
                      name="berlaku_sampai"
                      type="date"
                      className="form-control"
                      value={form.berlaku_sampai}
                      onChange={(e) => setForm({ ...form, berlaku_sampai: e.target.value })}
                    />
                  </div>

                  <div className="col-12">
                    <label className="form-label fw-semibold">Alasan</label>
                    <textarea
                      name="alasan"
                      className="form-control"
                      rows={2}
                      value={form.alasan}
                      onChange={(e) => setForm({ ...form, alasan: e.target.value })}
                    />
                  </div>

                  <div className="col-12">
                    <label className="form-label fw-semibold">Status</label>
                    <select
                      name="aktif"
                      className="form-select"
                      value={form.aktif}
                      onChange={(e) => setForm({ ...form, aktif: e.target.value })}
                    >
                      <option value="1">Aktif</option>
                      <option value="0">Nonaktif</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" data-bs-dismiss="modal">
                  Batal
                </button>
                <button type="submit" className="btn btn-warning" disabled={loading}>
                  {loading ? "Menyimpan..." : "Simpan Keringanan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      <div className="modal fade" id="modalDetailKeringanan" tabIndex={-1}>
        <div className="modal-dialog modal-dialog-centered">
          <div className="modal-content">
            <div className="modal-header">
              <h5 className="modal-title fw-bold">Detail Keringanan</h5>
              <button className="btn-close" data-bs-dismiss="modal" />
            </div>
            <div className="modal-body">
              {selected && (
                <table className="table table-bordered mb-0">
                  <tbody>
                    <tr><th>Santri</th><td>{selected.santri_nama}</td></tr>
                    <tr><th>NIS</th><td>{selected.nis}</td></tr>
                    <tr><th>Kelas</th><td>{selected.kelas_nama ?? "-"}</td></tr>
                    <tr><th>Keringanan</th><td>{selected.nama_keringanan}</td></tr>
                    <tr><th>Jenis Pembayaran</th><td>{selected.jenis_nama ?? "Semua pembayaran"}</td></tr>
                    <tr><th>Tipe</th><td>{selected.tipe}</td></tr>
                    <tr><th>Nilai</th><td>{selected.tipe === "persen" ? `${selected.nilai}%` : rupiah(selected.nilai)}</td></tr>
                    <tr><th>Berlaku Dari</th><td>{tanggal(selected.berlaku_dari)}</td></tr>
                    <tr><th>Berlaku Sampai</th><td>{tanggal(selected.berlaku_sampai)}</td></tr>
                    <tr><th>Alasan</th><td>{selected.alasan || "-"}</td></tr>
                    <tr><th>Status</th><td>{selected.aktif ? "Aktif" : "Nonaktif"}</td></tr>
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
