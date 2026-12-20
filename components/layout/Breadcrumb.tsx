
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const labels: Record<string, string> = {
  admin: "Admin",
  pimpinan: "Pimpinan",
  santri: "Data Santri",

  "wali-santri": "Wali Santri",
  kelas: "Data Kelas",
  kamar: "Data Kamar",
  "tahun-ajaran": "Tahun Ajaran",

  "jenis-pembayaran": "Jenis Pembayaran",
  "tarif-pembayaran": "Tarif Pembayaran",
  keringanan: "Keringanan Santri",
  tagihan: "Tagihan Santri",
  transaksi: "Transaksi Pembayaran",
  kuitansi: "Kuitansi",
  pengeluaran: "Kas Pengeluaran",

  pengumuman: "Pengumuman",
  notifikasi: "Notifikasi",
  "template-notifikasi": "Template Notifikasi",
  pengguna: "Manajemen Pengguna",
  pengaturan: "Pengaturan",
  "log-aktivitas": "Log Aktivitas",

  pembayaran: "Pembayaran",
  profil: "Profil Santri",
  "kelas-kamar": "Kelas dan Kamar",
  "riwayat-pembayaran": "Riwayat Pembayaran",
  laporan: "Laporan",
  pemasukan: "Laporan Pemasukan",
  bulanan: "Rekap Bulanan",
  persetujuan: "Persetujuan",
  tunggakan: "Tunggakan Santri",
};

export default function Breadcrumb() {
  const pathname = usePathname();

  const segments = pathname.split("/").filter(Boolean);

  return (
    <nav aria-label="breadcrumb">
      <ol className="breadcrumb mb-0">

        <li className="breadcrumb-item">
          <Link href="/">Beranda</Link>
        </li>

        {segments.map((segment, index) => {
          const href =
            "/" + segments.slice(0, index + 1).join("/");

          const isLast = index === segments.length - 1;

          const title =
            labels[segment] ||
            segment.replace(/-/g, " ");

          return (
            <li
              key={href}
              className={`breadcrumb-item ${
                isLast ? "active" : ""
              }`}
              aria-current={isLast ? "page" : undefined}
            >
              {isLast ? (
                <span className="text-capitalize">
                  {title}
                </span>
              ) : (
                <Link
                  href={href}
                  className="text-capitalize"
                >
                  {title}
                </Link>
              )}
            </li>
          );
        })}

      </ol>
    </nav>
  );
}
