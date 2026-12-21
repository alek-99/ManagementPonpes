
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getLaporanKeuangan } from "@/app/actions/keuangan/laporan-keuangan";
import { getTransaksi } from "@/app/actions/keuangan/transaksi";
import KeuanganStatistik from "@/components/keuangan/KeuanganStatistik";
import TransaksiTable from "@/components/keuangan/TransaksiTable";

export default async function KeuanganPimpinanPage({
  searchParams,
}: {
  searchParams: Promise<{ halaman?: string }>;
}) {
  await requireRole(["pimpinan"]);

  const params = await searchParams;
  const halaman = Math.max(
    1,
    Number.parseInt(params.halaman ?? "1", 10) || 1
  );

  const [laporan, transaksi] = await Promise.all([
    getLaporanKeuangan({}),
    getTransaksi({ halaman, batas: 10 }),
  ]);

  const stats = laporan.ringkasan;

  return (
    <div className="container-fluid py-3">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div>
          <h3 className="fw-bold mb-1">Monitoring Keuangan</h3>
          <p className="text-secondary mb-0">
            Ringkasan penerimaan dan aktivitas pembayaran pondok.
          </p>
        </div>

        <Link
          href="/pimpinan/keuangan/laporan"
          className="btn btn-primary"
        >
          <i className="bi bi-file-earmark-bar-graph me-1" />
          Laporan Keuangan
        </Link>
      </div>

      <KeuanganStatistik
        totalPenerimaan={stats.total_penerimaan ?? 0}
        totalBiayaAdmin={stats.total_biaya_admin ?? 0}
        jumlahTransaksi={stats.jumlah_transaksi ?? 0}
        jumlahSantri={stats.jumlah_santri ?? 0}
      />

      <div className="alert alert-info border-0">
        <i className="bi bi-info-circle me-2" />
        Halaman ini hanya menyediakan akses pemantauan. Tindakan
        pencatatan dan verifikasi pembayaran hanya dapat dilakukan admin.
      </div>

      <TransaksiTable
        data={transaksi.data as never[]}
        total={transaksi.total}
        halaman={transaksi.halaman}
        totalHalaman={transaksi.totalHalaman}
        role="pimpinan"
      />
    </div>
  );
}
