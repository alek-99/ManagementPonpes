import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getKuitansiList } from "@/app/actions/keuangan/kuitansi";
import KuitansiClient from "@/components/keuangan/KuitansiClient";

export const metadata = {
  title: "Kuitansi Pembayaran",
};

export default async function KuitansiAdminPage({
  searchParams,
}: {
  searchParams: Promise<{
    pencarian?: string;
    metode?: string;
    halaman?: string;
  }>;
}) {
  await requireRole(["admin"]);

  const params = await searchParams;
  const halaman = Math.max(1, Number.parseInt(params.halaman ?? "1", 10) || 1);
  const pencarian = params.pencarian ?? "";
  const metode = params.metode ?? "";

  const result = await getKuitansiList({
    pencarian,
    metode,
    halaman,
    batas: 15,
  });

  return (
    <div className="container-fluid py-3">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
        <div>
          <h3 className="fw-bold mb-1">Kuitansi Pembayaran</h3>
          <p className="text-secondary mb-0">
            Daftar kuitansi resmi yang diterbitkan dari transaksi berhasil.
          </p>
        </div>

        <div className="d-flex gap-2">
          <Link href="/admin/transaksi" className="btn btn-outline-secondary">
            <i className="bi bi-wallet2 me-1" />
            Lihat Transaksi
          </Link>
        </div>
      </div>

      <KuitansiClient
        data={result.data}
        total={result.total}
        halaman={result.halaman}
        totalHalaman={result.totalHalaman}
        initialPencarian={pencarian}
        initialMetode={metode}
      />
    </div>
  );
}
