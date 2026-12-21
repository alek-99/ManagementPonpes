import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getTemplates } from "@/app/actions/komunikasi/template";
import TemplateNotifikasiClient from "@/components/admin/TemplateNotifikasiClient";

export const metadata = {
  title: "Template Pesan WhatsApp",
};

export default async function TemplateNotifikasiPage() {
  await requireRole(["admin"]);

  const data = await getTemplates();

  return (
    <div className="container-fluid py-3">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
        <div>
          <h3 className="fw-bold mb-1">Template Pesan Notifikasi</h3>
          <p className="text-secondary mb-0">
            Kelola format pesan WhatsApp berplaceholder untuk tagihan, pengingat, dan pembayaran.
          </p>
        </div>

        <Link href="/admin/notifikasi" className="btn btn-outline-success">
          <i className="bi bi-whatsapp me-1" />
          Log Notifikasi WA
        </Link>
      </div>

      <TemplateNotifikasiClient data={data} />
    </div>
  );
}
