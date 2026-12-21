
"use client";

import { useMemo, useState, useTransition } from "react";
import {
  tambahTagihan,
  updateTagihan,
  catatPembayaranTagihan,
  batalkanTagihan,
  hapusTagihan,
} from "@/app/actions/keuangan";

import { rupiah, tanggal, bulan, statusTagihan } from "@/lib/keuangan/format";
import Swal from "sweetalert2";

type Santri = {
  id: number;
  nis: string;
  nama_lengkap: string;
  kelas_id: number | null;
};

type Jenis = {
  id: number;
  kode: string;
  nama: string;
  periode: "bulanan" | "tahunan" | "sekali";
  nominal_default: number;
};

type Tahun = {
  id: number;
  nama: string;
  aktif: number;
};

type Tagihan = {
  id: number;
  nomor_tagihan: string;
  santri_id: number;
  jenis_pembayaran_id: number;
  tahun_ajaran_id: number;
  periode_bulan: number | null;
  periode_tahun: number;
  jatuh_tempo: string;
  nominal: number;
  diskon: number;
  total_tagihan: number;
  total_dibayar: number;
  sisa_tagihan: number;
  status: string;
  catatan: string | null;
  nis: string;
  santri_nama: string;
  kelas_nama: string | null;
  jenis_nama: string;
  jenis_periode: string;
  tahun_nama: string;
};

const initial = {
  santri_id: "",
  jenis_pembayaran_id: "",
  tahun_ajaran_id: "",
  periode_bulan: "",
  periode_tahun: String(new Date().getFullYear()),
  jatuh_tempo: "",
  nominal: "",
  diskon: "0",
  catatan: "",
};

const months = [
  "Januari", "Februari", "Maret", "April",
  "Mei", "Juni", "Juli", "Agustus",
  "September", "Oktober", "November", "Desember",
];

export default function TagihanClient({
  data,
  santri,
  jenis,
  tahun,
}: {
  data: Tagihan[];
  santri: Santri[];
  jenis: Jenis[];
  tahun: Tahun[];
}) {
  const [items, setItems] = useState(data);
  const [form, setForm] = useState(initial);
  const [selected, setSelected] = useState<Tagihan | null>(null);
  const [mode, setMode] = useState<"tambah" | "edit">("tambah");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("semua");
  const [tahunFilter, setTahunFilter] = useState("");
  const [payment, setPayment] = useState("");
  const [loading, startTransition] = useTransition();

  const selectedJenis = jenis.find(
    (x) => String(x.id) === form.jenis_pembayaran_id
  );

  const filtered = useMemo(() => {
    return items.filter((x) => {
      const keyword = search.toLowerCase();

      const matchSearch =
        x.nomor_tagihan.toLowerCase().includes(keyword) ||
        x.nis.toLowerCase().includes(keyword) ||
        x.santri_nama.toLowerCase().includes(keyword);

      const matchStatus =
        statusFilter === "semua" || x.status === statusFilter;

      const matchTahun =
        !tahunFilter || String(x.tahun_ajaran_id) === tahunFilter;

      return matchSearch && matchStatus && matchTahun;
    });
  }, [items, search, statusFilter, tahunFilter]);

  const totalTagihan = items
    .filter((x) => x.status !== "dibatalkan")
    .reduce((sum, x) => sum + Number(x.total_tagihan), 0);

  const totalDibayar = items
    .filter((x) => x.status !== "dibatalkan")
    .reduce((sum, x) => sum + Number(x.total_dibayar), 0);

  const totalSisa = items
    .filter((x) => x.status !== "dibatalkan")
    .reduce((sum, x) => sum + Number(x.sisa_tagihan), 0);

  function add() {
    setMode("tambah");
    setSelected(null);

    setForm({
      ...initial,
      tahun_ajaran_id: String(tahun.find((x) => x.aktif)?.id ?? ""),
      periode_tahun: String(new Date().getFullYear()),
    });
  }

  function edit(x: Tagihan) {
    setMode("edit");
    setSelected(x);

    setForm({
      ...initial,
      jatuh_tempo: String(x.jatuh_tempo).slice(0, 10),
      nominal: String(x.nominal),
      diskon: String(x.diskon),
      catatan: x.catatan ?? "",
    });
  }

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const fd = new FormData(e.currentTarget);

    startTransition(async () => {
      const result = mode === "tambah"
        ? await tambahTagihan(fd)
        : await updateTagihan(selected!.id, fd);

      if (!result.success) {
        Swal.fire("Gagal", result.message, "error");
        return;
      }

      Swal.fire("Berhasil", result.message, "success");
      window.location.reload();
    });
  }

  async function bayar(x: Tagihan) {
    setSelected(x);
    setPayment("");

    const { value } = await Swal.fire({
      title: "Catat Pembayaran",
      html: `
        <div class="text-start">
          <div class="mb-2">Tagihan: <strong>${x.nomor_tagihan}</strong></div>
          <div class="mb-2">Santri: <strong>${x.santri_nama}</strong></div>
          <div class="mb-3">Sisa: <strong>${rupiah(x.sisa_tagihan)}</strong></div>
          <label class="form-label">Jumlah pembayaran</label>
          <input id="jumlah-bayar" type="number" min="1" max="${Number(x.sisa_tagihan)}" step="0.01" class="form-control" placeholder="Masukkan nominal">
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: "Simpan Pembayaran",
      cancelButtonText: "Batal",
      confirmButtonColor: "#198754",
      preConfirm: () => {
        const input = document.getElementById(
          "jumlah-bayar"
        ) as HTMLInputElement | null;

        const value = Number(input?.value);

        if (!Number.isFinite(value) || value <= 0) {
          Swal.showValidationMessage("Masukkan nominal pembayaran yang valid.");
          return;
        }

        if (value > Number(x.sisa_tagihan)) {
          Swal.showValidationMessage("Pembayaran melebihi sisa tagihan.");
          return;
        }

        return value;
      },
    });

    if (!value) return;

    startTransition(async () => {
      const result = await catatPembayaranTagihan(x.id, value);

      if (!result.success) {
        Swal.fire("Gagal", result.message, "error");
        return;
      }

      Swal.fire("Berhasil", result.message, "success");
      window.location.reload();
    });
  }

  async function cancel(x: Tagihan) {
    const confirm = await Swal.fire({
      title: "Batalkan tagihan?",
      text: `Tagihan ${x.nomor_tagihan} akan dibatalkan.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Ya, batalkan",
      cancelButtonText: "Kembali",
      confirmButtonColor: "#dc3545",
    });

    if (!confirm.isConfirmed) return;

    startTransition(async () => {
      const result = await batalkanTagihan(x.id);

      if (!result.success) {
        Swal.fire("Gagal", result.message, "error");
        return;
      }

      Swal.fire("Berhasil", result.message, "success");
      window.location.reload();
    });
  }

  async function remove(x: Tagihan) {
    const confirm = await Swal.fire({
      title: "Hapus tagihan?",
      text: x.nomor_tagihan,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Hapus",
      cancelButtonText: "Batal",
      confirmButtonColor: "#dc3545",
    });

    if (!confirm.isConfirmed) return;

    startTransition(async () => {
      const result = await hapusTagihan(x.id);

      if (!result.success) {
        Swal.fire("Gagal", result.message, "error");
        return;
      }

      setItems((old) => old.filter((item) => item.id !== x.id));
      Swal.fire("Berhasil", result.message, "success");
    });
  }

  return (
    <div className="container-fluid py-3">

      {/* HEADER */}
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
        <div>
          <h3 className="fw-bold mb-1">Tagihan Santri</h3>
          <p className="text-secondary mb-0">
            Manajemen tagihan dan pembayaran santri pondok pesantren.
          </p>
        </div>

        <button
          className="btn btn-primary"
          data-bs-toggle="modal"
          data-bs-target="#modalTagihan"
          onClick={add}
        >
          <i className="bi bi-plus-lg me-2" />
          Buat Tagihan
        </button>
      </div>

      {/* STATISTIK */}
      <div className="row g-3 mb-4">
        {[
          {
            title: "Total Tagihan",
            value: rupiah(totalTagihan),
            icon: "bi bi-receipt",
            color: "bg-primary",
          },
          {
            title: "Total Dibayar",
            value: rupiah(totalDibayar),
            icon: "bi bi-check-circle",
            color: "bg-success",
          },
          {
            title: "Sisa Pembayaran",
            value: rupiah(totalSisa),
            icon: "bi bi-hourglass-split",
            color: "bg-danger",
          },
          {
            title: "Jumlah Tagihan",
            value: items.length.toLocaleString("id-ID"),
            icon: "bi bi-file-text",
            color: "bg-info",
          },
        ].map((x) => (
          <div className="col-12 col-sm-6 col-xl-3" key={x.title}>
            <div className="card border-0 shadow-sm h-100">
              <div className="card-body d-flex justify-content-between align-items-center">
                <div className="overflow-hidden">
                  <small className="text-secondary">{x.title}</small>
                  <h5 className="fw-bold mb-0 mt-2 text-break">{x.value}</h5>
                </div>
                <div className={`${x.color} text-white p-3 rounded`}>
                  <i className={`${x.icon} fs-4`} />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* TABEL */}
      <div className="card border-0 shadow-sm">
        <div className="card-header bg-white py-3">
          <div className="row g-2">
            <div className="col-12 col-lg-5">
              <div className="input-group">
                <span className="input-group-text bg-white">
                  <i className="bi bi-search" />
                </span>
                <input
                  className="form-control"
                  placeholder="Cari nomor tagihan, NIS atau santri..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>

            <div className="col-6 col-lg-3">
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

            <div className="col-6 col-lg-4">
              <select
                className="form-select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="semua">Semua Status</option>
                <option value="belum_bayar">Belum Bayar</option>
                <option value="sebagian">Sebagian</option>
                <option value="lunas">Lunas</option>
                <option value="dibatalkan">Dibatalkan</option>
              </select>
            </div>
          </div>
        </div>

        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th className="ps-3">No</th>
                <th>Nomor Tagihan</th>
                <th>Santri</th>
                <th>Jenis Pembayaran</th>
                <th>Periode</th>
                <th>Total Tagihan</th>
                <th>Dibayar</th>
                <th>Sisa</th>
                <th>Status</th>
                <th className="text-end pe-3">Aksi</th>
              </tr>
            </thead>

            <tbody>
              {filtered.map((x, i) => {
                const badge = statusTagihan(x.status);

                return (
                  <tr key={x.id}>
                    <td className="ps-3">{i + 1}</td>
                    <td>
                      <div className="fw-semibold">{x.nomor_tagihan}</div>
                      <small className="text-secondary">
                        Tempo: {tanggal(x.jatuh_tempo)}
                      </small>
                    </td>
                    <td>
                      <div className="fw-semibold">{x.santri_nama}</div>
                      <small className="text-secondary">
                        {x.nis} {x.kelas_nama ? `• ${x.kelas_nama}` : ""}
                      </small>
                    </td>
                    <td>{x.jenis_nama}</td>
                    <td>
                      <div>{x.periode_bulan ? bulan(x.periode_bulan) : "-"}</div>
                      <small className="text-secondary">{x.periode_tahun}</small>
                    </td>
                    <td className="fw-semibold">{rupiah(x.total_tagihan)}</td>
                    <td className="text-success">{rupiah(x.total_dibayar)}</td>
                    <td className="text-danger fw-semibold">{rupiah(x.sisa_tagihan)}</td>
                    <td>
                      <span className={`badge ${badge.className}`}>
                        {badge.label}
                      </span>
                    </td>
                    <td className="text-end pe-3">
                      <div className="dropdown">
                        <button
                          className="btn btn-sm btn-outline-secondary dropdown-toggle"
                          data-bs-toggle="dropdown"
                        >
                          Aksi
                        </button>

                        <ul className="dropdown-menu dropdown-menu-end">
                          <li>
                            <button
                              className="dropdown-item"
                              data-bs-toggle="modal"
                              data-bs-target="#modalDetailTagihan"
                              onClick={() => setSelected(x)}
                            >
                              <i className="bi bi-eye me-2" /> Detail
                            </button>
                          </li>

                          {x.status !== "dibatalkan" && (
                            <li>
                              <button
                                className="dropdown-item"
                                data-bs-toggle="modal"
                                data-bs-target="#modalEditTagihan"
                                onClick={() => edit(x)}
                              >
                                <i className="bi bi-pencil me-2" /> Edit
                              </button>
                            </li>
                          )}

                          {x.status !== "lunas" && x.status !== "dibatalkan" && (
                            <li>
                              <button
                                className="dropdown-item text-success"
                                onClick={() => bayar(x)}
                              >
                                <i className="bi bi-cash-coin me-2" /> Catat Pembayaran
                              </button>
                            </li>
                          )}

                          {x.status !== "dibatalkan" && x.total_dibayar === 0 && (
                            <>
                              <li><hr className="dropdown-divider" /></li>
                              <li>
                                <button
                                  className="dropdown-item text-danger"
                                  onClick={() => cancel(x)}
                                >
                                  <i className="bi bi-x-circle me-2" /> Batalkan
                                </button>
                              </li>
                              <li>
                                <button
                                  className="dropdown-item text-danger"
                                  onClick={() => remove(x)}
                                >
                                  <i className="bi bi-trash me-2" /> Hapus
                                </button>
                              </li>
                            </>
                          )}
                        </ul>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {!filtered.length && (
                <tr>
                  <td colSpan={10} className="text-center py-5 text-secondary">
                    <i className="bi bi-inbox fs-2 d-block mb-2" />
                    Tidak ada data tagihan.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="card-footer bg-white small text-secondary">
          Menampilkan {filtered.length} dari {items.length} tagihan.
        </div>
      </div>

      {/* MODAL BUAT TAGIHAN */}
      <div className="modal fade" id="modalTagihan" tabIndex={-1}>
        <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
          <div className="modal-content">
            <form onSubmit={submit}>
              <div className="modal-header">
                <h5 className="modal-title fw-bold">Buat Tagihan Baru</h5>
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
                      required
                      value={form.jenis_pembayaran_id}
                      onChange={(e) => {
                        const value = e.target.value;
                        const found = jenis.find((x) => String(x.id) === value);

                        setForm({
                          ...form,
                          jenis_pembayaran_id: value,
                          nominal: found ? String(found.nominal_default) : "",
                          periode_bulan: found?.periode === "bulanan" ? String(new Date().getMonth() + 1) : "",
                        });
                      }}
                    >
                      <option value="">Pilih jenis pembayaran</option>
                      {jenis.map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.nama} ({x.periode})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="col-md-6">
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

                  <div className="col-md-6">
                    <label className="form-label fw-semibold">Tahun Periode</label>
                    <input
                      name="periode_tahun"
                      type="number"
                      min="2000"
                      max="9999"
                      className="form-control"
                      required
                      value={form.periode_tahun}
                      onChange={(e) => setForm({ ...form, periode_tahun: e.target.value })}
                    />
                  </div>

                  {selectedJenis?.periode === "bulanan" && (
                    <div className="col-md-6">
                      <label className="form-label fw-semibold">Bulan Periode</label>
                      <select
                        name="periode_bulan"
                        className="form-select"
                        required
                        value={form.periode_bulan}
                        onChange={(e) => setForm({ ...form, periode_bulan: e.target.value })}
                      >
                        <option value="">Pilih bulan</option>
                        {months.map((m, i) => (
                          <option key={i + 1} value={i + 1}>{m}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="col-md-6">
                    <label className="form-label fw-semibold">Jatuh Tempo</label>
                    <input
                      name="jatuh_tempo"
                      type="date"
                      className="form-control"
                      required
                      value={form.jatuh_tempo}
                      onChange={(e) => setForm({ ...form, jatuh_tempo: e.target.value })}
                    />
                  </div>

                  <div className="col-md-6">
                    <label className="form-label fw-semibold">Nominal</label>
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

                  <div className="col-md-6">
                    <label className="form-label fw-semibold">Diskon</label>
                    <input
                      name="diskon"
                      type="number"
                      min="0"
                      step="0.01"
                      className="form-control"
                      value={form.diskon}
                      onChange={(e) => setForm({ ...form, diskon: e.target.value })}
                    />
                  </div>

                  <div className="col-12">
                    <label className="form-label fw-semibold">Catatan</label>
                    <textarea
                      name="catatan"
                      className="form-control"
                      rows={2}
                      value={form.catatan}
                      onChange={(e) => setForm({ ...form, catatan: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" data-bs-dismiss="modal">
                  Batal
                </button>
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  {loading ? "Menyimpan..." : "Buat Tagihan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* MODAL EDIT TAGIHAN */}
      <div className="modal fade" id="modalEditTagihan" tabIndex={-1}>
        <div className="modal-dialog modal-dialog-centered">
          <div className="modal-content">
            <form onSubmit={submit}>
              <div className="modal-header">
                <h5 className="modal-title fw-bold">Edit Tagihan</h5>
                <button type="button" className="btn-close" data-bs-dismiss="modal" />
              </div>
              <div className="modal-body">
                {selected && (
                  <div className="alert alert-light border">
                    <div className="fw-bold">{selected.nomor_tagihan}</div>
                    <small>{selected.santri_nama} • {selected.jenis_nama}</small>
                  </div>
                )}

                <div className="mb-3">
                  <label className="form-label fw-semibold">Jatuh Tempo</label>
                  <input
                    name="jatuh_tempo"
                    type="date"
                    className="form-control"
                    required
                    value={form.jatuh_tempo}
                    onChange={(e) => setForm({ ...form, jatuh_tempo: e.target.value })}
                  />
                </div>

                <div className="mb-3">
                  <label className="form-label fw-semibold">Nominal</label>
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

                <div className="mb-3">
                  <label className="form-label fw-semibold">Diskon</label>
                  <input
                    name="diskon"
                    type="number"
                    min="0"
                    step="0.01"
                    className="form-control"
                    value={form.diskon}
                    onChange={(e) => setForm({ ...form, diskon: e.target.value })}
                  />
                </div>

                <div>
                  <label className="form-label fw-semibold">Catatan</label>
                  <textarea
                    name="catatan"
                    className="form-control"
                    rows={3}
                    value={form.catatan}
                    onChange={(e) => setForm({ ...form, catatan: e.target.value })}
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" data-bs-dismiss="modal">
                  Batal
                </button>
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  {loading ? "Menyimpan..." : "Simpan Perubahan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* MODAL DETAIL */}
      <div className="modal fade" id="modalDetailTagihan" tabIndex={-1}>
        <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
          <div className="modal-content">
            <div className="modal-header">
              <h5 className="modal-title fw-bold">Detail Tagihan</h5>
              <button type="button" className="btn-close" data-bs-dismiss="modal" />
            </div>

            <div className="modal-body">
              {selected && (
                <>
                  <div className="d-flex justify-content-between flex-wrap gap-2 mb-3">
                    <div>
                      <div className="text-secondary small">Nomor Tagihan</div>
                      <h5 className="fw-bold">{selected.nomor_tagihan}</h5>
                    </div>
                    <span className={`badge align-self-start ${statusTagihan(selected.status).className}`}>
                      {statusTagihan(selected.status).label}
                    </span>
                  </div>

                  <div className="table-responsive">
                    <table className="table table-bordered align-middle">
                      <tbody>
                        <tr><th width="35%">Santri</th><td>{selected.santri_nama}</td></tr>
                        <tr><th>NIS</th><td>{selected.nis}</td></tr>
                        <tr><th>Kelas</th><td>{selected.kelas_nama ?? "-"}</td></tr>
                        <tr><th>Jenis Pembayaran</th><td>{selected.jenis_nama}</td></tr>
                        <tr><th>Tahun Ajaran</th><td>{selected.tahun_nama}</td></tr>
                        <tr><th>Periode</th><td>{selected.periode_bulan ? `${bulan(selected.periode_bulan)} ${selected.periode_tahun}` : selected.periode_tahun}</td></tr>
                        <tr><th>Jatuh Tempo</th><td>{tanggal(selected.jatuh_tempo)}</td></tr>
                        <tr><th>Nominal</th><td>{rupiah(selected.nominal)}</td></tr>
                        <tr><th>Diskon</th><td>{rupiah(selected.diskon)}</td></tr>
                        <tr><th>Total Tagihan</th><td className="fw-bold">{rupiah(selected.total_tagihan)}</td></tr>
                        <tr><th>Total Dibayar</th><td className="text-success fw-bold">{rupiah(selected.total_dibayar)}</td></tr>
                        <tr><th>Sisa Tagihan</th><td className="text-danger fw-bold">{rupiah(selected.sisa_tagihan)}</td></tr>
                        <tr><th>Catatan</th><td>{selected.catatan || "-"}</td></tr>
                      </tbody>
                    </table>
                  </div>

                  {selected.status !== "dibatalkan" && (
                    <div className="progress mt-3" style={{ height: 10 }}>
                      <div
                        className="progress-bar bg-success"
                        style={{
                          width: `${selected.total_tagihan > 0
                            ? Math.min(100, selected.total_dibayar / selected.total_tagihan * 100)
                            : 100}%`,
                        }}
                      />
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="modal-footer">
              <button className="btn btn-secondary" data-bs-dismiss="modal">
                Tutup
              </button>
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}
