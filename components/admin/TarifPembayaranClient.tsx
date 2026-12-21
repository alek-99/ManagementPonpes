
"use client";

import { useMemo, useState, useTransition } from "react";
import {
  tambahTarifPembayaran,
  updateTarifPembayaran,
  hapusTarifPembayaran,
} from "@/app/actions/keuangan";
import { rupiah } from "@/lib/keuangan/format";
import Swal from "sweetalert2";

type Option = {
  id: number;
  nama: string;
  kode?: string;
  jenjang?: string | null;
  aktif?: number;
};

type Tarif = {
  id: number;
  jenis_pembayaran_id: number;
  tahun_ajaran_id: number;
  kelas_id: number | null;
  nominal: number;
  jenis_nama: string;
  jenis_kode: string;
  tahun_nama: string;
  kelas_nama: string | null;
};

const empty = {
  jenis_pembayaran_id: "",
  tahun_ajaran_id: "",
  kelas_id: "",
  nominal: "",
};

export default function TarifPembayaranClient({
  data,
  jenis,
  tahun,
  kelas,
}: {
  data: Tarif[];
  jenis: Option[];
  tahun: Option[];
  kelas: Option[];
}) {
  const [items, setItems] = useState(data);
  const [form, setForm] = useState(empty);
  const [selected, setSelected] = useState<Tarif | null>(null);
  const [mode, setMode] = useState<"tambah" | "edit">("tambah");
  const [search, setSearch] = useState("");
  const [tahunFilter, setTahunFilter] = useState("");
  const [loading, startTransition] = useTransition();

  const filtered = useMemo(() => {
    return items.filter((item) => {
      const keyword = search.toLowerCase();
      return (
        (item.jenis_nama.toLowerCase().includes(keyword) ||
          item.jenis_kode.toLowerCase().includes(keyword) ||
          (item.kelas_nama ?? "semua kelas").toLowerCase().includes(keyword)) &&
        (!tahunFilter || String(item.tahun_ajaran_id) === tahunFilter)
      );
    });
  }, [items, search, tahunFilter]);

  function add() {
    setMode("tambah");
    setSelected(null);
    setForm({
      ...empty,
      tahun_ajaran_id: String(tahun.find((x) => x.aktif)?.id ?? ""),
    });
  }

  function edit(item: Tarif) {
    setMode("edit");
    setSelected(item);
    setForm({
      jenis_pembayaran_id: String(item.jenis_pembayaran_id),
      tahun_ajaran_id: String(item.tahun_ajaran_id),
      kelas_id: item.kelas_id ? String(item.kelas_id) : "",
      nominal: String(item.nominal),
    });
  }

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);

    startTransition(async () => {
      const result = mode === "tambah"
        ? await tambahTarifPembayaran(fd)
        : await updateTarifPembayaran(selected!.id, fd);

      if (!result.success) {
        Swal.fire("Gagal", result.message, "error");
        return;
      }

      Swal.fire("Berhasil", result.message, "success");
      window.location.reload();
    });
  }

  async function remove(item: Tarif) {
    const confirm = await Swal.fire({
      title: "Hapus tarif?",
      text: `${item.jenis_nama} - ${item.tahun_nama}`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Hapus",
      cancelButtonText: "Batal",
      confirmButtonColor: "#dc3545",
    });

    if (!confirm.isConfirmed) return;

    startTransition(async () => {
      const result = await hapusTarifPembayaran(item.id);

      if (!result.success) {
        Swal.fire("Gagal", result.message, "error");
        return;
      }

      setItems((old) => old.filter((x) => x.id !== item.id));
      Swal.fire("Berhasil", result.message, "success");
    });
  }

  return (
    <div className="container-fluid py-3">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
        <div>
          <h3 className="fw-bold mb-1">Tarif Pembayaran</h3>
          <p className="text-secondary mb-0">
            Pengaturan nominal berdasarkan tahun ajaran dan kelas.
          </p>
        </div>

        <button
          className="btn btn-primary"
          data-bs-toggle="modal"
          data-bs-target="#modalTarif"
          onClick={add}
        >
          <i className="bi bi-plus-lg me-2" />
          Tambah Tarif
        </button>
      </div>

      <div className="row g-3 mb-3">
        <div className="col-md-4">
          <div className="card border-0 shadow-sm">
            <div className="card-body">
              <small className="text-secondary">Total Tarif</small>
              <h4 className="fw-bold mb-0">{items.length}</h4>
            </div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="card border-0 shadow-sm">
            <div className="card-body">
              <small className="text-secondary">Tarif Semua Kelas</small>
              <h4 className="fw-bold mb-0">
                {items.filter((x) => x.kelas_id === null).length}
              </h4>
            </div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="card border-0 shadow-sm">
            <div className="card-body">
              <small className="text-secondary">Tarif Per Kelas</small>
              <h4 className="fw-bold mb-0">
                {items.filter((x) => x.kelas_id !== null).length}
              </h4>
            </div>
          </div>
        </div>
      </div>

      <div className="card border-0 shadow-sm">
        <div className="card-header bg-white py-3">
          <div className="row g-2">
            <div className="col-md-7">
              <input
                className="form-control"
                placeholder="Cari jenis pembayaran atau kelas..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="col-md-5">
              <select
                className="form-select"
                value={tahunFilter}
                onChange={(e) => setTahunFilter(e.target.value)}
              >
                <option value="">Semua Tahun Ajaran</option>
                {tahun.map((x) => (
                  <option key={x.id} value={x.id}>{x.nama}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th className="ps-3">No</th>
                <th>Jenis Pembayaran</th>
                <th>Tahun Ajaran</th>
                <th>Kelas</th>
                <th>Nominal Tarif</th>
                <th className="text-end pe-3">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item, index) => (
                <tr key={item.id}>
                  <td className="ps-3">{index + 1}</td>
                  <td>
                    <div className="fw-semibold">{item.jenis_nama}</div>
                    <small className="text-secondary">{item.jenis_kode}</small>
                  </td>
                  <td>{item.tahun_nama}</td>
                  <td>
                    {item.kelas_nama ? (
                      <span className="badge bg-info text-dark">
                        {item.kelas_nama}
                      </span>
                    ) : (
                      <span className="badge bg-success">Semua Kelas</span>
                    )}
                  </td>
                  <td className="fw-bold">{rupiah(item.nominal)}</td>
                  <td className="text-end pe-3">
                    <div className="btn-group btn-group-sm">
                      <button
                        className="btn btn-outline-primary"
                        data-bs-toggle="modal"
                        data-bs-target="#modalDetailTarif"
                        onClick={() => setSelected(item)}
                      >
                        <i className="bi bi-eye" />
                      </button>
                      <button
                        className="btn btn-outline-warning"
                        data-bs-toggle="modal"
                        data-bs-target="#modalTarif"
                        onClick={() => edit(item)}
                      >
                        <i className="bi bi-pencil" />
                      </button>
                      <button
                        className="btn btn-outline-danger"
                        onClick={() => remove(item)}
                      >
                        <i className="bi bi-trash" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!filtered.length && (
                <tr>
                  <td colSpan={6} className="text-center py-5 text-secondary">
                    Data tarif tidak ditemukan.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="card-footer bg-white text-secondary small">
          Menampilkan {filtered.length} data tarif.
        </div>
      </div>

      <div className="modal fade" id="modalTarif" tabIndex={-1}>
        <div className="modal-dialog modal-dialog-centered">
          <div className="modal-content">
            <form onSubmit={submit}>
              <div className="modal-header">
                <h5 className="modal-title fw-bold">
                  {mode === "tambah" ? "Tambah Tarif" : "Edit Tarif"}
                </h5>
                <button type="button" className="btn-close" data-bs-dismiss="modal" />
              </div>

              <div className="modal-body">
                <div className="mb-3">
                  <label className="form-label fw-semibold">Jenis Pembayaran</label>
                  <select
                    name="jenis_pembayaran_id"
                    className="form-select"
                    required
                    value={form.jenis_pembayaran_id}
                    onChange={(e) => setForm({ ...form, jenis_pembayaran_id: e.target.value })}
                  >
                    <option value="">Pilih jenis pembayaran</option>
                    {jenis.map((x) => (
                      <option key={x.id} value={x.id}>{x.kode} - {x.nama}</option>
                    ))}
                  </select>
                </div>

                <div className="mb-3">
                  <label className="form-label fw-semibold">Tahun Ajaran</label>
                  <select
                    name="tahun_ajaran_id"
                    className="form-select"
                    required
                    value={form.tahun_ajaran_id}
                    onChange={(e) => setForm({ ...form, tahun_ajaran_id: e.target.value })}
                  >
                    <option value="">Pilih tahun ajaran</option>
                    {tahun.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.nama}{x.aktif ? " (Aktif)" : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mb-3">
                  <label className="form-label fw-semibold">Kelas</label>
                  <select
                    name="kelas_id"
                    className="form-select"
                    value={form.kelas_id}
                    onChange={(e) => setForm({ ...form, kelas_id: e.target.value })}
                  >
                    <option value="">Semua kelas</option>
                    {kelas.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.nama}{x.jenjang ? ` - ${x.jenjang}` : ""}
                      </option>
                    ))}
                  </select>
                  <small className="text-secondary">
                    Kosongkan untuk menetapkan tarif seluruh kelas.
                  </small>
                </div>

                <div>
                  <label className="form-label fw-semibold">Nominal Tarif</label>
                  <input
                    name="nominal"
                    type="number"
                    min="0"
                    step="0.01"
                    className="form-control"
                    required
                    value={form.nominal}
                    onChange={(e) => setForm({ ...form, nominal: e.target.value })}
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" data-bs-dismiss="modal">
                  Batal
                </button>
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  {loading ? "Menyimpan..." : "Simpan Tarif"}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      <div className="modal fade" id="modalDetailTarif" tabIndex={-1}>
        <div className="modal-dialog modal-dialog-centered">
          <div className="modal-content">
            <div className="modal-header">
              <h5 className="modal-title fw-bold">Detail Tarif</h5>
              <button className="btn-close" data-bs-dismiss="modal" />
            </div>
            <div className="modal-body">
              {selected && (
                <table className="table table-bordered mb-0">
                  <tbody>
                    <tr><th>Jenis</th><td>{selected.jenis_nama}</td></tr>
                    <tr><th>Kode</th><td>{selected.jenis_kode}</td></tr>
                    <tr><th>Tahun Ajaran</th><td>{selected.tahun_nama}</td></tr>
                    <tr><th>Kelas</th><td>{selected.kelas_nama ?? "Semua kelas"}</td></tr>
                    <tr><th>Nominal</th><td className="fw-bold">{rupiah(selected.nominal)}</td></tr>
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
