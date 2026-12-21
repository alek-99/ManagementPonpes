import Link from "next/link";
import { requireRole } from "@/lib/auth";
import {
  getPengumumanAdmin,
  getTargetOptions,
} from "@/app/actions/komunikasi/pengumuman";
import PengumumanClient from "@/components/admin/PengumumanClient";

export const metadata = {
  title: "Pengumuman Pondok",
};

export default async function PengumumanAdminPage() {
  await requireRole(["admin"]);

  const [data, options] = await Promise.all([
    getPengumumanAdmin(),
    getTargetOptions(),
  ]);

  return (
    <div className="container-fluid py-3">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
        <div>
          <h3 className="fw-bold mb-1">Pengumuman</h3>
          <p className="text-secondary mb-0">
            Buat pengumuman untuk santri dan kirimkan otomatis via antrian WhatsApp.
          </p>
        </div>

        <Link href="/admin/notifikasi" className="btn btn-outline-success">
          <i className="bi bi-whatsapp me-1" />
          Antrian Notifikasi WA
        </Link>
      </div>

      <PengumumanClient
        data={data}
        kelasList={options.kelas}
        kamarList={options.kamar}
      />
    </div>
  );
}
