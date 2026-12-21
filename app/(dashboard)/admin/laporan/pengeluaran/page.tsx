import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getLaporanPengeluaran } from "@/app/actions/keuangan/laporan-pengeluaran";
import LaporanPengeluaranClient from "@/components/keuangan/LaporanPengeluaranClient";

export const metadata = {
  title: "Laporan Pengeluaran",
};

export default async function LaporanPengeluaranPage({
  searchParams,
}: {
  searchParams: Promise<{
    dari?: string;
    sampai?: string;
    kategoriId?: string;
  }>;
}) {
  await requireRole(["admin"]);

  const params = await searchParams;
  const kategoriIdNum = params.kategoriId
    ? Number.parseInt(params.kategoriId, 10)
    : undefined;

  const data = await getLaporanPengeluaran({
    dari: params.dari,
    sampai: params.sampai,
    kategoriId:
      kategoriIdNum && Number.isSafeInteger(kategoriIdNum)
        ? kategoriIdNum
        : undefined,
  });

  return (
    <div className="container-fluid py-3">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
        <div>
          <h3 className="fw-bold mb-1">Laporan Pengeluaran</h3>
          <p className="text-secondary mb-0">
            Rekapitulasi kas keluar pondok beserta pembanding pemasukan periode berjalan.
          </p>
        </div>

        <div className="d-flex gap-2">
          <Link
            href="/admin/laporan/pembayaran"
            className="btn btn-outline-primary"
          >
            <i className="bi bi-bar-chart me-1" />
            Laporan Pembayaran
          </Link>
          <Link
            href="/admin/pengeluaran"
            className="btn btn-outline-secondary"
          >
            <i className="bi bi-cash-stack me-1" />
            Kelola Kas Keluar
          </Link>
        </div>
      </div>

      <LaporanPengeluaranClient
        ringkasan={data.ringkasan}
        perKategori={data.perKategori}
        perBulan={data.perBulan}
        daftar={data.daftar}
        kategoriList={data.kategoriList}
        initialFilters={{
          dari: params.dari ?? "",
          sampai: params.sampai ?? "",
          kategoriId: params.kategoriId ?? "",
        }}
      />
    </div>
  );
}
