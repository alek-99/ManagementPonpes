import Link from "next/link";

import type { SessionUser } from "@/lib/auth";
import { navigation } from "@/lib/navigation";
import { logoutAction } from "@/app/actions/auth";

interface TopbarProps {
  user: SessionUser;
}

export default function Topbar({ user }: TopbarProps) {
  const nav = navigation[user.peran];

  return (
    <nav className="app-header navbar navbar-expand ponpes-topbar">
      <div className="container-fluid">
        {/* LEFT */}
        <ul className="navbar-nav">
          <li className="nav-item">
            <button
              className="nav-link border-0 bg-transparent"
              type="button"
              data-lte-toggle="sidebar"
              aria-label="Toggle sidebar"
            >
              <i className="bi bi-list fs-4" />
            </button>
          </li>

          <li className="nav-item d-none d-sm-flex align-items-center">
            <span className="topbar-title small">
              Sistem Manajemen Pondok Pesantren
            </span>
          </li>
        </ul>

        {/* RIGHT */}
        <ul className="navbar-nav ms-auto">
          {/* ROLE */}
          <li className="nav-item d-none d-md-flex align-items-center me-3">
            <span className="badge bg-white text-success">
              {user.peran.toUpperCase()}
            </span>
          </li>

          {/* PROFILE DROPDOWN */}
          <li className="nav-item dropdown user-menu">
            <button
              className="nav-link dropdown-toggle d-flex align-items-center gap-2 border-0 bg-transparent"
              data-bs-toggle="dropdown"
              type="button"
            >
              <span
                className="rounded-circle bg-white text-success d-flex align-items-center justify-content-center"
                style={{ width: 35, height: 35 }}
              >
                <i className="bi bi-person-fill" />
              </span>

              <span className="d-none d-md-inline">{user.nama_lengkap}</span>
            </button>

            <ul className="dropdown-menu dropdown-menu-lg dropdown-menu-end">
              <li className="user-header bg-success">
                <div
                  className="rounded-circle bg-white text-success d-flex align-items-center justify-content-center mx-auto mb-2"
                  style={{ width: 65, height: 65 }}
                >
                  <i className="bi bi-person-fill fs-1" />
                </div>

                <p>
                  {user.nama_lengkap}
                  <small>
                    {user.nama_pengguna} · {user.peran}
                  </small>
                </p>
              </li>

              <li className="user-footer">
                <Link
                  href={
                    user.peran === "santri" ? "/santri/profil" : nav.dashboard
                  }
                  className="btn btn-default btn-flat"
                >
                  <i className="bi bi-person me-1" />
                  Profil
                </Link>

                <form action={logoutAction}>
                  <button
                    type="submit"
                    className="btn btn-default btn-flat float-end"
                  >
                    <i className="bi bi-box-arrow-right me-1" />
                    Logout
                  </button>
                </form>
              </li>
            </ul>
          </li>
        </ul>
      </div>
    </nav>
  );
}