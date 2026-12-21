
import { requireRole } from "@/lib/auth";
import { getLaporanKeuangan } from "@/app/actions/keuangan/laporan-keuangan";
import KeuanganStatistik from "@/components/keuangan/KeuanganStatistik";
import LaporanKeuangan from "@/components/keuangan/LaporanKeuangan";

export default async function LaporanPimpinanPage() {
  await requireRole(["pimpinan"]);

  const laporan = await getLaporanKeuangan({});

  return (
    <div className="container-fluid py-3">
      <div className="mb-4">
        <h3 className="fw-bold mb-1">Laporan Keuangan</h3>
        <p className="text-secondary mb-0">
          Rekapitulasi penerimaan pembayaran pondok pesantren.
        </p>
      </div>

      <KeuanganStatistik
        totalPenerimaan={laporan.ringkasan.total_penerimaan ?? 0}
        totalBiayaAdmin={laporan.ringkasan.total_biaya_admin ?? 0}
        jumlahTransaksi={laporan.ringkasan.jumlah_transaksi ?? 0}
        jumlahSantri={laporan.ringkasan.jumlah_santri ?? 0}
      />

      <LaporanKeuangan data={laporan as never} />
    </div>
  );
}
