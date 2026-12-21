import { requireRole } from "@/lib/auth";
import { getNotifikasiSantri } from "@/app/actions/komunikasi/notifikasi";

export const metadata = {
  title: "Notifikasi Saya",
};

const jenisLabel: Record<string, string> = {
  tagihan_baru: "Tagihan Baru",
  pengingat_jatuh_tempo: "Pengingat Jatuh Tempo",
  tunggakan: "Tunggakan",
  pembayaran_berhasil: "Pembayaran Berhasil",
  pengumuman: "Pengumuman",
  lainnya: "Informasi",
};

const statusBadge: Record<string, string> = {
  antrian: "bg-warning text-dark",
  terkirim: "bg-success",
  gagal: "bg-danger",
};

function formatDateTime(value: string | null) {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(d);
}

export default async function NotifikasiSantriPage() {
  await requireRole(["santri"]);

  const items = await getNotifikasiSantri();

  return (
    <div className="container-fluid py-3">
      <div className="mb-4">
        <h3 className="fw-bold mb-1">Notifikasi</h3>
        <p className="text-secondary mb-0">
          Riwayat pemberitahuan tagihan, pembayaran, dan pengumuman yang dikirim ke wali santri.
        </p>
      </div>

      {items.length === 0 ? (
        <div className="card border-0 shadow-sm">
          <div className="card-body text-center py-5 text-secondary">
            <i className="bi bi-bell fs-1 d-block mb-2" />
            Belum ada notifikasi untuk akun Anda.
          </div>
        </div>
      ) : (
        <div className="list-group shadow-sm">
          {items.map((item) => (
            <div className="list-group-item p-3 border-0 border-bottom" key={item.id}>
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
                <span className="badge bg-light text-dark border">
                  {jenisLabel[item.jenis] ?? item.jenis}
                </span>
                <div className="d-flex align-items-center gap-2">
                  <span
                    className={`badge ${statusBadge[item.status] ?? "bg-secondary"}`}
                  >
                    {item.status}
                  </span>
                  <small className="text-secondary">
                    {formatDateTime(item.dikirim_pada ?? item.dibuat_pada)}
                  </small>
                </div>
              </div>
              <p className="mb-0 small" style={{ whiteSpace: "pre-wrap" }}>
                {item.pesan}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
