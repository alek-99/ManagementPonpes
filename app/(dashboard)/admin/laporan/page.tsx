
import { requireRole } from "@/lib/auth";
import { getLaporanKeuangan } from "@/app/actions/keuangan/laporan-keuangan";
import KeuanganStatistik from "@/components/keuangan/KeuanganStatistik";
import LaporanKeuangan from "@/components/keuangan/LaporanKeuangan";

export default async function LaporanAdminPage({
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
      <div className="mb-4">
        <h3 className="fw-bold mb-1">Laporan Keuangan</h3>
        <p className="text-secondary mb-0">
          Analisis penerimaan pembayaran pondok pesantren.
        </p>
      </div>

      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body">
          <form className="row g-3 align-items-end">
            <div className="col-md-3">
              <label className="form-label">Dari tanggal</label>
              <input
                type="date"
                name="dari"
                defaultValue={params.dari}
                className="form-control"
              />
            </div>

            <div className="col-md-3">
              <label className="form-label">Sampai tanggal</label>
              <input
                type="date"
                name="sampai"
                defaultValue={params.sampai}
                className="form-control"
              />
            </div>

            <div className="col-md-3">
              <label className="form-label">Metode pembayaran</label>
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
              <button className="btn btn-primary flex-fill">
                <i className="bi bi-funnel me-1" />
                Terapkan
              </button>
              <a
                href="/admin/keuangan/laporan"
                className="btn btn-outline-secondary"
              >
                Reset
              </a>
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
