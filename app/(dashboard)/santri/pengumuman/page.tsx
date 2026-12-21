import { requireRole } from "@/lib/auth";
import { getPengumumanSantri } from "@/app/actions/komunikasi/pengumuman";

export const metadata = {
  title: "Pengumuman Pondok",
};

function formatDateTime(value: string) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(d);
}

export default async function PengumumanSantriPage() {
  await requireRole(["santri"]);

  const items = await getPengumumanSantri();

  return (
    <div className="container-fluid py-3">
      <div className="mb-4">
        <h3 className="fw-bold mb-1">Pengumuman Pondok</h3>
        <p className="text-secondary mb-0">
          Informasi dan pengumuman resmi dari pengurus pondok pesantren.
        </p>
      </div>

      {items.length === 0 ? (
        <div className="card border-0 shadow-sm">
          <div className="card-body text-center py-5 text-secondary">
            <i className="bi bi-megaphone fs-1 d-block mb-2" />
            Belum ada pengumuman terbaru untuk Anda.
          </div>
        </div>
      ) : (
        <div className="row g-3">
          {items.map((item) => (
            <div className="col-12" key={item.id}>
              <div className="card border-0 shadow-sm">
                <div className="card-body">
                  <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-2">
                    <h5 className="fw-bold mb-0">{item.judul}</h5>
                    <span className="badge bg-primary bg-opacity-10 text-primary">
                      {item.nama_target}
                    </span>
                  </div>

                  <p className="mb-3" style={{ whiteSpace: "pre-wrap" }}>
                    {item.isi}
                  </p>

                  <div className="small text-secondary d-flex flex-wrap gap-3">
                    <span>
                      <i className="bi bi-calendar3 me-1" />
                      {formatDateTime(item.dipublikasi_pada)}
                    </span>
                    {item.nama_pembuat && (
                      <span>
                        <i className="bi bi-person me-1" />
                        {item.nama_pembuat}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
