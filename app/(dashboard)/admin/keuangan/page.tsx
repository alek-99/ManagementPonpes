
import Link from "next/link";
import pool from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { rupiah } from "@/lib/keuangan/format";
import type { RowDataPacket } from "mysql2";

// export const dynamic = "force-dynamic";

interface Statistik extends RowDataPacket {
  total_tagihan: number;
  total_dibayar: number;
  total_sisa: number;
  jumlah_tagihan: number;
  jumlah_lunas: number;
  jumlah_belum: number;
}

interface Jenis extends RowDataPacket {
  jumlah: number;
}

export default async function KeuanganPage() {
  await requireRole(["admin"]);

  const [statsRows] = await pool.execute<Statistik[]>(
    `SELECT
       COUNT(*) AS jumlah_tagihan,
       COALESCE(SUM(
         CASE WHEN status != 'dibatalkan'
         THEN total_tagihan ELSE 0 END
       ), 0) AS total_tagihan,
       COALESCE(SUM(
         CASE WHEN status != 'dibatalkan'
         THEN total_dibayar ELSE 0 END
       ), 0) AS total_dibayar,
       COALESCE(SUM(
         CASE WHEN status != 'dibatalkan'
         THEN sisa_tagihan ELSE 0 END
       ), 0) AS total_sisa,
       SUM(status = 'lunas') AS jumlah_lunas,
       SUM(status = 'belum_bayar') AS jumlah_belum
     FROM tagihan`
  );

  const [jenisRows] = await pool.execute<Jenis[]>(
    `SELECT COUNT(*) AS jumlah FROM jenis_pembayaran WHERE aktif = 1`
  );

  const stats = statsRows[0];
  const jumlahJenis = Number(jenisRows[0]?.jumlah ?? 0);

  const menu = [
    {
      title: "Jenis Pembayaran",
      description: "Kelola kategori dan jenis pembayaran santri.",
      href: "/admin/keuangan/jenis-pembayaran",
      icon: "bi bi-wallet2",
      color: "bg-success",
    },
    {
      title: "Tarif Pembayaran",
      description: "Atur tarif berdasarkan kelas dan tahun ajaran.",
      href: "/admin/keuangan/tarif",
      icon: "bi bi-calculator",
      color: "bg-primary",
    },
    {
      title: "Keringanan Santri",
      description: "Kelola beasiswa dan potongan pembayaran.",
      href: "/admin/keuangan/keringanan",
      icon: "bi bi-percent",
      color: "bg-warning",
    },
    {
      title: "Tagihan Santri",
      description: "Kelola tagihan dan pencatatan pembayaran.",
      href: "/admin/keuangan/tagihan",
      icon: "bi bi-receipt",
      color: "bg-danger",
    },
  ];

  const cards = [
    {
      title: "Total Tagihan",
      value: rupiah(stats.total_tagihan),
      icon: "bi bi-file-text",
      color: "bg-primary",
    },
    {
      title: "Total Dibayar",
      value: rupiah(stats.total_dibayar),
      icon: "bi bi-check-circle",
      color: "bg-success",
    },
    {
      title: "Sisa Tagihan",
      value: rupiah(stats.total_sisa),
      icon: "bi bi-hourglass-split",
      color: "bg-danger",
    },
    {
      title: "Jenis Pembayaran Aktif",
      value: String(jumlahJenis),
      icon: "bi bi-wallet",
      color: "bg-info",
    },
  ];

  return (
    <div className="container-fluid py-3">

      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-2">
        <div>
          <h3 className="fw-bold mb-1">Keuangan</h3>
          <p className="text-secondary mb-0">
            Manajemen pembayaran dan tagihan pondok pesantren.
          </p>
        </div>

        <span className="badge bg-success fs-6 px-3 py-2">
          Sistem Keuangan
        </span>
      </div>

      <div className="row g-3 mb-4">
        {cards.map((card) => (
          <div className="col-12 col-sm-6 col-xl-3" key={card.title}>
            <div className="card border-0 shadow-sm h-100">
              <div className="card-body">
                <div className="d-flex justify-content-between align-items-center">
                  <div className="overflow-hidden">
                    <div className="text-secondary small mb-2">
                      {card.title}
                    </div>
                    <h5 className="fw-bold mb-0 text-break">
                      {card.value}
                    </h5>
                  </div>

                  <div className={`${card.color} text-white rounded p-3`}>
                    <i className={`${card.icon} fs-4`} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="row g-3 mb-4">
        <div className="col-md-4">
          <div className="card border-0 shadow-sm">
            <div className="card-body">
              <div className="text-secondary small">Jumlah Tagihan</div>
              <h4 className="fw-bold mb-0">
                {Number(stats.jumlah_tagihan).toLocaleString("id-ID")}
              </h4>
            </div>
          </div>
        </div>

        <div className="col-md-4">
          <div className="card border-0 shadow-sm">
            <div className="card-body">
              <div className="text-secondary small">Tagihan Lunas</div>
              <h4 className="fw-bold text-success mb-0">
                {Number(stats.jumlah_lunas ?? 0).toLocaleString("id-ID")}
              </h4>
            </div>
          </div>
        </div>

        <div className="col-md-4">
          <div className="card border-0 shadow-sm">
            <div className="card-body">
              <div className="text-secondary small">Belum Dibayar</div>
              <h4 className="fw-bold text-danger mb-0">
                {Number(stats.jumlah_belum ?? 0).toLocaleString("id-ID")}
              </h4>
            </div>
          </div>
        </div>
      </div>

      <div className="card border-0 shadow-sm">
        <div className="card-header bg-white py-3">
          <h5 className="fw-bold mb-0">Menu Manajemen Keuangan</h5>
        </div>

        <div className="card-body">
          <div className="row g-3">
            {menu.map((item) => (
              <div className="col-12 col-md-6" key={item.href}>
                <Link
                  href={item.href}
                  className="text-decoration-none text-dark"
                >
                  <div className="card border h-100 shadow-none">
                    <div className="card-body d-flex align-items-center gap-3">
                      <div className={`${item.color} text-white rounded p-3`}>
                        <i className={`${item.icon} fs-3`} />
                      </div>

                      <div className="flex-grow-1">
                        <h6 className="fw-bold mb-1">{item.title}</h6>
                        <p className="text-secondary small mb-0">
                          {item.description}
                        </p>
                      </div>

                      <i className="bi bi-chevron-right text-secondary" />
                    </div>
                  </div>
                </Link>
              </div>
            ))}
          </div>
        </div>
      </div>

    </div>
  );
}
