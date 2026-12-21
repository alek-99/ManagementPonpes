"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Swal from "sweetalert2";
import {
  simpanPengaturan,
  type PengaturanMap,
} from "@/app/actions/pengaturan";

export default function PengaturanClient({
  initialData,
}: {
  initialData: PengaturanMap;
}) {
  const router = useRouter();
  const [form, setForm] = useState<PengaturanMap>(initialData);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    startTransition(async () => {
      const res = await simpanPengaturan(formData);
      if (!res.success) {
        Swal.fire("Gagal", res.message, "error");
        return;
      }
      await Swal.fire("Berhasil", res.message, "success");
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="row g-4">
        <div className="col-lg-8">
          {/* Identitas Lembaga */}
          <div className="card border-0 shadow-sm mb-4">
            <div className="card-header bg-white py-3">
              <h5 className="fw-bold mb-0">
                <i className="bi bi-building me-2 text-primary" />
                Identitas Lembaga
              </h5>
            </div>
            <div className="card-body">
              <div className="mb-0">
                <label className="form-label fw-semibold">
                  Nama Pondok Pesantren *
                </label>
                <input
                  type="text"
                  name="nama_pondok"
                  className="form-control"
                  maxLength={150}
                  required
                  value={form.nama_pondok}
                  onChange={(e) =>
                    setForm({ ...form, nama_pondok: e.target.value })
                  }
                />
                <small className="text-secondary">
                  Ditampilkan pada header aplikasi dan dokumen kuitansi resmi PDF.
                </small>
              </div>
            </div>
          </div>

          {/* Jadwal Tagihan & Pengingat */}
          <div className="card border-0 shadow-sm mb-4">
            <div className="card-header bg-white py-3">
              <h5 className="fw-bold mb-0">
                <i className="bi bi-calendar-check me-2 text-success" />
                Jadwal Tagihan & Pengingat Otomatis
              </h5>
            </div>
            <div className="card-body">
              <div className="row g-3">
                <div className="col-md-4">
                  <label className="form-label fw-semibold">
                    Tanggal Terbit Tagihan
                  </label>
                  <input
                    type="number"
                    name="tanggal_terbit_tagihan"
                    className="form-control"
                    min={1}
                    max={28}
                    required
                    value={form.tanggal_terbit_tagihan}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        tanggal_terbit_tagihan: e.target.value,
                      })
                    }
                  />
                  <small className="text-secondary">
                    Tanggal tiap bulan (1–28) tagihan bulanan diterbitkan.
                  </small>
                </div>

                <div className="col-md-4">
                  <label className="form-label fw-semibold">
                    Tanggal Jatuh Tempo
                  </label>
                  <input
                    type="number"
                    name="tanggal_jatuh_tempo"
                    className="form-control"
                    min={1}
                    max={28}
                    required
                    value={form.tanggal_jatuh_tempo}
                    onChange={(e) =>
                      setForm({ ...form, tanggal_jatuh_tempo: e.target.value })
                    }
                  />
                  <small className="text-secondary">
                    Batas akhir pembayaran tiap bulan (1–28).
                  </small>
                </div>

                <div className="col-md-4">
                  <label className="form-label fw-semibold">
                    Pengingat Jatuh Tempo (H-n)
                  </label>
                  <input
                    type="number"
                    name="pengingat_h_minus"
                    className="form-control"
                    min={0}
                    max={14}
                    required
                    value={form.pengingat_h_minus}
                    onChange={(e) =>
                      setForm({ ...form, pengingat_h_minus: e.target.value })
                    }
                  />
                  <small className="text-secondary">
                    Kirim pengingat WA berapa hari sebelum jatuh tempo.
                  </small>
                </div>
              </div>
            </div>
          </div>

          {/* Kebijakan Pembayaran */}
          <div className="card border-0 shadow-sm mb-4">
            <div className="card-header bg-white py-3">
              <h5 className="fw-bold mb-0">
                <i className="bi bi-wallet2 me-2 text-warning" />
                Kebijakan Pembayaran & KaseraPay
              </h5>
            </div>
            <div className="card-body">
              <div className="row g-3">
                <div className="col-md-4">
                  <label className="form-label fw-semibold">
                    Masa Berlaku VA / Link (Jam)
                  </label>
                  <input
                    type="number"
                    name="masa_berlaku_pembayaran_jam"
                    className="form-control"
                    min={1}
                    max={168}
                    required
                    value={form.masa_berlaku_pembayaran_jam}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        masa_berlaku_pembayaran_jam: e.target.value,
                      })
                    }
                  />
                  <small className="text-secondary">
                    Durasi kedaluwarsa transaksi KaseraPay (1–168 jam).
                  </small>
                </div>

                <div className="col-md-4">
                  <label className="form-label fw-semibold">
                    Izinkan Bayar Sebagian
                  </label>
                  <select
                    name="izinkan_bayar_sebagian"
                    className="form-select"
                    value={form.izinkan_bayar_sebagian}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        izinkan_bayar_sebagian: e.target.value,
                      })
                    }
                  >
                    <option value="1">Ya, Diizinkan</option>
                    <option value="0">Tidak, Harus Lunas</option>
                  </select>
                  <small className="text-secondary">
                    Apakah santri boleh mencicil / membayar sebagian tagihan.
                  </small>
                </div>

                <div className="col-md-4">
                  <label className="form-label fw-semibold">
                    Biaya Admin KaseraPay
                  </label>
                  <select
                    name="biaya_admin_ditanggung"
                    className="form-select"
                    value={form.biaya_admin_ditanggung}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        biaya_admin_ditanggung: e.target.value,
                      })
                    }
                  >
                    <option value="ponpes">Ditanggung Ponpes</option>
                    <option value="santri">Ditanggung Santri</option>
                  </select>
                  <small className="text-secondary">
                    Sesuai kebijakan pondok (default: ditanggung ponpes).
                  </small>
                </div>
              </div>
            </div>
          </div>

          <div className="d-flex justify-content-end">
            <button
              type="submit"
              className="btn btn-primary px-4"
              disabled={isPending}
            >
              <i className="bi bi-save me-2" />
              {isPending ? "Menyimpan..." : "Simpan Pengaturan"}
            </button>
          </div>
        </div>

        <div className="col-lg-4">
          <div className="card border-0 shadow-sm bg-light">
            <div className="card-body">
              <h6 className="fw-bold mb-2">
                <i className="bi bi-shield-lock me-1 text-primary" />
                Catatan Keamanan
              </h6>
              <p className="small text-secondary mb-2">
                Kredensial sensitif seperti API Key KaseraPay, Webhook Secret,
                dan Token Fonnte WhatsApp tidak disimpan di database pengaturan,
                melainkan dikelola melalui environment variables (<code>.env</code>).
              </p>
              <p className="small text-secondary mb-0">
                Setiap perubahan pengaturan pada halaman ini tercatat otomatis
                di <strong>Log Aktivitas</strong> sistem.
              </p>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}
