
"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Swal from "sweetalert2";

import {
  tambahPengguna,
  updatePengguna,
  ubahStatusPengguna,
  putusAkunSantri,
} from "@/app/actions/pegguna";

type Role = "admin" | "pimpinan" | "santri";

interface Pengguna {
  id: number;
  nama_pengguna: string;
  nama_lengkap: string;
  email: string | null;
  peran: Role;
  aktif: number;
  nis: string | null;
}

interface Santri {
  id: number;
  nis: string;
  nama_lengkap: string;
}

interface Props {
  initialPengguna: Pengguna[];
  daftarSantri: Santri[];
}

type ModalType = "tambah" | "edit" | "detail" | null;

const roleLabel: Record<Role, string> = {
  admin: "Administrator",
  pimpinan: "Pimpinan",
  santri: "Santri",
};

const roleColor: Record<Role, string> = {
  admin: "primary",
  pimpinan: "info",
  santri: "success",
};

const swal = Swal.mixin({
  customClass: {
    confirmButton: "btn btn-primary px-4",
    cancelButton: "btn btn-secondary px-4 me-2",
  },
  buttonsStyling: false,
});

export default function PenggunaClient({
  initialPengguna,
  daftarSantri,
}: Props) {
  const router = useRouter();

  const [pengguna, setPengguna] = useState(initialPengguna);
  const [modal, setModal] = useState<ModalType>(null);
  const [selected, setSelected] = useState<Pengguna | null>(null);

  // FILTER
  const [search, setSearch] = useState("");
  const [filterRole, setFilterRole] = useState("semua");
  const [filterStatus, setFilterStatus] = useState("semua");

  // FORM
  const [peran, setPeran] = useState<Role>("admin");
  const [nama, setNama] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nis, setNis] = useState("");

  const [isPending, startTransition] = useTransition();

  // STATISTIK
  const totalAktif = pengguna.filter(
    (u) => Number(u.aktif) === 1
  ).length;

  const totalNonaktif = pengguna.filter(
    (u) => Number(u.aktif) === 0
  ).length;

  const totalAdmin = pengguna.filter(
    (u) => u.peran === "admin"
  ).length;

  const totalPimpinan = pengguna.filter(
    (u) => u.peran === "pimpinan"
  ).length;

  const totalSantri = pengguna.filter(
    (u) => u.peran === "santri"
  ).length;

  // FILTER DATA
  const filtered = useMemo(() => {
    const keyword = search.toLowerCase().trim();

    return pengguna.filter((item) => {
      const cocokSearch =
        item.nama_lengkap.toLowerCase().includes(keyword) ||
        item.nama_pengguna.toLowerCase().includes(keyword) ||
        (item.email ?? "").toLowerCase().includes(keyword) ||
        (item.nis ?? "").toLowerCase().includes(keyword);

      const cocokRole =
        filterRole === "semua" ||
        item.peran === filterRole;

      const cocokStatus =
        filterStatus === "semua" ||
        String(item.aktif) === filterStatus;

      return cocokSearch && cocokRole && cocokStatus;
    });
  }, [pengguna, search, filterRole, filterStatus]);

  // RESET FORM
  function resetForm() {
    setPeran("admin");
    setNama("");
    setUsername("");
    setEmail("");
    setPassword("");
    setNis("");
    setSelected(null);
  }

  function closeModal() {
    if (isPending) return;

    setModal(null);
    resetForm();
  }

  function openTambah() {
    resetForm();
    setModal("tambah");
  }

  function openEdit(user: Pengguna) {
    setSelected(user);
    setNama(user.nama_lengkap);
    setUsername(user.nama_pengguna);
    setEmail(user.email ?? "");
    setPassword("");
    setPeran(user.peran);
    setNis(user.nis ?? "");
    setModal("edit");
  }

  function openDetail(user: Pengguna) {
    setSelected(user);
    setModal("detail");
  }

  // TAMBAH PENGGUNA
  async function handleTambah(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    const formData = new FormData();

    formData.set("peran", peran);
    formData.set("nama_pengguna", username);
    formData.set("nama_lengkap", nama);
    formData.set("email", email);
    formData.set("password", password);
    formData.set("nis", nis);

    startTransition(async () => {
      try {
        await tambahPengguna(formData);

        setModal(null);
        resetForm();

        await swal.fire({
          icon: "success",
          title: "Berhasil!",
          text: "Pengguna berhasil ditambahkan.",
          timer: 1800,
          showConfirmButton: false,
        });

        router.refresh();
      } catch (error) {
        await swal.fire(
          "Gagal!",
          error instanceof Error
            ? error.message
            : "Terjadi kesalahan.",
          "error"
        );
      }
    });
  }

  // UPDATE PENGGUNA
  async function handleUpdate(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    if (!selected) return;

    const formData = new FormData();

    formData.set("nama_lengkap", nama);
    formData.set("email", email);
    formData.set("password", password);

    startTransition(async () => {
      try {
        await updatePengguna(selected.id, formData);

        setModal(null);
        resetForm();

        await swal.fire({
          icon: "success",
          title: "Berhasil!",
          text: "Data pengguna berhasil diperbarui.",
          timer: 1800,
          showConfirmButton: false,
        });

        router.refresh();
      } catch (error) {
        await swal.fire(
          "Gagal!",
          error instanceof Error
            ? error.message
            : "Terjadi kesalahan.",
          "error"
        );
      }
    });
  }

  // UBAH STATUS
  async function handleStatus(user: Pengguna) {
    const aktif = Number(user.aktif) === 1 ? 0 : 1;

    const result = await swal.fire({
      title: aktif
        ? "Aktifkan akun?"
        : "Nonaktifkan akun?",
      text: `Akun ${user.nama_lengkap} akan ${
        aktif ? "diaktifkan" : "dinonaktifkan"
      }.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Ya, lanjutkan",
      cancelButtonText: "Batal",
      reverseButtons: true,
    });

    if (!result.isConfirmed) return;

    startTransition(async () => {
      try {
        await ubahStatusPengguna(user.id, aktif);

        setPengguna((old) =>
          old.map((item) =>
            item.id === user.id
              ? { ...item, aktif }
              : item
          )
        );

        await swal.fire({
          icon: "success",
          title: "Berhasil!",
          text: `Akun berhasil ${
            aktif ? "diaktifkan" : "dinonaktifkan"
          }.`,
          timer: 1600,
          showConfirmButton: false,
        });

        router.refresh();
      } catch (error) {
        await swal.fire(
          "Gagal!",
          error instanceof Error
            ? error.message
            : "Terjadi kesalahan.",
          "error"
        );
      }
    });
  }

  // PUTUS AKUN SANTRI
  async function handlePutus(user: Pengguna) {
    const result = await swal.fire({
      title: "Putus akun santri?",
      html: `Akun <b>${user.nama_lengkap}</b> akan dihapus dan relasinya dengan data santri akan diputus.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Ya, putus akun",
      cancelButtonText: "Batal",
      reverseButtons: true,
    });

    if (!result.isConfirmed) return;

    startTransition(async () => {
      try {
        await putusAkunSantri(user.id);

        setPengguna((old) =>
          old.filter((u) => u.id !== user.id)
        );

        setModal(null);
        resetForm();

        await swal.fire({
          icon: "success",
          title: "Berhasil!",
          text: "Akun santri berhasil diputus.",
          timer: 1600,
          showConfirmButton: false,
        });

        router.refresh();
      } catch (error) {
        await swal.fire(
          "Gagal!",
          error instanceof Error
            ? error.message
            : "Terjadi kesalahan.",
          "error"
        );
      }
    });
  }

  // FILTER STATISTIK
  function filterStatistik(status: string) {
    setFilterStatus(status);
    setSearch("");
    setFilterRole("semua");
  }

  return (
    <div className="container-fluid">

      {/* =====================================================
          HEADER
      ===================================================== */}

      <div className="row align-items-center mb-4">

        <div className="col-md-7">

          <h3 className="fw-bold mb-1">
            Manajemen Pengguna
          </h3>

          <p className="text-muted mb-0">
            Kelola akun administrator, pimpinan, dan santri
            dalam satu halaman.
          </p>

        </div>

        <div className="col-md-5 text-md-end mt-3 mt-md-0">

          <button
            type="button"
            className="btn btn-primary"
            onClick={openTambah}
            disabled={isPending}
          >
            <i className="bi bi-plus-lg me-2" />
            Tambah Pengguna
          </button>

        </div>

      </div>

      {/* =====================================================
          STATISTIK ADMINLTE SMALL BOX
      ===================================================== */}

      <div className="row g-3 mb-4">

        {/* TOTAL PENGGUNA */}

        <div className="col-lg-4 col-md-6 col-12">

          <div className="small-box text-bg-primary">

            <div className="inner">

              <h3>{pengguna.length}</h3>

              <p>Total Pengguna</p>

            </div>

            <div className="small-box-icon">

              <i className="bi bi-people-fill" />

            </div>

            <button
              type="button"
              className="small-box-footer border-0 w-100"
              onClick={() => filterStatistik("semua")}
            >
             
              <i className="bi bi-arrow-right-circle ms-2" />
            </button>

          </div>

        </div>

        {/* PENGGUNA AKTIF */}

        <div className="col-lg-4 col-md-6 col-12">

          <div className="small-box text-bg-success">

            <div className="inner">

              <h3>{totalAktif}</h3>

              <p>Pengguna Aktif</p>

            </div>

            <div className="small-box-icon">

              <i className="bi bi-person-check-fill" />

            </div>

            <button
              type="button"
              className="small-box-footer border-0 w-100"
              onClick={() => filterStatistik("1")}
            >
             
              <i className="bi bi-arrow-right-circle ms-2" />
            </button>

          </div>

        </div>

        {/* PENGGUNA NONAKTIF */}

        <div className="col-lg-4 col-md-6 col-12">

          <div className="small-box text-bg-danger">

            <div className="inner">

              <h3>{totalNonaktif}</h3>

              <p>Pengguna Nonaktif</p>

            </div>

            <div className="small-box-icon">

              <i className="bi bi-person-x-fill" />

            </div>

            <button
              type="button"
              className="small-box-footer border-0 w-100"
              onClick={() => filterStatistik("0")}
            >
         
              <i className="bi bi-arrow-right-circle ms-2" />
            </button>

          </div>

        </div>

      </div>

      {/* =====================================================
          RINGKASAN ROLE
      ===================================================== */}

      <div className="row g-3 mb-4">

        <div className="col-lg-4 col-md-4 col-12">

          <div className="card mb-0 shadow-sm">

            <div className="card-body d-flex align-items-center">

              <div className="rounded bg-primary text-light p-3 me-3">
                <i className="bi bi-shield-lock fs-4" />
              </div>

              <div>

                <div className="text-muted small">
                  Administrator
                </div>

                <h4 className="fw-bold mb-0">
                  {totalAdmin}
                </h4>

              </div>

            </div>

          </div>

        </div>

        <div className="col-lg-4 col-md-4 col-12">

          <div className="card mb-0 shadow-sm">

            <div className="card-body d-flex align-items-center">

              <div className="rounded bg-info text-light p-3 me-3">
                <i className="bi bi-person-badge fs-4" />
              </div>

              <div>

                <div className="text-muted small">
                  Pimpinan
                </div>

                <h4 className="fw-bold mb-0">
                  {totalPimpinan}
                </h4>

              </div>

            </div>

          </div>

        </div>

        <div className="col-lg-4 col-md-4 col-12">

          <div className="card mb-0 shadow-sm">

            <div className="card-body d-flex align-items-center">

              <div className="rounded bg-success text-light p-3 me-3">
                <i className="bi bi-mortarboard fs-4" />
              </div>

              <div>

                <div className="text-muted small">
                  Santri
                </div>

                <h4 className="fw-bold mb-0">
                  {totalSantri}
                </h4>

              </div>

            </div>

          </div>

        </div>

      </div>

      {/* =====================================================
          TABEL PENGGUNA
      ===================================================== */}

      <div className="card shadow-sm" id="daftar-pengguna">

        {/* CARD HEADER */}

        <div className="card-header py-3">

          <div className="row align-items-center g-3">

            <div className="col-lg-4">

              <h3 className="card-title fw-semibold mb-1">

                <i className="bi bi-table me-2 text-primary" />

                Daftar Pengguna

              </h3>

              <div className="text-muted small mt-1">
                Data seluruh akun sistem.
              </div>

            </div>

            <div className="col-lg-8">

              <div className="row g-2 justify-content-lg-end">

                {/* FILTER ROLE */}

                <div className="col-sm-4 col-md-3">

                  <select
                    className="form-select form-select-sm"
                    value={filterRole}
                    onChange={(e) =>
                      setFilterRole(e.target.value)
                    }
                    aria-label="Filter role"
                  >

                    <option value="semua">
                      Semua Role
                    </option>

                    <option value="admin">
                      Administrator
                    </option>

                    <option value="pimpinan">
                      Pimpinan
                    </option>

                    <option value="santri">
                      Santri
                    </option>

                  </select>

                </div>

                {/* FILTER STATUS */}

                <div className="col-sm-4 col-md-3">

                  <select
                    className="form-select form-select-sm"
                    value={filterStatus}
                    onChange={(e) =>
                      setFilterStatus(e.target.value)
                    }
                    aria-label="Filter status"
                  >

                    <option value="semua">
                      Semua Status
                    </option>

                    <option value="1">
                      Aktif
                    </option>

                    <option value="0">
                      Nonaktif
                    </option>

                  </select>

                </div>

                {/* SEARCH */}

                <div className="col-sm-4 col-md-4">

                  <div className="input-group input-group-sm">

                    <input
                      type="search"
                      className="form-control"
                      placeholder="Cari pengguna..."
                      value={search}
                      onChange={(e) =>
                        setSearch(e.target.value)
                      }
                    />

                    <span className="input-group-text">
                      <i className="bi bi-search" />
                    </span>

                  </div>

                </div>

                {/* RESET */}

                <div className="col-auto">

                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    title="Reset filter"
                    onClick={() => {
                      setSearch("");
                      setFilterRole("semua");
                      setFilterStatus("semua");
                    }}
                  >

                    <i className="bi bi-arrow-counterclockwise" />

                  </button>

                </div>

              </div>

            </div>

          </div>

        </div>

        {/* CARD BODY */}

        <div className="card-body p-0">

          <div className="table-responsive">

            <table className="table table-hover table-striped align-middle mb-0">

              <thead className="table-light">

                <tr>

                  <th
                    className="text-center"
                    style={{ width: "70px" }}
                  >
                    No.
                  </th>

                  <th style={{ minWidth: "200px" }}>
                    Nama Lengkap
                  </th>

                  <th style={{ minWidth: "150px" }}>
                    Username / NIS
                  </th>

                  <th style={{ minWidth: "200px" }}>
                    Email
                  </th>

                  <th style={{ minWidth: "130px" }}>
                    Role
                  </th>

                  <th style={{ width: "110px" }}>
                    Status
                  </th>

                  <th
                    className="text-end pe-3"
                    style={{ minWidth: "165px" }}
                  >
                    Aksi
                  </th>

                </tr>

              </thead>

              <tbody>

                {filtered.length === 0 ? (

                  <tr>

                    <td
                      colSpan={7}
                      className="text-center py-5"
                    >

                      <i className="bi bi-inbox fs-1 text-muted d-block mb-2" />

                      <h6 className="text-muted">
                        Data pengguna tidak ditemukan
                      </h6>

                      <small className="text-muted">
                        Coba ubah kata kunci atau filter pencarian.
                      </small>

                    </td>

                  </tr>

                ) : (

                  filtered.map((user, index) => (

                    <tr key={user.id}>

                      {/* NOMOR */}

                      <td className="text-center text-muted">
                        {index + 1}
                      </td>

                      {/* NAMA */}

                      <td>

                        <div className="d-flex align-items-center">

                          <div
                            className={`rounded-circle bg-${roleColor[user.peran]}-subtle text-${roleColor[user.peran]} d-flex align-items-center justify-content-center me-2 fw-bold`}
                            style={{
                              width: "38px",
                              height: "38px",
                              minWidth: "38px",
                            }}
                          >

                            {user.nama_lengkap
                              .charAt(0)
                              .toUpperCase()}

                          </div>

                          <div>

                            <div className="fw-semibold">
                              {user.nama_lengkap}
                            </div>

                            <small className="text-muted">
                              ID: #{user.id}
                            </small>

                          </div>

                        </div>

                      </td>

                      {/* USERNAME */}

                      <td>

                        <div className="fw-medium">
                          {user.nama_pengguna}
                        </div>

                        {user.nis && (

                          <small className="text-muted">
                            NIS: {user.nis}
                          </small>

                        )}

                      </td>

                      {/* EMAIL */}

                      <td>

                        <span className="text-muted">
                          {user.email || "-"}
                        </span>

                      </td>

                      {/* ROLE */}

                      <td>

                        <span
                          className={`badge text-bg-${roleColor[user.peran]}`}
                        >

                          {roleLabel[user.peran]}

                        </span>

                      </td>

                      {/* STATUS */}

                      <td>

                        {Number(user.aktif) === 1 ? (

                          <span className="badge text-bg-success">
                            <i className="bi bi-check-circle me-1" />
                            Aktif
                          </span>

                        ) : (

                          <span className="badge text-bg-danger">
                            <i className="bi bi-x-circle me-1" />
                            Nonaktif
                          </span>

                        )}

                      </td>

                      {/* AKSI - PALING KANAN */}

                      <td className="text-end pe-3">

                        <div className="btn-group btn-group-sm">

                          {/* DETAIL */}

                          <button
                            type="button"
                            className="btn btn-info"
                            title="Detail"
                            onClick={() => openDetail(user)}
                            disabled={isPending}
                          >

                            <i className="bi bi-eye" />

                          </button>

                          {/* EDIT */}

                          <button
                            type="button"
                            className="btn btn-warning"
                            title="Edit"
                            onClick={() => openEdit(user)}
                            disabled={isPending}
                          >

                            <i className="bi bi-pencil-square" />

                          </button>

                          {/* STATUS */}

                          <button
                            type="button"
                            className={`btn ${
                              Number(user.aktif) === 1
                                ? "btn-danger"
                                : "btn-success"
                            }`}
                            title={
                              Number(user.aktif) === 1
                                ? "Nonaktifkan"
                                : "Aktifkan"
                            }
                            onClick={() => handleStatus(user)}
                            disabled={isPending}
                          >

                            <i
                              className={`bi ${
                                Number(user.aktif) === 1
                                  ? "bi-person-lock"
                                  : "bi-person-check"
                              }`}
                            />

                          </button>

                          {/* PUTUS AKUN SANTRI */}

                          {user.peran === "santri" && (

                            <button
                              type="button"
                              className="btn btn-secondary"
                              title="Putus akun santri"
                              onClick={() => handlePutus(user)}
                              disabled={isPending}
                            >

                              <i className="bi bi-link-45deg" />

                            </button>

                          )}

                        </div>

                      </td>

                    </tr>

                  ))

                )}

              </tbody>

            </table>

          </div>

        </div>

        {/* CARD FOOTER */}

        <div className="card-footer d-flex flex-wrap justify-content-between align-items-center gap-2">

          <small className="text-muted">

            Menampilkan{" "}
            <strong>{filtered.length}</strong>
            {" "}dari{" "}
            <strong>{pengguna.length}</strong>
            {" "}pengguna.

          </small>

          <small className="text-muted">

            <i className="bi bi-database me-1" />

            Data Manajemen Pengguna

          </small>

        </div>

      </div>

      {/* =====================================================
          MODAL TAMBAH / EDIT / DETAIL
      ===================================================== */}

      {modal && (

        <div
          className="modal d-block"
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              closeModal();
            }
          }}
        >

          <div className="modal-dialog modal-dialog-centered modal-lg">

            <div className="modal-content shadow-lg">

              {/* HEADER */}

              <div className="modal-header">

                <div>

                  <h5 className="modal-title fw-bold">

                    {modal === "tambah"
                      ? "Tambah Pengguna"
                      : modal === "edit"
                      ? "Edit Pengguna"
                      : "Detail Pengguna"}

                  </h5>

                  <small className="text-muted">

                    {modal === "tambah"
                      ? "Tambahkan akun baru ke dalam sistem."
                      : modal === "edit"
                      ? "Perbarui informasi akun pengguna."
                      : "Informasi lengkap akun pengguna."}

                  </small>

                </div>

                <button
                  type="button"
                  className="btn-close"
                  onClick={closeModal}
                  disabled={isPending}
                  aria-label="Tutup"
                />

              </div>

              {/* =================================================
                  DETAIL PENGGUNA
              ================================================= */}

              {modal === "detail" && selected ? (

                <>

                  <div className="modal-body">

                    <div className="text-center border-bottom pb-4 mb-4">

                      <div
                        className={`rounded-circle bg-${roleColor[selected.peran]} text-white d-inline-flex align-items-center justify-content-center`}
                        style={{
                          width: "75px",
                          height: "75px",
                        }}
                      >

                        <span className="fs-2 fw-bold">

                          {selected.nama_lengkap
                            .charAt(0)
                            .toUpperCase()}

                        </span>

                      </div>

                      <h5 className="fw-bold mt-3 mb-1">
                        {selected.nama_lengkap}
                      </h5>

                      <div className="text-muted small mb-2">
                        @{selected.nama_pengguna}
                      </div>

                      <span
                        className={`badge text-bg-${roleColor[selected.peran]}`}
                      >

                        {roleLabel[selected.peran]}

                      </span>

                      <span
                        className={`badge ms-2 ${
                          Number(selected.aktif) === 1
                            ? "text-bg-success"
                            : "text-bg-danger"
                        }`}
                      >

                        {Number(selected.aktif) === 1
                          ? "Aktif"
                          : "Nonaktif"}

                      </span>

                    </div>

                    <h6 className="fw-bold mb-3">
                      Informasi Akun
                    </h6>

                    <div className="row g-3">

                      {[
                        ["ID Pengguna", selected.id],
                        ["Username", selected.nama_pengguna],
                        ["Nama Lengkap", selected.nama_lengkap],
                        ["Email", selected.email || "-"],
                        ["Role", roleLabel[selected.peran]],
                        ["NIS", selected.nis || "-"],
                        [
                          "Status Akun",
                          Number(selected.aktif) === 1
                            ? "Aktif"
                            : "Nonaktif",
                        ],
                      ].map(([label, value]) => (

                        <div
                          className="col-md-6"
                          key={String(label)}
                        >

                          <div className="border rounded p-3 h-100">

                            <small className="text-muted d-block mb-1">
                              {label}
                            </small>

                            <strong>
                              {value}
                            </strong>

                          </div>

                        </div>

                      ))}

                    </div>

                  </div>

                  <div className="modal-footer">

                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={closeModal}
                    >

                      Tutup

                    </button>

                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => openEdit(selected)}
                    >

                      <i className="bi bi-pencil me-1" />

                      Edit Pengguna

                    </button>

                  </div>

                </>

              ) : (

                /* =================================================
                    FORM TAMBAH / EDIT
                ================================================= */

                <form
                  onSubmit={
                    modal === "tambah"
                      ? handleTambah
                      : handleUpdate
                  }
                >

                  <div className="modal-body">

                    {/* JENIS PENGGUNA */}

                    {modal === "tambah" && (

                      <div className="mb-3">

                        <label className="form-label fw-semibold">
                          Jenis Pengguna
                        </label>

                        <select
                          className="form-select"
                          value={peran}
                          onChange={(e) => {
                            setPeran(e.target.value as Role);
                            setNama("");
                            setUsername("");
                            setNis("");
                          }}
                        >

                          <option value="admin">
                            Administrator
                          </option>

                          <option value="pimpinan">
                            Pimpinan
                          </option>

                          <option value="santri">
                            Santri
                          </option>

                        </select>

                      </div>

                    )}

                    {/* PILIH SANTRI */}

                    {modal === "tambah" && peran === "santri" ? (

                      <div className="mb-3">

                        <label className="form-label fw-semibold">
                          Pilih Data Santri
                        </label>

                        <select
                          className="form-select"
                          required
                          value={nis}
                          onChange={(e) => setNis(e.target.value)}
                        >

                          <option value="">
                            -- Pilih Santri --
                          </option>

                          {daftarSantri.map((s) => (

                            <option
                              key={s.id}
                              value={s.nis}
                            >

                              {s.nis} - {s.nama_lengkap}

                            </option>

                          ))}

                        </select>

                        <small className="text-muted">
                          Username dan nama akun akan mengikuti data master santri.
                        </small>

                        {daftarSantri.length === 0 && (

                          <div className="alert alert-warning mt-2 mb-0">

                            <i className="bi bi-exclamation-triangle me-2" />

                            Semua santri sudah memiliki akun.

                          </div>

                        )}

                      </div>

                    ) : (

                      <>

                        {/* USERNAME */}

                        {modal === "tambah" && (

                          <div className="mb-3">

                            <label className="form-label fw-semibold">
                              Username
                            </label>

                            <input
                              type="text"
                              className="form-control"
                              value={username}
                              onChange={(e) =>
                                setUsername(e.target.value)
                              }
                              required
                              placeholder="Masukkan username"
                              autoComplete="username"
                            />

                          </div>

                        )}

                        {/* NAMA LENGKAP */}

                        <div className="mb-3">

                          <label className="form-label fw-semibold">
                            Nama Lengkap
                          </label>

                          <input
                            type="text"
                            className="form-control"
                            value={nama}
                            onChange={(e) =>
                              setNama(e.target.value)
                            }
                            required
                            placeholder="Masukkan nama lengkap"
                            disabled={
                              modal === "edit" &&
                              selected?.peran === "santri"
                            }
                          />

                          {modal === "edit" &&
                            selected?.peran === "santri" && (

                              <small className="text-muted">
                                Nama akun santri mengikuti data master santri.
                              </small>

                            )}

                        </div>

                      </>

                    )}

                    {/* EMAIL */}

                    <div className="mb-3">

                      <label className="form-label fw-semibold">

                        Email

                        <small className="text-muted fw-normal ms-1">
                          (Opsional)
                        </small>

                      </label>

                      <input
                        type="email"
                        className="form-control"
                        value={email}
                        onChange={(e) =>
                          setEmail(e.target.value)
                        }
                        placeholder="nama@email.com"
                        autoComplete="email"
                      />

                    </div>

                    {/* PASSWORD */}

                    <div className="mb-2">

                      <label className="form-label fw-semibold">
                        Password
                      </label>

                      <input
                        type="password"
                        className="form-control"
                        value={password}
                        onChange={(e) =>
                          setPassword(e.target.value)
                        }
                        required={modal === "tambah"}
                        minLength={8}
                        placeholder={
                          modal === "edit"
                            ? "Kosongkan jika tidak diubah"
                            : "Minimal 8 karakter"
                        }
                        autoComplete="new-password"
                      />

                      {modal === "edit" && (

                        <small className="text-muted">
                          Password lama tidak akan berubah jika dikosongkan.
                        </small>

                      )}

                    </div>

                  </div>

                  {/* FOOTER FORM */}

                  <div className="modal-footer">

                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={closeModal}
                      disabled={isPending}
                    >

                      Batal

                    </button>

                    <button
                      type="submit"
                      className="btn btn-primary"
                      disabled={
                        isPending ||
                        (
                          modal === "tambah" &&
                          peran === "santri" &&
                          daftarSantri.length === 0
                        )
                      }
                    >

                      {isPending ? (

                        <>

                          <span className="spinner-border spinner-border-sm me-2" />

                          Menyimpan...

                        </>

                      ) : (

                        <>

                          <i className="bi bi-check-lg me-1" />

                          {modal === "tambah"
                            ? "Simpan Pengguna"
                            : "Simpan Perubahan"}

                        </>

                      )}

                    </button>

                  </div>

                </form>

              )}

            </div>

          </div>

        </div>

      )}

      {/* MODAL BACKDROP */}

      {modal && (

        <div
          className="modal-backdrop fade show"
          onClick={closeModal}
        />

      )}

    </div>
  );
}
