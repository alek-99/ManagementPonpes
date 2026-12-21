import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { getDetailTransaksi } from "@/app/actions/keuangan/transaksi";
import TransaksiDetailClient from "@/components/keuangan/TransaksiDetailClient";

export const metadata = {
  title: "Detail Transaksi",
};

export default async function TransaksiDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole(["admin"]);

  const { id } = await params;
  const transaksiId = Number(id);

  if (!Number.isSafeInteger(transaksiId) || transaksiId <= 0) {
    notFound();
  }

  const detail = await getDetailTransaksi(transaksiId);

  if (!detail) {
    notFound();
  }

  return (
    <div className="container-fluid py-3">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
        <div>
          <h3 className="fw-bold mb-1">Detail Transaksi Pembayaran</h3>
          <p className="text-secondary mb-0">
            Informasi lengkap transaksi, rincian tagihan, dan kuitansi.
          </p>
        </div>

        <Link href="/admin/transaksi" className="btn btn-outline-secondary">
          <i className="bi bi-arrow-left me-1" />
          Kembali ke Daftar
        </Link>
      </div>

      <TransaksiDetailClient data={detail} />
    </div>
  );
}
