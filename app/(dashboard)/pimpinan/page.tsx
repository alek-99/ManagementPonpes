import { requireRole } from "@/lib/auth";

export default async function PimpinanDashboard() {
  const user = await requireRole(["pimpinan"]);

  return (
    <div className="container-fluid p-4">

      <h3 className="fw-bold">
        Dashboard Pimpinan
      </h3>

      <p>
        Selamat datang, {user.nama_lengkap}
      </p>

      <div className="alert alert-primary">
        Anda login sebagai Pimpinan Pondok Pesantren.
      </div>

    </div>
  );
}