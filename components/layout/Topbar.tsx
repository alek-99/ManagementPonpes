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
    <nav className="app-header navbar navbar-expand bg-body">
      <div className="container-fluid">
        {/* LEFT */}
        <ul className="navbar-nav">
          <li className="nav-item">
            <a
              className="nav-link"
              data-lte-toggle="sidebar"
              href="#"
              role="button"
              aria-label="Toggle sidebar"
            >
              <i className="bi bi-list" />
            </a>
          </li>

          <li className="nav-item d-none d-md-block">
            <span className="nav-link">Sistem Manajemen Pondok Pesantren</span>
          </li>
        </ul>

        {/* RIGHT */}
        <ul className="navbar-nav ms-auto">
          <li className="nav-item d-none d-md-flex align-items-center me-2">
            <span className="badge text-bg-primary">
              {user.peran.toUpperCase()}
            </span>
          </li>

          <li className="nav-item dropdown user-menu">
            <a
              href="#"
              className="nav-link dropdown-toggle"
              data-bs-toggle="dropdown"
            >
              <span className="d-none d-md-inline">{user.nama_lengkap}</span>
            </a>

            <ul className="dropdown-menu dropdown-menu-lg dropdown-menu-end">
              <li className="user-header text-bg-primary">
                <div
                  className="rounded-circle bg-white text-primary d-flex align-items-center justify-content-center mx-auto mb-2"
                  style={{ width: 80, height: 80 }}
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
                  Profil
                </Link>

                <form action={logoutAction} className="float-end">
                  <button type="submit" className="btn btn-default btn-flat">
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