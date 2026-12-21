
import pool from "@/lib/db";
import DashboardCharts from "@/components/admin/Dashboard-Chart";
import type { RowDataPacket } from "mysql2";


type CountRow = RowDataPacket & {
  total: number;
};

type MoneyRow = RowDataPacket & {
  total: number;
};

type ChartRow = RowDataPacket & {
  periode: string;
  pemasukan: number;
  pengeluaran: number;
};

type StatusRow = RowDataPacket & {
  status: string;
  jumlah: number;
};

type TransactionRow = RowDataPacket & {
  kode_transaksi: string;
  nama_lengkap: string;
  nis: string;
  metode: string;
  total_bayar: number;
  status: string;
  dibuat_pada: Date;
};

type OverdueRow = RowDataPacket & {
  nama_lengkap: string;
  nis: string;
  kelas: string | null;
  jumlah_tagihan: number;
  total_tunggakan: number;
};

const formatRupiah = (value: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);

const formatTanggal = (value: Date) =>
  new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));

const bulanIndonesia = [
  "Jan", "Feb", "Mar", "Apr",
  "Mei", "Jun", "Jul", "Agu",
  "Sep", "Okt", "Nov", "Des",
];

async function getDashboardData() {
  const [
    [santriRows],
    [pemasukanRows],
    [tagihanRows],
    [tunggakanRows],
    [chartRows],
    [statusRows],
    [transaksiRows],
    [overdueRows],
  ] = await Promise.all([
    pool.execute<CountRow[]>(
      `SELECT COUNT(*) AS total
       FROM santri
       WHERE status = 'aktif'`
    ),

    pool.execute<MoneyRow[]>(
      `SELECT COALESCE(SUM(total_bayar), 0) AS total
       FROM transaksi_pembayaran
       WHERE status = 'berhasil'
       AND YEAR(dibayar_pada) = YEAR(CURDATE())
       AND MONTH(dibayar_pada) = MONTH(CURDATE())`
    ),

    pool.execute<CountRow[]>(
      `SELECT COUNT(*) AS total
       FROM tagihan
       WHERE status IN ('belum_bayar', 'sebagian')`
    ),

    pool.execute<CountRow[]>(
      `SELECT COUNT(DISTINCT santri_id) AS total
       FROM tagihan
       WHERE status IN ('belum_bayar', 'sebagian')
       AND jatuh_tempo < CURDATE()`
    ),

    pool.execute<ChartRow[]>(
      `SELECT
        periode.periode,
        COALESCE(pemasukan.total, 0) AS pemasukan,
        COALESCE(pengeluaran.total, 0) AS pengeluaran
       FROM (
         SELECT DATE_FORMAT(
           DATE_SUB(
             DATE_FORMAT(CURDATE(), '%Y-%m-01'),
             INTERVAL angka.n MONTH
           ), '%Y-%m'
         ) AS periode
         FROM (
           SELECT 0 AS n UNION ALL SELECT 1
           UNION ALL SELECT 2 UNION ALL SELECT 3
           UNION ALL SELECT 4 UNION ALL SELECT 5
         ) angka
       ) periode
       LEFT JOIN (
         SELECT DATE_FORMAT(dibayar_pada, '%Y-%m') AS periode,
                SUM(total_bayar) AS total
         FROM transaksi_pembayaran
         WHERE status = 'berhasil'
           AND dibayar_pada >= DATE_SUB(
             DATE_FORMAT(CURDATE(), '%Y-%m-01'),
             INTERVAL 5 MONTH
           )
         GROUP BY DATE_FORMAT(dibayar_pada, '%Y-%m')
       ) pemasukan ON pemasukan.periode = periode.periode
       LEFT JOIN (
         SELECT DATE_FORMAT(tanggal, '%Y-%m') AS periode,
                SUM(nominal) AS total
         FROM pengeluaran
         WHERE tanggal >= DATE_SUB(
           DATE_FORMAT(CURDATE(), '%Y-%m-01'),
           INTERVAL 5 MONTH
         )
         GROUP BY DATE_FORMAT(tanggal, '%Y-%m')
       ) pengeluaran ON pengeluaran.periode = periode.periode
       ORDER BY periode.periode`
    ),

    pool.execute<StatusRow[]>(
      `SELECT status, COUNT(*) AS jumlah
       FROM tagihan
       WHERE status <> 'dibatalkan'
       GROUP BY status`
    ),

    pool.execute<TransactionRow[]>(
      `SELECT
        tp.kode_transaksi,
        s.nama_lengkap,
        s.nis,
        tp.metode,
        tp.total_bayar,
        tp.status,
        tp.dibuat_pada
       FROM transaksi_pembayaran tp
       JOIN santri s ON s.id = tp.santri_id
       ORDER BY tp.dibuat_pada DESC
       LIMIT 6`
    ),

    pool.execute<OverdueRow[]>(
      `SELECT
        s.nama_lengkap,
        s.nis,
        k.nama AS kelas,
        COUNT(t.id) AS jumlah_tagihan,
        SUM(t.sisa_tagihan) AS total_tunggakan
       FROM tagihan t
       JOIN santri s ON s.id = t.santri_id
       LEFT JOIN kelas k ON k.id = s.kelas_id
       WHERE t.status IN ('belum_bayar', 'sebagian')
         AND t.jatuh_tempo < CURDATE()
       GROUP BY s.id, s.nama_lengkap, s.nis, k.nama
       ORDER BY total_tunggakan DESC
       LIMIT 5`
    ),
  ]);

  const status = {
    lunas: 0,
    sebagian: 0,
    belumBayar: 0,
  };

  for (const row of statusRows) {
    if (row.status === "lunas") status.lunas = row.jumlah;
    if (row.status === "sebagian") status.sebagian = row.jumlah;
    if (row.status === "belum_bayar") {
      status.belumBayar = row.jumlah;
    }
  }

  return {
    totalSantri: santriRows[0]?.total ?? 0,
    pemasukan: pemasukanRows[0]?.total ?? 0,
    tagihanBelumLunas: tagihanRows[0]?.total ?? 0,
    santriMenunggak: tunggakanRows[0]?.total ?? 0,
    chart: chartRows,
    status,
    transaksi: transaksiRows,
    tunggakan: overdueRows,
  };
}

export default async function DashboardAdmin() {
  const data = await getDashboardData();

  const bulanSekarang = bulanIndonesia[new Date().getMonth()];

  return (
    <div className="app-content">
      <div className="container-fluid">

        {/* HEADER */}
        <div className="row mb-3">
          <div className="col-sm-6">
            <h3 className="mb-0 fw-bold">
              Dashboard Admin
            </h3>
            <small className="text-secondary">
              Ringkasan sistem manajemen dan pembayaran pesantren
            </small>
          </div>


        </div>

        {/* STATISTIK */}
        <div className="row">

          <div className="col-lg-3 col-6">
            <div className="small-box text-bg-primary">
              <div className="inner">
                <h3>{data.totalSantri.toLocaleString("id-ID")}</h3>
                <p>Total Santri Aktif</p>
              </div>
              <div className="small-box-icon">
                <i className="bi bi-people-fill" />
              </div>
              <a
                href="/admin/santri"
                className="small-box-footer link-light"
              >
                Selengkapnya <i className="bi bi-arrow-right-circle" />
              </a>
            </div>
          </div>

          <div className="col-lg-3 col-6">
            <div className="small-box text-bg-success">
              <div className="inner">
                <h3 className="fs-4">
                  {formatRupiah(data.pemasukan)}
                </h3>
                <p>Pemasukan {bulanSekarang}</p>
              </div>
              <div className="small-box-icon">
                <i className="bi bi-wallet2" />
              </div>
              <a
                href="/admin/laporan/pemasukan"
                className="small-box-footer link-light"
              >
                Selengkapnya <i className="bi bi-arrow-right-circle" />
              </a>
            </div>
          </div>

          <div className="col-lg-3 col-6">
            <div className="small-box text-bg-warning">
              <div className="inner">
                <h3>{data.tagihanBelumLunas.toLocaleString("id-ID")}</h3>
                <p>Tagihan Belum Lunas</p>
              </div>
              <div className="small-box-icon">
                <i className="bi bi-receipt" />
              </div>
              <a
                href="/admin/tagihan"
                className="small-box-footer link-dark"
              >
                Selengkapnya <i className="bi bi-arrow-right-circle" />
              </a>
            </div>
          </div>

          <div className="col-lg-3 col-6">
            <div className="small-box text-bg-danger">
              <div className="inner">
                <h3>{data.santriMenunggak.toLocaleString("id-ID")}</h3>
                <p>Santri Menunggak</p>
              </div>
              <div className="small-box-icon">
                <i className="bi bi-exclamation-triangle-fill" />
              </div>
              <a
                href="/admin/tunggakan"
                className="small-box-footer link-light"
              >
                Selengkapnya <i className="bi bi-arrow-right-circle" />
              </a>
            </div>
          </div>

        </div>

        {/* CHART */}
        <DashboardCharts
          labels={data.chart.map((item) => {
            const [tahun, bulan] = item.periode.split("-");
            return `${bulanIndonesia[Number(bulan) - 1]} ${tahun}`;
          })}
          pemasukan={data.chart.map((item) => Number(item.pemasukan))}
          pengeluaran={data.chart.map((item) => Number(item.pengeluaran))}
          status={data.status}
        />

        <div className="row">

          {/* TRANSAKSI */}
          <div className="col-lg-8">
            <div className="card">
              <div className="card-header">
                <h3 className="card-title fw-bold">
                  <i className="bi bi-clock-history me-2" />
                  Transaksi Pembayaran Terbaru
                </h3>

                <div className="card-tools">
                  <a
                    href="/admin/transaksi"
                    className="btn btn-sm btn-primary"
                  >
                    Lihat Semua
                  </a>
                </div>
              </div>

              <div className="card-body p-0">
                <div className="table-responsive">
                  <table className="table table-hover align-middle mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>Kode Transaksi</th>
                        <th>Santri</th>
                        <th>Metode</th>
                        <th>Nominal</th>
                        <th>Status</th>
                        <th>Tanggal</th>
                      </tr>
                    </thead>

                    <tbody>
                      {data.transaksi.length > 0 ? (
                        data.transaksi.map((item) => (
                          <tr key={item.kode_transaksi}>
                            <td>
                              <span className="fw-semibold">
                                {item.kode_transaksi}
                              </span>
                            </td>
                            <td>
                              <div className="fw-semibold">
                                {item.nama_lengkap}
                              </div>
                              <small className="text-secondary">
                                NIS: {item.nis}
                              </small>
                            </td>
                            <td>
                              <span className="badge text-bg-light border text-dark">
                                {item.metode.replace("_", " ").toUpperCase()}
                              </span>
                            </td>
                            <td className="fw-semibold">
                              {formatRupiah(Number(item.total_bayar))}
                            </td>
                            <td>
                              {item.status === "berhasil" ? (
                                <span className="badge text-bg-success">
                                  Berhasil
                                </span>
                              ) : item.status === "menunggu" ? (
                                <span className="badge text-bg-warning">
                                  Menunggu
                                </span>
                              ) : (
                                <span className="badge text-bg-danger">
                                  {item.status}
                                </span>
                              )}
                            </td>
                            <td>
                              <small>
                                {item.dibuat_pada
                                  ? formatTanggal(item.dibuat_pada)
                                  : "-"}
                              </small>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={6} className="text-center py-4">
                            Belum ada transaksi pembayaran.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>

          {/* TUNGGAKAN */}
          <div className="col-lg-4">
            <div className="card card-danger card-outline">
              <div className="card-header">
                <h3 className="card-title fw-bold">
                  <i className="bi bi-exclamation-circle me-2" />
                  Tunggakan Terbesar
                </h3>
              </div>

              <div className="card-body p-0">
                <ul className="list-group list-group-flush">
                  {data.tunggakan.length > 0 ? (
                    data.tunggakan.map((item) => (
                      <li
                        key={item.nis}
                        className="list-group-item"
                      >
                        <div className="d-flex justify-content-between align-items-start">
                          <div>
                            <div className="fw-semibold">
                              {item.nama_lengkap}
                            </div>
                            <small className="text-secondary">
                              {item.nis} • {item.kelas || "Belum ada kelas"}
                            </small>
                            <div>
                              <small className="text-secondary">
                                {item.jumlah_tagihan} tagihan tertunggak
                              </small>
                            </div>
                          </div>

                          <span className="text-danger fw-bold">
                            {formatRupiah(
                              Number(item.total_tunggakan)
                            )}
                          </span>
                        </div>
                      </li>
                    ))
                  ) : (
                    <li className="list-group-item text-center py-4">
                      Tidak ada tunggakan.
                    </li>
                  )}
                </ul>
              </div>

              <div className="card-footer">
                <a
                  href="/admin/tunggakan"
                  className="btn btn-outline-danger btn-sm w-100"
                >
                  Kelola Tunggakan
                </a>
              </div>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
