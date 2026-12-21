
"use client";

import { useMemo, useState, useTransition } from "react";
import {
  mulaiPembayaranKaseraPay,
} from "@/app/actions/keuangan/pembayaran-kaserapay";

interface Tagihan {
  id: number;
  nomor_tagihan: string;
  nama_pembayaran: string;
  periode_bulan: number | null;
  periode_tahun: number;
  total_tagihan: number | string;
  total_dibayar: number | string;
  sisa_tagihan: number | string;
  status: string;
}

export default function PembayaranSantri({
  data,
}: {
  data: Tagihan[];
}) {
  const [selected, setSelected] = useState<number[]>([]);
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  const rupiah = (value: number) =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(value);

  const payable = data.filter(
    (item) =>
      ["belum_bayar", "sebagian"].includes(item.status) &&
      Number(item.sisa_tagihan) > 0
  );

  const total = useMemo(
    () =>
      payable
        .filter((item) => selected.includes(item.id))
        .reduce(
          (sum, item) => sum + Number(item.sisa_tagihan),
          0
        ),
    [payable, selected]
  );

  function toggle(id: number) {
    setSelected((old) =>
      old.includes(id)
        ? old.filter((item) => item !== id)
        : [...old, id]
    );
  }

  function bayar() {
    if (!selected.length || isPending) return;

    setError("");

    const alokasi = payable
      .filter((item) => selected.includes(item.id))
      .map((item) => ({
        tagihan_id: item.id,
        jumlah_dibayar: Number(item.sisa_tagihan),
      }));

    startTransition(async () => {
      try {
        const result = await mulaiPembayaranKaseraPay(alokasi);

        if (
          result &&
          typeof result === "object" &&
          "url_pembayaran" in result &&
          typeof result.url_pembayaran === "string"
        ) {
          window.location.assign(result.url_pembayaran);
          return;
        }

        throw new Error("URL pembayaran tidak ditemukan.");
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Tidak dapat membuat pembayaran."
        );
      }
    });
  }

  return (
    <div className="row g-4">
      <div className="col-lg-8">
        <div className="card border-0 shadow-sm">
          <div className="card-header bg-white py-3">
            <h5 className="fw-bold mb-1">Pilih Tagihan</h5>
            <small className="text-secondary">
              Pilih tagihan yang ingin dibayar.
            </small>
          </div>

          <div className="card-body">
            {payable.length === 0 ? (
              <div className="text-center py-5">
                <i className="bi bi-check-circle text-success fs-1" />
                <h5 className="fw-bold mt-3">Semua tagihan lunas</h5>
                <p className="text-secondary mb-0">
                  Tidak ada tagihan yang perlu dibayar.
                </p>
              </div>
            ) : (
              payable.map((item) => {
                const checked = selected.includes(item.id);

                return (
                  <label
                    key={item.id}
                    className={`border rounded-3 p-3 mb-3 d-flex gap-3 align-items-start ${
                      checked ? "border-primary bg-primary bg-opacity-10" : ""
                    }`}
                    style={{ cursor: "pointer" }}
                  >
                    <input
                      type="checkbox"
                      className="form-check-input mt-1"
                      checked={checked}
                      onChange={() => toggle(item.id)}
                    />

                    <div className="flex-grow-1">
                      <div className="d-flex justify-content-between flex-wrap gap-2">
                        <div>
                          <div className="fw-bold">
                            {item.nama_pembayaran}
                          </div>
                          <small className="text-secondary">
                            {item.nomor_tagihan}
                          </small>
                        </div>

                        <span className="badge bg-warning text-dark">
                          {item.status === "sebagian"
                            ? "Sebagian"
                            : "Belum bayar"}
                        </span>
                      </div>

                      <div className="d-flex justify-content-between mt-3">
                        <small className="text-secondary">
                          Sisa tagihan
                        </small>
                        <span className="fw-bold text-danger">
                          {rupiah(Number(item.sisa_tagihan))}
                        </span>
                      </div>
                    </div>
                  </label>
                );
              })
            )}
          </div>
        </div>
      </div>

      <div className="col-lg-4">
        <div className="card border-0 shadow-sm">
          <div className="card-header bg-white py-3">
            <h5 className="fw-bold mb-0">Ringkasan Pembayaran</h5>
          </div>

          <div className="card-body">
            <div className="d-flex justify-content-between mb-3">
              <span className="text-secondary">Tagihan dipilih</span>
              <strong>{selected.length}</strong>
            </div>

            <hr />

            <div className="text-secondary small mb-2">
              Total pembayaran
            </div>

            <h3 className="fw-bold text-primary mb-4">
              {rupiah(total)}
            </h3>

            {error && (
              <div className="alert alert-danger small">
                {error}
              </div>
            )}

            <button
              className="btn btn-primary btn-lg w-100"
              disabled={!selected.length || isPending || total <= 0}
              onClick={bayar}
            >
              {isPending ? (
                <>
                  <span className="spinner-border spinner-border-sm me-2" />
                  Menghubungkan...
                </>
              ) : (
                <>
                  <i className="bi bi-qr-code me-2" />
                  Bayar dengan KaseraPay
                </>
              )}
            </button>

            <p className="text-secondary small text-center mt-3 mb-0">
              Pembayaran akan diproses melalui halaman resmi KaseraPay.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
