import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getPengaturan } from "@/app/actions/pengaturan";
import PengaturanClient from "@/components/admin/PengaturanClient";

export const metadata = {
  title: "Pengaturan Pondok",
};

export default async function PengaturanAdminPage() {
  await requireRole(["admin"]);

  const data = await getPengaturan();

  return (
    <div className="container-fluid py-3">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
        <div>
          <h3 className="fw-bold mb-1">Pengaturan Pondok</h3>
          <p className="text-secondary mb-0">
            Konfigurasi identitas lembaga, jadwal tagihan, dan kebijakan pembayaran.
          </p>
        </div>

        <Link href="/admin" className="btn btn-outline-secondary">
          <i className="bi bi-arrow-left me-1" />
          Kembali ke Dashboard
        </Link>
      </div>

      <PengaturanClient initialData={data} />
    </div>
  );
}
