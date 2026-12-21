
import { requireRole } from "@/lib/auth";
import { getTagihanSantri } from "@/app/actions/keuangan/tagihan-santri";
import PembayaranSantri from "@/components/keuangan/PembayaranSantri";

export default async function PembayaranSantriPage() {
  await requireRole(["santri"]);

  const tagihan = await getTagihanSantri();

  return (
    <div className="container-fluid py-3">
      <div className="mb-4">
        <h3 className="fw-bold mb-1">Pembayaran Tagihan</h3>
        <p className="text-secondary mb-0">
          Pilih tagihan dan lanjutkan pembayaran secara online.
        </p>
      </div>

      <PembayaranSantri data={tagihan as never[]} />
    </div>
  );
}
