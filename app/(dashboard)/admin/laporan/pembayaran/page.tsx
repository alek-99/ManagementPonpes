import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getLaporanKeuangan } from "@/app/actions/keuangan/laporan-keuangan";
import KeuanganStatistik from "@/components/keuangan/KeuanganStatistik";
import LaporanKeuangan from "@/components/keuangan/LaporanKeuangan";

export const metadata = {
  title: "Laporan Pembayaran",
};

export default async function LaporanPembayaranPage({
  searchParams,
}: {
  searchParams: Promise<{
    dari?: string;
    sampai?: string;
    metode?: string;
  }>;
}) {
  await requireRole(["admin"]);

  const params = await searchParams;

  const laporan = await getLaporanKeuangan({
    dari: params.dari,
    sampai: params.sampai,
    metode: params.metode,
  });

  return (
    <div className="container-fluid py-3">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
        <div>
          <h3 className="fw-bold mb-1">Laporan Pembayaran</h3>
          <p className="text-secondary mb-0">
            Rekapitulasi penerimaan pembayaran santri berdasarkan metode, bulan, dan jenis.
          </p>
        </div>

        <div className="d-flex gap-2">
          <Link
            href="/admin/laporan/tunggakan"
            className="btn btn-outline-warning"
          >
            <i className="bi bi-exclamation-circle me-1" />
            Laporan Tunggakan
          </Link>
          <Link
            href="/admin/laporan/pengeluaran"
            className="btn btn-outline-danger"
          >
            <i className="bi bi-graph-down me-1" />
            Laporan Pengeluaran
          </Link>
        </div>
      </div>

      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body">
          <form className="row g-3 align-items-end">
            <div className="col-md-3">
              <label className="form-label small fw-semibold">Dari tanggal</label>
              <input
                type="date"
                name="dari"
                defaultValue={params.dari}
                className="form-control"
              />
            </div>

            <div className="col-md-3">
              <label className="form-label small fw-semibold">
                Sampai tanggal
              </label>
              <input
                type="date"
                name="sampai"
                defaultValue={params.sampai}
                className="form-control"
              />
            </div>

            <div className="col-md-3">
              <label className="form-label small fw-semibold">
                Metode pembayaran
              </label>
              <select
                name="metode"
                className="form-select"
                defaultValue={params.metode ?? ""}
              >
                <option value="">Semua metode</option>
                <option value="kaserapay">KaseraPay</option>
                <option value="tunai">Tunai</option>
                <option value="transfer_manual">Transfer manual</option>
              </select>
            </div>

            <div className="col-md-3 d-flex gap-2">
              <button type="submit" className="btn btn-primary flex-fill">
                <i className="bi bi-funnel me-1" />
                Terapkan
              </button>
              <Link
                href="/admin/laporan/pembayaran"
                className="btn btn-outline-secondary"
              >
                Reset
              </Link>
            </div>
          </form>
        </div>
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
