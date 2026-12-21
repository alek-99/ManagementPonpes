
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getTransaksi } from "@/app/actions/keuangan/transaksi";
import TransaksiTable from "@/components/keuangan/TransaksiTable";

export default async function TransaksiAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ halaman?: string }>;
}) {
  await requireRole(["admin"]);

  const params = await searchParams;
  const halaman = Math.max(
    1,
    Number.parseInt(params.halaman ?? "1", 10) || 1
  );

  const result = await getTransaksi({
    halaman,
    batas: 15,
  });

  return (
    <div className="container-fluid py-3">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
        <div>
          <h3 className="fw-bold mb-1">Transaksi Pembayaran</h3>
          <p className="text-secondary mb-0">
            Kelola seluruh transaksi pembayaran pondok.
          </p>
        </div>

        <div className="d-flex gap-2">
          <Link
            href="/admin/keuangan"
            className="btn btn-outline-secondary"
          >
            <i className="bi bi-arrow-left me-1" />
            Kembali
          </Link>
          <Link
            href="/admin/transaksi/webhook"
            className="btn btn-outline-info"
          >
            <i className="bi bi-activity me-1" />
            Log Webhook
          </Link>
          <Link
            href="/admin/transaksi/manual"
            className="btn btn-primary"
          >
            <i className="bi bi-plus-lg me-1" />
            Pembayaran Tunai
          </Link>
        </div>
      </div>

      <TransaksiTable
        data={result.data as never[]}
        total={result.total}
        halaman={result.halaman}
        totalHalaman={result.totalHalaman}
        role="admin"
      />
    </div>
  );
}
