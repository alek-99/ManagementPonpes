"use client";

import Link from "next/link";

import {
  ubahStatusPengguna,
} from "@/app/actions/pengguna";

interface Props {
  id: number;
  aktif: number;
}

export default function PenggunaActions({
  id,
  aktif,
}: Props) {
  return (
    <div className="d-flex gap-1">

      <Link
        href={`/admin/pengguna/${id}`}
        className="btn btn-sm btn-outline-info"
        title="Detail"
      >
        <i className="bi bi-eye" />
      </Link>

      <Link
        href={`/admin/pengguna/edit/${id}`}
        className="btn btn-sm btn-outline-primary"
        title="Edit"
      >
        <i className="bi bi-pencil-square" />
      </Link>

      <form
        action={async () => {
          if (!window.confirm(
            aktif
              ? "Nonaktifkan akun pengguna ini?"
              : "Aktifkan kembali akun pengguna ini?"
          )) return;

          await ubahStatusPengguna(
            id,
            aktif ? 0 : 1
          );
        }}
      >
        <button
          type="submit"
          className={`btn btn-sm ${
            aktif
              ? "btn-outline-danger"
              : "btn-outline-success"
          }`}
          title={aktif ? "Nonaktifkan" : "Aktifkan"}
        >
          <i className={`bi ${
            aktif ? "bi-person-x" : "bi-person-check"
          }`} />
        </button>
      </form>

    </div>
  );
}