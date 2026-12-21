
import React from "react";

interface Props {
  totalPenerimaan: number | string;
  totalBiayaAdmin: number | string;
  jumlahTransaksi: number | string;
  jumlahSantri: number | string;
}

function formatRupiah(value: number | string) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}

export default function KeuanganStatistik({
  totalPenerimaan,
  totalBiayaAdmin,
  jumlahTransaksi,
  jumlahSantri,
}: Props) {
  const items = [
    {
      label: "Total Penerimaan",
      value: formatRupiah(totalPenerimaan),
      icon: "bi-wallet2",
      color: "success",
      description: "Pembayaran berhasil",
    },
    {
      label: "Biaya Administrasi",
      value: formatRupiah(totalBiayaAdmin),
      icon: "bi-receipt",
      color: "warning",
      description: "Biaya gateway",
    },
    {
      label: "Total Transaksi",
      value: Number(jumlahTransaksi).toLocaleString("id-ID"),
      icon: "bi-arrow-left-right",
      color: "primary",
      description: "Transaksi berhasil",
    },
    {
      label: "Santri Membayar",
      value: Number(jumlahSantri).toLocaleString("id-ID"),
      icon: "bi-people",
      color: "info",
      description: "Santri unik",
    },
  ];

  return (
    <div className="row g-3 mb-4">
      {items.map((item) => (
        <div className="col-12 col-sm-6 col-xl-3" key={item.label}>
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-start">
                <div>
                  <p className="text-secondary small mb-2">
                    {item.label}
                  </p>
                  <h4 className="fw-bold mb-2 text-body">
                    {item.value}
                  </h4>
                  <span className="text-secondary small">
                    {item.description}
                  </span>
                </div>

                <div
                  className={`bg-${item.color} bg-opacity-10 text-${item.color} rounded-3 p-3`}
                >
                  <i className={`bi ${item.icon} fs-4`} />
                </div>
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
