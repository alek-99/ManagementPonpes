
"use client";

import { useState } from "react";

interface SantriOption {
  nis: string;
  nama_lengkap: string;
}

interface Props {
  santriList?: SantriOption[];
  defaultRole?: "admin" | "pimpinan" | "santri";
  initial?: {
    nama_lengkap: string;
    email: string | null;
    peran: string;
  };
  action: (formData: FormData) => void | Promise<void>;
  mode?: "create" | "edit";
}

export default function PenggunaForm({
  santriList = [],
  defaultRole = "admin",
  initial,
  action,
  mode = "create",
}: Props) {
  const [role, setRole] = useState(
    initial?.peran || defaultRole
  );

  const isSantri = role === "santri";
  const isEdit = mode === "edit";

  return (
    <form action={action}>

      {/* ROLE */}
      {!isEdit && (
        <div className="mb-3">

          <label className="form-label fw-semibold">
            Role Pengguna <span className="text-danger">*</span>
          </label>

          <select
            name="peran"
            className="form-select"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            required
          >
            <option value="admin">Administrator</option>
            <option value="pimpinan">Pimpinan</option>
            <option value="santri">Santri</option>
          </select>

          <small className="text-muted">
            Pilih jenis akun yang akan dibuat.
          </small>

        </div>
      )}

      {/* SANTRI */}
      {!isEdit && isSantri && (
        <div className="mb-3">

          <label className="form-label fw-semibold">
            Pilih Santri
          </label>

          <select
            name="nis"
            className="form-select"
            required
            defaultValue=""
          >
            <option value="">
              -- Pilih Santri --
            </option>

            {santriList.map((santri) => (
              <option
                key={santri.nis}
                value={santri.nis}
              >
                {santri.nis} - {santri.nama_lengkap}
              </option>
            ))}

          </select>

          {santriList.length === 0 && (
            <small className="text-danger">
              Tidak ada santri yang belum memiliki akun.
            </small>
          )}

          <div className="alert alert-info mt-3 py-2">
            <i className="bi bi-info-circle me-2" />
            Username akun santri otomatis menggunakan NIS.
            Nama diambil dari data master santri.
          </div>

        </div>
      )}

      {/* ADMIN / PIMPINAN */}
      {!isSantri && (
        <>
          <div className="mb-3">

            <label className="form-label fw-semibold">
              Username
            </label>

            <input
              name="nama_pengguna"
              className="form-control"
              placeholder="Masukkan username"
              required
              disabled={isEdit}
            />

            {isEdit && (
              <small className="text-muted">
                Username tidak dapat diubah.
              </small>
            )}

          </div>

          <div className="mb-3">

            <label className="form-label fw-semibold">
              Nama Lengkap
            </label>

            <input
              name="nama_lengkap"
              className="form-control"
              defaultValue={initial?.nama_lengkap || ""}
              placeholder="Masukkan nama lengkap"
              required
            />

          </div>
        </>
      )}

      {/* EMAIL */}
      <div className="mb-3">

        <label className="form-label fw-semibold">
          Email
        </label>

        <input
          type="email"
          name="email"
          className="form-control"
          defaultValue={initial?.email || ""}
          placeholder="contoh@email.com"
        />

      </div>

      {/* PASSWORD */}
      <div className="mb-4">

        <label className="form-label fw-semibold">
          {isEdit ? "Password Baru (Opsional)" : "Password"}
        </label>

        <input
          type="password"
          name="password"
          className="form-control"
          minLength={8}
          required={!isEdit}
          autoComplete="new-password"
          placeholder={
            isEdit
              ? "Kosongkan jika tidak ingin mengganti"
              : "Minimal 8 karakter"
          }
        />

      </div>

      <div className="d-flex justify-content-end gap-2">

        <a
          href="/admin/pengguna"
          className="btn btn-light border"
        >
          Batal
        </a>

        <button
          type="submit"
          className="btn btn-success"
          disabled={!isEdit && isSantri && santriList.length === 0}
        >
          <i className="bi bi-save me-2" />
          {isEdit ? "Simpan Perubahan" : "Buat Akun"}
        </button>

      </div>

    </form>
  );
}
