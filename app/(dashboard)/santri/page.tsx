import { requireRole } from "@/lib/auth";

export default async function SantriDashboard() {
  const user = await requireRole(["santri"]);

  return (
    <div className="container-fluid p-4">

      <h3 className="fw-bold">
        Dashboard Santri
      </h3>

      <p>
        Assalamualaikum, {user.nama_lengkap}
      </p>

      <div className="alert alert-warning">
        Anda login sebagai Santri.
      </div>

    </div>
  );
}