import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getLaporanTunggakan } from "@/app/actions/keuangan/laporan-tunggakan";
import LaporanTunggakanClient from "@/components/keuangan/LaporanTunggakanClient";

export const metadata = {
  title: "Laporan Tunggakan",
};

export default async function LaporanTunggakanPage({
  searchParams,
}: {
  searchParams: Promise<{
    pencarian?: string;
    kelasId?: string;
    jenisId?: string;
  }>;
}) {
  await requireRole(["admin"]);

  const params = await searchParams;
  const kelasIdNum = params.kelasId ? Number.parseInt(params.kelasId, 10) : undefined;
  const jenisIdNum = params.jenisId ? Number.parseInt(params.jenisId, 10) : undefined;

  const data = await getLaporanTunggakan({
    pencarian: params.pencarian,
    kelasId: kelasIdNum && Number.isSafeInteger(kelasIdNum) ? kelasIdNum : undefined,
    jenisId: jenisIdNum && Number.isSafeInteger(jenisIdNum) ? jenisIdNum : undefined,
  });

  return (
    <div className="container-fluid py-3">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
        <div>
          <h3 className="fw-bold mb-1">Laporan Tunggakan Santri</h3>
          <p className="text-secondary mb-0">
            Pantau tagihan yang telah melewati tanggal jatuh tempo (tanpa denda).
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
            href="/admin/keuangan/tagihan"
            className="btn btn-outline-secondary"
          >
            <i className="bi bi-receipt me-1" />
            Kelola Tagihan
          </Link>
        </div>
      </div>

      <LaporanTunggakanClient
        ringkasan={data.ringkasan}
        perSantri={data.perSantri}
        detailTagihan={data.detailTagihan}
        perKelas={data.perKelas}
        kelasList={data.kelasList}
        jenisList={data.jenisList}
        initialFilters={{
          pencarian: params.pencarian ?? "",
          kelasId: params.kelasId ?? "",
          jenisId: params.jenisId ?? "",
        }}
      />
    </div>
  );
}
