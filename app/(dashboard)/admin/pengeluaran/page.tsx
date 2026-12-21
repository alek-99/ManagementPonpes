import Link from "next/link";
import { requireRole } from "@/lib/auth";
import {
  getKategoriPengeluaran,
  getPengeluaran,
} from "@/app/actions/keuangan/pengeluaran";
import PengeluaranClient from "@/components/admin/PengeluaranClient";

export const metadata = {
  title: "Kas Pengeluaran",
};

export default async function PengeluaranAdminPage({
  searchParams,
}: {
  searchParams: Promise<{
    pencarian?: string;
    kategoriId?: string;
    dari?: string;
    sampai?: string;
    halaman?: string;
  }>;
}) {
  await requireRole(["admin"]);

  const params = await searchParams;
  const halaman = Math.max(1, Number.parseInt(params.halaman ?? "1", 10) || 1);
  const pencarian = params.pencarian ?? "";
  const kategoriIdNum = params.kategoriId
    ? Number.parseInt(params.kategoriId, 10)
    : undefined;
  const dari = params.dari ?? "";
  const sampai = params.sampai ?? "";

  const [pengeluaranRes, kategori] = await Promise.all([
    getPengeluaran({
      pencarian,
      kategoriId:
        kategoriIdNum && Number.isSafeInteger(kategoriIdNum)
          ? kategoriIdNum
          : undefined,
      dari,
      sampai,
      halaman,
      batas: 15,
    }),
    getKategoriPengeluaran(),
  ]);

  return (
    <div className="container-fluid py-3">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
        <div>
          <h3 className="fw-bold mb-1">Kas Pengeluaran</h3>
          <p className="text-secondary mb-0">
            Kelola catatan kas keluar dan kategori pengeluaran pondok.
          </p>
        </div>

        <Link href="/admin/keuangan" className="btn btn-outline-secondary">
          <i className="bi bi-arrow-left me-1" />
          Kembali ke Keuangan
        </Link>
      </div>

      <PengeluaranClient
        data={pengeluaranRes.data}
        kategori={kategori}
        total={pengeluaranRes.total}
        halaman={pengeluaranRes.halaman}
        totalHalaman={pengeluaranRes.totalHalaman}
        ringkasan={pengeluaranRes.ringkasan}
        initialFilters={{
          pencarian,
          kategoriId: params.kategoriId ?? "",
          dari,
          sampai,
        }}
      />
    </div>
  );
}
