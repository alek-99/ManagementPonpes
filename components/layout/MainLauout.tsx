import type { ReactNode } from "react";

import type { SessionUser } from "@/lib/auth";

import Sidebar from "./Sidebar";
import Topbar from "./Topbar";
import Breadcrumb from "./Breadcrumb";
import Footer from "./Footer";
import AdminLTEClient from "./AdminLTEClient";
import BodyLayoutClasses from "./BodyLayoutClasses";

interface MainLayoutProps {
  user: SessionUser;
  children: ReactNode;
}

export default function MainLayout({ user, children }: MainLayoutProps) {
  const title =
    user.peran === "admin"
      ? "Administrator"
      : user.peran === "pimpinan"
        ? "Panel Pimpinan"
        : "Panel Santri";

  return (
    <div className="app-wrapper">
      <BodyLayoutClasses />
      <AdminLTEClient />

      <Topbar user={user} />
      <Sidebar user={user} />

      <main className="app-main">
        {/* CONTENT HEADER */}
        <div className="app-content-header">
          <div className="container-fluid">
            <div className="row">
              <div className="col-sm-6">
                <h3 className="mb-0 d-inline-block bg-primary text-white rounded-pill px-2 py-1 fs-6 fw-bold">
                  {title}
                </h3>
              </div>
              <div className="col-sm-6">
                <div className="float-sm-end">
                  <Breadcrumb />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* CONTENT */}
        <div className="app-content">
          <div className="container-fluid">{children}</div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
