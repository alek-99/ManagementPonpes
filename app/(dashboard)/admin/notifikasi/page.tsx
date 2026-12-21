import Link from "next/link";
import { requireRole } from "@/lib/auth";
import {
  getNotifikasiAdmin,
  getSantriWaliOptions,
} from "@/app/actions/komunikasi/notifikasi";
import { getTemplates } from "@/app/actions/komunikasi/template";
import NotifikasiWaClient from "@/components/admin/NotifikasiWaClient";

export const metadata = {
  title: "Notifikasi WhatsApp",
};

export default async function NotifikasiAdminPage({
  searchParams,
}: {
  searchParams: Promise<{
    pencarian?: string;
    status?: string;
    jenis?: string;
    halaman?: string;
  }>;
}) {
  await requireRole(["admin"]);

  const params = await searchParams;
  const halaman = Math.max(1, Number.parseInt(params.halaman ?? "1", 10) || 1);

  const [notifRes, waliOptions, templates] = await Promise.all([
    getNotifikasiAdmin({
      pencarian: params.pencarian,
      status: params.status,
      jenis: params.jenis,
      halaman,
      batas: 20,
    }),
    getSantriWaliOptions(),
    getTemplates(),
  ]);

  return (
    <div className="container-fluid py-3">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
        <div>
          <h3 className="fw-bold mb-1">Notifikasi WhatsApp</h3>
          <p className="text-secondary mb-0">
            Pantau antrian, log pengiriman Fonnte, dan kirim ulang pesan gagal.
          </p>
        </div>

        <div className="d-flex gap-2">
          <Link
            href="/admin/template-notifikasi"
            className="btn btn-outline-secondary"
          >
            <i className="bi bi-chat-square-text me-1" />
            Template Pesan
          </Link>
          <Link href="/admin/pengumuman" className="btn btn-outline-primary">
            <i className="bi bi-megaphone me-1" />
            Pengumuman
          </Link>
        </div>
      </div>

      <NotifikasiWaClient
        data={notifRes.data}
        total={notifRes.total}
        halaman={notifRes.halaman}
        totalHalaman={notifRes.totalHalaman}
        statistik={notifRes.statistik}
        waliOptions={waliOptions}
        templates={templates}
        initialFilters={{
          pencarian: params.pencarian ?? "",
          status: params.status ?? "",
          jenis: params.jenis ?? "",
        }}
      />
    </div>
  );
}
