"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import {
  catatPembayaranTunai,
} from "@/app/actions/keuangan/pembayaran-tunai";

import {
  getTagihanUntukTransaksiManual,
} from "@/app/actions/keuangan/tagihan";

interface Santri {
  id: number;
  nis: string;
  nama_lengkap: string;
}
interface Tagihan {
  id: number;
  nomor_tagihan: string;
  nama_pembayaran: string;
  periode: string;
  periode_bulan: number | null;
  periode_tahun: number | null;
  jatuh_tempo: string | Date | null;
  total_tagihan: number;
  total_dibayar: number;
  sisa_tagihan: number;
  status: string;
}

interface Alokasi {
  tagihan_id: number;
  jumlah_dibayar: number;
}

interface Props {
  santri: Santri[];
}

const formatRupiah = (value: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);

const formatTanggal = (value: string | Date | null | undefined) => {
  if (!value) return "-";

  try {
    // Jika berupa Date
    if (value instanceof Date) {
      if (Number.isNaN(value.getTime())) return "-";

      return new Intl.DateTimeFormat("id-ID", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      }).format(value);
    }

    const tanggal = String(value).trim();

    // Validasi nilai kosong dan tanggal default MySQL
    if (
      !tanggal ||
      tanggal === "0000-00-00" ||
      tanggal.startsWith("0000-00-00") ||
      tanggal === "Invalid Date"
    ) {
      return "-";
    }

    // Ambil bagian tanggal YYYY-MM-DD
    const match = tanggal.match(/^(\d{4})-(\d{2})-(\d{2})/);

    if (match) {
      const tahun = Number(match[1]);
      const bulan = Number(match[2]);
      const hari = Number(match[3]);

      // Validasi komponen tanggal
      if (
        tahun < 1000 ||
        bulan < 1 ||
        bulan > 12 ||
        hari < 1 ||
        hari > 31
      ) {
        return "-";
      }

      // Validasi tanggal sebenarnya
      const date = new Date(tahun, bulan - 1, hari);

      if (
        date.getFullYear() !== tahun ||
        date.getMonth() !== bulan - 1 ||
        date.getDate() !== hari
      ) {
        return "-";
      }

      return new Intl.DateTimeFormat("id-ID", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      }).format(date);
    }

    // Fallback untuk format tanggal lainnya
    const date = new Date(tanggal);

    if (Number.isNaN(date.getTime())) return "-";

    return new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    }).format(date);

  } catch {
    return "-";
  }
};
export default function TransaksiManualClient({
  santri,
}: Props) {
  const router = useRouter();

  const [isPending, startTransition] = useTransition();

  const [pencarian, setPencarian] = useState("");
  const [santriId, setSantriId] = useState<number | null>(null);

  const [tagihan, setTagihan] = useState<Tagihan[]>([]);
  const [alokasi, setAlokasi] = useState<
    Record<number, number>
  >({});

  const [catatan, setCatatan] = useState("");

  const [loadingTagihan, setLoadingTagihan] = useState(false);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [showSantri, setShowSantri] = useState(false);

  const santriTerpilih = santri.find(
    (item) => item.id === santriId
  );

  const filteredSantri = useMemo(() => {
    const keyword = pencarian.trim().toLowerCase();

    if (!keyword) return santri.slice(0, 20);

    return santri
      .filter(
        (item) =>
          item.nama_lengkap.toLowerCase().includes(keyword) ||
          item.nis.toLowerCase().includes(keyword)
      )
      .slice(0, 20);
  }, [santri, pencarian]);

  const totalBayar = useMemo(() => {
    return Object.values(alokasi).reduce(
      (total, value) => total + value,
      0
    );
  }, [alokasi]);

  const jumlahTagihanDipilih = Object.values(alokasi).filter(
    (value) => value > 0
  ).length;

  async function pilihSantri(item: Santri) {
    setSantriId(item.id);
    setPencarian(`${item.nama_lengkap} - ${item.nis}`);
    setShowSantri(false);

    setTagihan([]);
    setAlokasi({});
    setError("");
    setSuccess("");

    setLoadingTagihan(true);

    try {
      const result = await getTagihanUntukTransaksiManual(
        item.id
      );

      setTagihan(result as Tagihan[]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal mengambil tagihan santri."
      );
    } finally {
      setLoadingTagihan(false);
    }
  }

  function ubahAlokasi(
    item: Tagihan,
    value: string
  ) {
    const nominal = value === "" ? 0 : Number(value);

    setAlokasi((previous) => {
      const next = { ...previous };

      if (!Number.isSafeInteger(nominal) || nominal <= 0) {
        delete next[item.id];
      } else {
        next[item.id] = Math.min(
          nominal,
          item.sisa_tagihan
        );
      }

      return next;
    });
  }

  function pilihSemuaTagihan() {
    const next: Record<number, number> = {};

    tagihan.forEach((item) => {
      next[item.id] = item.sisa_tagihan;
    });

    setAlokasi(next);
  }

  function kosongkanPilihan() {
    setAlokasi({});
  }

  function bayarSisaTagihan(item: Tagihan) {
    setAlokasi((previous) => ({
      ...previous,
      [item.id]: item.sisa_tagihan,
    }));
  }

  function resetForm() {
    setSantriId(null);
    setPencarian("");
    setTagihan([]);
    setAlokasi({});
    setCatatan("");
    setError("");
    setSuccess("");
  }

  async function simpanTransaksi() {
    setError("");
    setSuccess("");

    if (!santriId) {
      setError("Silakan pilih santri terlebih dahulu.");
      return;
    }

    const dataAlokasi: Alokasi[] = Object.entries(alokasi)
      .filter(([, nominal]) => nominal > 0)
      .map(([id, nominal]) => ({
        tagihan_id: Number(id),
        jumlah_dibayar: nominal,
      }));

    if (!dataAlokasi.length) {
      setError("Pilih minimal satu tagihan untuk dibayar.");
      return;
    }

    for (const item of dataAlokasi) {
      const tagihanDipilih = tagihan.find(
        (t) => t.id === item.tagihan_id
      );

      if (
        !tagihanDipilih ||
        !Number.isSafeInteger(item.jumlah_dibayar) ||
        item.jumlah_dibayar <= 0 ||
        item.jumlah_dibayar > tagihanDipilih.sisa_tagihan
      ) {
        setError("Terdapat nominal alokasi yang tidak valid.");
        return;
      }
    }

    if (!window.confirm(
      `Catat pembayaran tunai sebesar ${formatRupiah(totalBayar)}?`
    )) {
      return;
    }

    setSaving(true);

    try {
      const result = await catatPembayaranTunai({
        santriId,
        alokasi: dataAlokasi,
        catatan: catatan.trim() || undefined,
      });

      if (!result.success) {
        setError(result.message);
        return;
      }

      setSuccess(result.message);

      const kode = result.data?.kode ?? "-";

      window.alert(
        `Pembayaran berhasil dicatat.\n\nKode transaksi: ${kode}\nTotal: ${formatRupiah(totalBayar)}`
      );

      router.push("/admin/transaksi");
      router.refresh();

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat menyimpan transaksi."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="row">

        {/* INFORMASI SANTRI */}
        <div className="col-lg-4">

          <div className="card card-primary card-outline shadow-sm">

            <div className="card-header">
              <h3 className="card-title">
                <i className="bi bi-person me-2" />
                Data Santri
              </h3>
            </div>

            <div className="card-body">

              <label className="form-label fw-semibold">
                Cari Santri
                <span className="text-danger"> *</span>
              </label>

              <div className="position-relative">

                <div className="input-group">
                  <span className="input-group-text">
                    <i className="bi bi-search" />
                  </span>

                  <input
                    type="text"
                    className="form-control"
                    placeholder="Nama atau NIS santri..."
                    value={pencarian}
                    onChange={(e) => {
                      setPencarian(e.target.value);
                      setSantriId(null);
                      setTagihan([]);
                      setAlokasi({});
                      setShowSantri(true);
                    }}
                    onFocus={() => setShowSantri(true)}
                    autoComplete="off"
                  />

                  {santriId && (
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      onClick={resetForm}
                      title="Hapus pilihan santri"
                    >
                      <i className="bi bi-x-lg" />
                    </button>
                  )}
                </div>

                {showSantri && !santriId && (
                  <div
                    className="list-group position-absolute w-100 shadow"
                    style={{
                      zIndex: 1050,
                      maxHeight: 250,
                      overflowY: "auto",
                    }}
                  >
                    {filteredSantri.length ? (
                      filteredSantri.map((item) => (
                        <button
                          type="button"
                          key={item.id}
                          className="list-group-item list-group-item-action text-start"
                          onClick={() => pilihSantri(item)}
                        >
                          <div className="fw-semibold">
                            {item.nama_lengkap}
                          </div>

                          <small className="text-muted">
                            NIS: {item.nis}
                          </small>
                        </button>
                      ))
                    ) : (
                      <div className="list-group-item text-muted">
                        Santri tidak ditemukan.
                      </div>
                    )}
                  </div>
                )}
              </div>

              {santriTerpilih && (
                <div className="border rounded p-3 mt-3 bg-light">

                  <div className="d-flex align-items-center mb-2">
                    <div
                      className="bg-primary text-white rounded-circle d-flex align-items-center justify-content-center me-2"
                      style={{
                        width: 42,
                        height: 42,
                      }}
                    >
                      <i className="bi bi-person-fill fs-5" />
                    </div>

                    <div>
                      <div className="fw-bold">
                        {santriTerpilih.nama_lengkap}
                      </div>

                      <small className="text-muted">
                        NIS: {santriTerpilih.nis}
                      </small>
                    </div>
                  </div>

                  <hr />

                  <div className="d-flex justify-content-between">
                    <span className="text-muted">
                      Tagihan tersedia
                    </span>

                    <strong>{tagihan.length}</strong>
                  </div>

                </div>
              )}

              {!santri.length && (
                <div className="alert alert-warning mt-3 mb-0">
                  Belum terdapat santri aktif.
                </div>
              )}

            </div>
          </div>

          {/* RINGKASAN */}
          <div className="card shadow-sm">

            <div className="card-header">
              <h3 className="card-title">
                Ringkasan Pembayaran
              </h3>
            </div>

            <div className="card-body">

              <div className="d-flex justify-content-between mb-3">
                <span className="text-muted">
                  Tagihan dipilih
                </span>

                <strong>{jumlahTagihanDipilih}</strong>
              </div>

              <div className="d-flex justify-content-between mb-3">
                <span className="text-muted">
                  Metode pembayaran
                </span>

                <span className="badge bg-success">
                  Tunai
                </span>
              </div>

              <hr />

              <div className="text-muted mb-1">
                Total pembayaran
              </div>

              <h3 className="text-success fw-bold mb-0">
                {formatRupiah(totalBayar)}
              </h3>

              <small className="text-muted">
                Nominal berdasarkan alokasi tagihan.
              </small>

            </div>
          </div>

        </div>

        {/* DAFTAR TAGIHAN */}
        <div className="col-lg-8">

          <div className="card shadow-sm">

            <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">

              <h3 className="card-title">
                <i className="bi bi-receipt me-2" />
                Pilih Tagihan
              </h3>

              {tagihan.length > 0 && (
                <div className="d-flex gap-2">

                  <button
                    type="button"
                    className="btn btn-sm btn-outline-primary"
                    onClick={pilihSemuaTagihan}
                  >
                    Pilih Semua
                  </button>

                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary"
                    onClick={kosongkanPilihan}
                  >
                    Reset
                  </button>

                </div>
              )}

            </div>

            <div className="card-body">

              {!santriId ? (
                <div className="text-center py-5">

                  <i className="bi bi-person-lines-fill display-4 text-muted" />

                  <h5 className="mt-3">
                    Pilih Santri Terlebih Dahulu
                  </h5>

                  <p className="text-muted mb-0">
                    Daftar tagihan akan ditampilkan setelah
                    Anda memilih santri.
                  </p>

                </div>
              ) : loadingTagihan ? (
                <div className="text-center py-5">
                  <div
                    className="spinner-border text-primary"
                    role="status"
                  />

                  <p className="text-muted mt-2 mb-0">
                    Mengambil data tagihan...
                  </p>
                </div>
              ) : tagihan.length === 0 ? (
                <div className="alert alert-success mb-0">
                  <i className="bi bi-check-circle me-2" />
                  Santri ini tidak memiliki tagihan yang
                  perlu dibayar.
                </div>
              ) : (
                <>
                  <div className="table-responsive">

                    <table className="table table-bordered table-hover align-middle">

                      <thead className="table-light">
                        <tr>
                          <th style={{ width: 45 }}>No.</th>
                          <th>Tagihan</th>
                          <th>Jatuh Tempo</th>
                          <th className="text-end">
                            Total
                          </th>
                          <th className="text-end">
                            Sisa
                          </th>
                          <th style={{ minWidth: 160 }}>
                            Nominal Bayar
                          </th>
                        </tr>
                      </thead>

                      <tbody>
                        {tagihan.map((item, index) => {
                          const nominal =
                            alokasi[item.id] ?? 0;

                          return (
                            <tr key={item.id}>

                              <td>{index + 1}</td>

                              <td>
                                <div className="fw-semibold">
                                  {item.nama_pembayaran}
                                </div>

                                <small className="text-muted">
                                  {item.nomor_tagihan}
                                </small>

                                <div className="mt-1">
                                  <span
                                    className={`badge ${
                                      item.status === "sebagian"
                                        ? "bg-warning text-dark"
                                        : "bg-danger"
                                    }`}
                                  >
                                    {item.status === "sebagian"
                                      ? "Dibayar Sebagian"
                                      : "Belum Bayar"}
                                  </span>
                                </div>
                              </td>

                              <td>
                                {formatTanggal(item.jatuh_tempo)}
                              </td>

                              <td className="text-end text-nowrap">
                                {formatRupiah(item.total_tagihan)}
                              </td>

                              <td className="text-end text-nowrap fw-semibold text-danger">
                                {formatRupiah(item.sisa_tagihan)}
                              </td>

                              <td>
                                <input
                                  type="number"
                                  className="form-control form-control-sm"
                                  min="0"
                                  max={item.sisa_tagihan}
                                  step="1"
                                  placeholder="0"
                                  value={nominal || ""}
                                  onChange={(e) =>
                                    ubahAlokasi(
                                      item,
                                      e.target.value
                                    )
                                  }
                                />

                                <button
                                  type="button"
                                  className="btn btn-link btn-sm p-0 mt-1 text-decoration-none"
                                  onClick={() =>
                                    bayarSisaTagihan(item)
                                  }
                                >
                                  Bayar seluruh sisa
                                </button>
                              </td>

                            </tr>
                          );
                        })}
                      </tbody>

                    </table>

                  </div>

                  <div className="alert alert-info mb-0">
                    <i className="bi bi-info-circle me-2" />
                    Anda dapat membayar sebagian atau seluruh
                    sisa tagihan. Nominal pembayaran tidak
                    boleh melebihi sisa tagihan.
                  </div>
                </>
              )}

            </div>
          </div>

          {/* CATATAN DAN SIMPAN */}
          <div className="card shadow-sm">

            <div className="card-header">
              <h3 className="card-title">
                Detail Transaksi
              </h3>
            </div>

            <div className="card-body">

              <div className="mb-3">
                <label className="form-label fw-semibold">
                  Metode Pembayaran
                </label>

                <input
                  type="text"
                  className="form-control"
                  value="Pembayaran Tunai"
                  readOnly
                />

                <small className="text-muted">
                  Transaksi akan langsung dicatat sebagai
                  pembayaran tunai.
                </small>
              </div>

              <div className="mb-3">
                <label className="form-label fw-semibold">
                  Catatan Transaksi
                </label>

                <textarea
                  className="form-control"
                  rows={3}
                  maxLength={1000}
                  placeholder="Masukkan catatan tambahan jika diperlukan..."
                  value={catatan}
                  onChange={(e) =>
                    setCatatan(e.target.value)
                  }
                />

                <small className="text-muted">
                  {catatan.length}/1000 karakter
                </small>
              </div>

              {error && (
                <div className="alert alert-danger">
                  <i className="bi bi-exclamation-circle me-2" />
                  {error}
                </div>
              )}

              {success && (
                <div className="alert alert-success">
                  <i className="bi bi-check-circle me-2" />
                  {success}
                </div>
              )}

              <hr />

              <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">

                <div>
                  <small className="text-muted d-block">
                    Total pembayaran
                  </small>

                  <h4 className="text-success fw-bold mb-0">
                    {formatRupiah(totalBayar)}
                  </h4>
                </div>

                <div className="d-flex gap-2">

                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={resetForm}
                    disabled={saving}
                  >
                    Reset Form
                  </button>

                  <button
                    type="button"
                    className="btn btn-success"
                    onClick={simpanTransaksi}
                    disabled={
                      saving ||
                      isPending ||
                      !santriId ||
                      !jumlahTagihanDipilih ||
                      totalBayar <= 0 ||
                      loadingTagihan
                    }
                  >
                    {saving || isPending ? (
                      <>
                        <span className="spinner-border spinner-border-sm me-2" />
                        Menyimpan...
                      </>
                    ) : (
                      <>
                        <i className="bi bi-save me-2" />
                        Simpan Transaksi
                      </>
                    )}
                  </button>

                </div>

              </div>

            </div>
          </div>

        </div>
      </div>
    </>
  );
}