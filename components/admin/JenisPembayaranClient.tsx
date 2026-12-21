
"use client";

import { useMemo, useState, useTransition } from "react";
import {
  tambahJenisPembayaran,
  updateJenisPembayaran,
  hapusJenisPembayaran,
  ubahStatusJenisPembayaran,
} from "@/app/actions/keuangan";
import { rupiah } from "@/lib/keuangan/format";
import Swal from "sweetalert2";

type Jenis = {
  id: number;
  kode: string;
  nama: string;
  deskripsi: string | null;
  periode: "bulanan" | "tahunan" | "sekali";
  nominal_default: number;
  wajib: number;
  aktif: number;
};

const initial = {
  kode: "",
  nama: "",
  deskripsi: "",
  periode: "bulanan",
  nominal_default: "0",
  wajib: "1",
  aktif: "1",
};

export default function JenisPembayaranClient({
  data,
}: {
  data: Jenis[];
}) {
  const [items, setItems] = useState(data);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("semua");
  const [form, setForm] = useState(initial);
  const [selected, setSelected] = useState<Jenis | null>(null);
  const [mode, setMode] = useState<"tambah" | "edit">("tambah");
  const [loading, startTransition] = useTransition();

  const filtered = useMemo(() => {
    return items.filter((item) => {
      const keyword = search.toLowerCase();

      const matchSearch =
        item.kode.toLowerCase().includes(keyword) ||
        item.nama.toLowerCase().includes(keyword);

      const matchFilter =
        filter === "semua" ||
        (filter === "aktif" && item.aktif === 1) ||
        (filter === "nonaktif" && item.aktif === 0);

      return matchSearch && matchFilter;
    });
  }, [items, search, filter]);

  function openAdd() {
    setMode("tambah");
    setSelected(null);
    setForm(initial);
  }

  function openEdit(item: Jenis) {
    setMode("edit");
    setSelected(item);
    setForm({
      kode: item.kode,
      nama: item.nama,
      deskripsi: item.deskripsi ?? "",
      periode: item.periode,
      nominal_default: String(item.nominal_default),
      wajib: String(item.wajib),
      aktif: String(item.aktif),
    });
  }

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const formData = new FormData(e.currentTarget);

    startTransition(async () => {
      const result =
        mode === "tambah"
          ? await tambahJenisPembayaran(formData)
          : await updateJenisPembayaran(selected!.id, formData);

      if (!result.success) {
        Swal.fire("Gagal", result.message, "error");
        return;
      }

      Swal.fire("Berhasil", result.message, "success");
      window.location.reload();
    });
  }

  async function remove(item: Jenis) {
    const confirm = await Swal.fire({
      title: "Hapus jenis pembayaran?",
      text: item.nama,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Ya, hapus",
      cancelButtonText: "Batal",
      confirmButtonColor: "#dc3545",
    });

    if (!confirm.isConfirmed) return;

    startTransition(async () => {
      const result = await hapusJenisPembayaran(item.id);

      if (!result.success) {
        Swal.fire("Gagal", result.message, "error");
        return;
      }

      setItems((old) => old.filter((x) => x.id !== item.id));
      Swal.fire("Berhasil", result.message, "success");
    });
  }

  async function toggle(item: Jenis) {
    const result = await ubahStatusJenisPembayaran(
      item.id,
      item.aktif ? 0 : 1
    );

    if (!result.success) {
      Swal.fire("Gagal", result.message, "error");
      return;
    }

    setItems((old) =>
      old.map((x) =>
        x.id === item.id ? { ...x, aktif: x.aktif ? 0 : 1 } : x
      )
    );
  }

  return (
    <div className="container-fluid py-3">

      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
        <div>
          <h3 className="fw-bold mb-1">Jenis Pembayaran</h3>
          <p className="text-secondary mb-0">
            Kelola jenis dan kategori pembayaran pondok.
          </p>
        </div>

        <button
          className="btn btn-success"
          data-bs-toggle="modal"
          data-bs-target="#modalJenis"
          onClick={openAdd}
        >
          <i className="bi bi-plus-lg me-2" />
          Tambah Jenis
        </button>
      </div>

      <div className="row g-3 mb-3">
        {[
          ["Total Jenis", items.length, "bg-primary"],
          ["Aktif", items.filter((x) => x.aktif).length, "bg-success"],
          ["Nonaktif", items.filter((x) => !x.aktif).length, "bg-secondary"],
        ].map(([label, value, color]) => (
          <div className="col-12 col-sm-4" key={String(label)}>
            <div className="card border-0 shadow-sm">
              <div className="card-body d-flex justify-content-between align-items-center">
                <div>
                  <div className="text-secondary small">{label}</div>
                  <h4 className="fw-bold mb-0">{value}</h4>
                </div>
                <span className={`${color} rounded p-3 text-white`}>
                  <i className="bi bi-wallet2 fs-5" />
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="card border-0 shadow-sm">
        <div className="card-header bg-white py-3">
          <div className="row g-2">
            <div className="col-12 col-md-7">
              <div className="input-group">
                <span className="input-group-text bg-white">
                  <i className="bi bi-search" />
                </span>
                <input
                  className="form-control"
                  placeholder="Cari kode atau nama pembayaran..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>

            <div className="col-12 col-md-5">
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

        <div className="card-body p-0">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th className="ps-3">No</th>
                  <th>Kode</th>
                  <th>Nama Pembayaran</th>
                  <th>Periode</th>
                  <th>Nominal Default</th>
                  <th>Wajib</th>
                  <th>Status</th>
                  <th className="text-end pe-3">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item, index) => (
                  <tr key={item.id}>
                    <td className="ps-3">{index + 1}</td>
                    <td>
                      <span className="fw-semibold">{item.kode}</span>
                    </td>
                    <td>
                      <div className="fw-semibold">{item.nama}</div>
                      <small className="text-secondary">
                        {item.deskripsi || "-"}
                      </small>
                    </td>
                    <td>
                      <span className="badge bg-info text-dark">
                        {item.periode}
                      </span>
                    </td>
                    <td className="fw-semibold">
                      {rupiah(item.nominal_default)}
                    </td>
                    <td>
                      {item.wajib ? (
                        <span className="badge bg-primary">Wajib</span>
                      ) : (
                        <span className="badge bg-secondary">Opsional</span>
                      )}
                    </td>
                    <td>
                      <button
                        className={`btn btn-sm ${
                          item.aktif ? "btn-success" : "btn-secondary"
                        }`}
                        onClick={() => toggle(item)}
                      >
                        {item.aktif ? "Aktif" : "Nonaktif"}
                      </button>
                    </td>
                    <td className="text-end pe-3">
                      <div className="btn-group btn-group-sm">
                        <button
                          className="btn btn-outline-primary"
                          data-bs-toggle="modal"
                          data-bs-target="#modalDetailJenis"
                          onClick={() => setSelected(item)}
                          title="Detail"
                        >
                          <i className="bi bi-eye" />
                        </button>
                        <button
                          className="btn btn-outline-warning"
                          data-bs-toggle="modal"
                          data-bs-target="#modalJenis"
                          onClick={() => openEdit(item)}
                          title="Edit"
                        >
                          <i className="bi bi-pencil" />
                        </button>
                        <button
                          className="btn btn-outline-danger"
                          onClick={() => remove(item)}
                          title="Hapus"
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
                      Tidak ada data jenis pembayaran.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card-footer bg-white text-secondary small">
          Menampilkan {filtered.length} dari {items.length} jenis pembayaran.
        </div>
      </div>

      {/* MODAL TAMBAH / EDIT */}
      <div className="modal fade" id="modalJenis" tabIndex={-1}>
        <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
          <div className="modal-content">
            <form onSubmit={submit}>
              <div className="modal-header">
                <h5 className="modal-title fw-bold">
                  {mode === "tambah" ? "Tambah" : "Edit"} Jenis Pembayaran
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  data-bs-dismiss="modal"
                />
              </div>

              <div className="modal-body">
                <div className="row g-3">
                  <div className="col-md-4">
                    <label className="form-label fw-semibold">Kode</label>
                    <input
                      name="kode"
                      className="form-control"
                      maxLength={20}
                      required
                      value={form.kode}
                      onChange={(e) =>
                        setForm({ ...form, kode: e.target.value.toUpperCase() })
                      }
                    />
                  </div>

                  <div className="col-md-8">
                    <label className="form-label fw-semibold">
                      Nama Pembayaran
                    </label>
                    <input
                      name="nama"
                      className="form-control"
                      maxLength={80}
                      required
                      value={form.nama}
                      onChange={(e) =>
                        setForm({ ...form, nama: e.target.value })
                      }
                    />
                  </div>

                  <div className="col-12">
                    <label className="form-label fw-semibold">Deskripsi</label>
                    <textarea
                      name="deskripsi"
                      className="form-control"
                      rows={2}
                      value={form.deskripsi}
                      onChange={(e) =>
                        setForm({ ...form, deskripsi: e.target.value })
                      }
                    />
                  </div>

                  <div className="col-md-6">
                    <label className="form-label fw-semibold">Periode</label>
                    <select
                      name="periode"
                      className="form-select"
                      value={form.periode}
                      onChange={(e) =>
                        setForm({ ...form, periode: e.target.value })
                      }
                    >
                      <option value="bulanan">Bulanan</option>
                      <option value="tahunan">Tahunan</option>
                      <option value="sekali">Sekali</option>
                    </select>
                  </div>

                  <div className="col-md-6">
                    <label className="form-label fw-semibold">
                      Nominal Default
                    </label>
                    <input
                      name="nominal_default"
                      type="number"
                      min="0"
                      step="0.01"
                      className="form-control"
                      required
                      value={form.nominal_default}
                      onChange={(e) =>
                        setForm({ ...form, nominal_default: e.target.value })
                      }
                    />
                  </div>

                  <div className="col-md-6">
                    <label className="form-label fw-semibold">Kewajiban</label>
                    <select
                      name="wajib"
                      className="form-select"
                      value={form.wajib}
                      onChange={(e) =>
                        setForm({ ...form, wajib: e.target.value })
                      }
                    >
                      <option value="1">Wajib</option>
                      <option value="0">Opsional</option>
                    </select>
                  </div>

                  <div className="col-md-6">
                    <label className="form-label fw-semibold">Status</label>
                    <select
                      name="aktif"
                      className="form-select"
                      value={form.aktif}
                      onChange={(e) =>
                        setForm({ ...form, aktif: e.target.value })
                      }
                    >
                      <option value="1">Aktif</option>
                      <option value="0">Nonaktif</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  data-bs-dismiss="modal"
                >
                  Batal
                </button>
                <button
                  className="btn btn-success"
                  type="submit"
                  disabled={loading}
                >
                  {loading ? "Menyimpan..." : "Simpan Data"}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* MODAL DETAIL */}
      <div className="modal fade" id="modalDetailJenis" tabIndex={-1}>
        <div className="modal-dialog modal-dialog-centered">
          <div className="modal-content">
            <div className="modal-header">
              <h5 className="modal-title fw-bold">Detail Pembayaran</h5>
              <button
                className="btn-close"
                data-bs-dismiss="modal"
                type="button"
              />
            </div>
            <div className="modal-body">
              {selected && (
                <div className="table-responsive">
                  <table className="table table-bordered align-middle">
                    <tbody>
                      <tr><th>Kode</th><td>{selected.kode}</td></tr>
                      <tr><th>Nama</th><td>{selected.nama}</td></tr>
                      <tr><th>Deskripsi</th><td>{selected.deskripsi || "-"}</td></tr>
                      <tr><th>Periode</th><td>{selected.periode}</td></tr>
                      <tr><th>Nominal</th><td>{rupiah(selected.nominal_default)}</td></tr>
                      <tr><th>Wajib</th><td>{selected.wajib ? "Ya" : "Tidak"}</td></tr>
                      <tr><th>Status</th><td>{selected.aktif ? "Aktif" : "Nonaktif"}</td></tr>
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}
