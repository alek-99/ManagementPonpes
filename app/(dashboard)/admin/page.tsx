
import { Suspense } from "react";
import { requireRole } from "@/lib/auth";

async function AdminDashboardContent() {
  const user = await requireRole(["admin"]);

  return (
    <div className="container-fluid p-4">
      <h3 className="fw-bold">
        Dashboard Admin
      </h3>

      <p>
        Selamat datang, {user.nama_lengkap}
      </p>

      <div className="alert alert-success">
        Anda login sebagai Administrator.
      </div>
    </div>
  );
}

export default function AdminDashboard() {
  return (
    <Suspense
      fallback={
        <div className="container-fluid p-4">
          <div className="placeholder-glow">
            <span className="placeholder col-4 mb-3" />
            <span className="placeholder col-6" />
          </div>
          <p className="text-muted mt-3">
            Memuat dashboard...
          </p>
        </div>
      }
    >
      <AdminDashboardContent />
    </Suspense>
  );
}
