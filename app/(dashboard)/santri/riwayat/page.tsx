
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getRiwayatPembayaranSantri } from "@/app/actions/keuangan/tagihan-santri";

export default async function RiwayatSantriPage() {
  await requireRole(["santri"]);

  const riwayat = await getRiwayatPembayaranSantri();

  const rupiah = (value: number | string) =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(Number(value) || 0);

  return (
    <div className="container-fluid py-3">
      <div className="mb-4">
        <h3 className="fw-bold mb-1">Riwayat Pembayaran</h3>
        <p className="text-secondary mb-0">
          Semua aktivitas pembayaran akun santri.
        </p>
      </div>

      <div className="card border-0 shadow-sm">
        <div className="card-header bg-white py-3">
          <h5 className="fw-bold mb-0">Riwayat Transaksi</h5>
        </div>

        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th className="ps-3">Kode Transaksi</th>
                <th>Metode</th>
                <th>Nominal</th>
                <th>Tanggal</th>
                <th>Status</th>
                <th className="text-end pe-3">Kuitansi</th>
              </tr>
            </thead>

            <tbody>
              {riwayat.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-5 text-secondary">
                    Belum ada riwayat pembayaran.
                  </td>
                </tr>
              ) : (
                riwayat.map((item: any) => (
                  <tr key={item.id}>
                    <td className="ps-3 fw-semibold">
                      {item.kode_transaksi}
                    </td>
                    <td>
                      {item.metode.replaceAll("_", " ")}
                    </td>
                    <td className="fw-semibold">
                      {rupiah(item.total_bayar)}
                    </td>
                    <td>
                      {item.dibayar_pada
                        ? new Intl.DateTimeFormat("id-ID", {
                            dateStyle: "medium",
                            timeZone: "Asia/Jakarta",
                          }).format(new Date(item.dibayar_pada))
                        : "-"}
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          item.status === "berhasil"
                            ? "bg-success"
                            : item.status === "menunggu"
                              ? "bg-warning text-dark"
                              : "bg-secondary"
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="text-end pe-3">
                      {item.status === "berhasil" &&
                      item.nomor_kuitansi ? (
                        <Link
                          href={`/santri/kuitansi/${item.id}`}
                          className="btn btn-sm btn-outline-primary"
                        >
                          <i className="bi bi-printer me-1" />
                          Cetak
                        </Link>
                      ) : (
                        <span className="text-secondary small">-</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
