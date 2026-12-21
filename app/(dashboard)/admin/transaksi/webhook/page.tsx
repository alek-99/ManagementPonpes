import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getWebhookLogs } from "@/app/actions/keuangan/webhook-log";
import WebhookLogClient from "@/components/keuangan/WebhookLogClient";

export const metadata = {
  title: "Log Webhook KaseraPay",
};

export default async function WebhookLogPage({
  searchParams,
}: {
  searchParams: Promise<{
    pencarian?: string;
    status?: string;
    halaman?: string;
  }>;
}) {
  await requireRole(["admin"]);

  const params = await searchParams;
  const halaman = Math.max(1, Number.parseInt(params.halaman ?? "1", 10) || 1);
  const pencarian = params.pencarian ?? "";
  const status = params.status ?? "";

  const result = await getWebhookLogs({
    pencarian,
    status,
    halaman,
    batas: 20,
  });

  return (
    <div className="container-fluid py-3">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
        <div>
          <h3 className="fw-bold mb-1">Log Webhook KaseraPay</h3>
          <p className="text-secondary mb-0">
            Pantau notifikasi webhook masuk dari payment gateway KaseraPay.
          </p>
        </div>

        <Link href="/admin/transaksi" className="btn btn-outline-secondary">
          <i className="bi bi-arrow-left me-1" />
          Kembali ke Transaksi
        </Link>
      </div>

      <WebhookLogClient
        data={result.data}
        total={result.total}
        halaman={result.halaman}
        totalHalaman={result.totalHalaman}
        initialPencarian={pencarian}
        initialStatus={status}
      />
    </div>
  );
}
