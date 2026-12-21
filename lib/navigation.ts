import type { UserRole } from "@/lib/auth";

export interface MenuItem {
  label: string;
  href: string;
  icon: string;
}

export interface MenuGroup {
  title: string;
  items: MenuItem[];
}

export interface RoleNavigation {
  dashboard: string;
  dashboardTitle: string;
  groups: MenuGroup[];
}

export const navigation: Record<UserRole, RoleNavigation> = {

  // ==========================================
  // ADMIN
  // ==========================================

  admin: {
    dashboard: "/admin",
    dashboardTitle: "Dashboard Admin",

    groups: [
      {
        title: "MASTER DATA",
        items: [
          {
            label: "Data Santri",
            href: "/admin/santri",
            icon: "bi-people",
          },
          {
            label: "Wali Santri",
            href: "/admin/wali-santri",
            icon: "bi-person-lines-fill",
          },
          {
            label: "Data Kelas",
            href: "/admin/kelas",
            icon: "bi-door-open",
          },
          {
            label: "Data Kamar",
            href: "/admin/kamar",
            icon: "bi-house-door",
          },
          {
            label: "Tahun Ajaran",
            href: "/admin/tahun-ajaran",
            icon: "bi-calendar3",
          },
        ],
      },

      {
        title: "KEUANGAN",
        items: [
            {
                label :"Keuangan",
                href : "/admin/keuangan",
                icon : "bi-cash-coin"
            },
          {
            label: "Jenis Pembayaran",
            href: "/admin/keuangan/jenis-pembayaran",
            icon: "bi-list-check",
          },
          {
            label: "Tarif Pembayaran",
            href: "/admin/keuangan/tarif",
            icon: "bi-tags",
          },
          {
            label: "Keringanan Santri",
            href: "/admin/keuangan/keringanan",
            icon: "bi-percent",
          },
          {
            label: "Tagihan Santri",
            href: "/admin/keuangan/tagihan",
            icon: "bi-receipt",
          },
          {
            label: "Transaksi Pembayaran",
            href: "/admin/transaksi",
            icon: "bi-wallet2",
          },
          {
            label: "Kuitansi",
            href: "/admin/kuitansi",
            icon: "bi-file-earmark-text",
          },
          {
            label: "Kas Pengeluaran",
            href: "/admin/pengeluaran",
            icon: "bi-cash-stack",
          },
        ],
      },

      {
        title: "KOMUNIKASI",
        items: [
          {
            label: "Pengumuman",
            href: "/admin/pengumuman",
            icon: "bi-megaphone",
          },
          {
            label: "Notifikasi WhatsApp",
            href: "/admin/notifikasi",
            icon: "bi-whatsapp",
          },
          {
            label: "Template Pesan",
            href: "/admin/template-notifikasi",
            icon: "bi-chat-square-text",
          },
        ],
      },

      {
        title: "LAPORAN",
        items: [
          {
            label: "Laporan Pembayaran",
            href: "/admin/laporan/pembayaran",
            icon: "bi-bar-chart",
          },
          {
            label: "Laporan Tunggakan",
            href: "/admin/laporan/tunggakan",
            icon: "bi-exclamation-circle",
          },
          {
            label: "Laporan Pengeluaran",
            href: "/admin/laporan/pengeluaran",
            icon: "bi-graph-down",
          },
        ],
      },

      {
        title: "PENGATURAN",
        items: [
          {
            label: "Manajemen Pengguna",
            href: "/admin/pengguna",
            icon: "bi-person-gear",
          },
          {
            label: "Pengaturan Pondok",
            href: "/admin/pengaturan",
            icon: "bi-gear",
          },
          {
            label: "Log Aktivitas",
            href: "/admin/log-aktivitas",
            icon: "bi-clock-history",
          },
        ],
      },
    ],
  },

  // ==========================================
  // PIMPINAN
  // ==========================================

  pimpinan: {
    dashboard: "/pimpinan",
    dashboardTitle: "Dashboard Pimpinan",

    groups: [
      {
        title: "MONITORING",
        items: [
          {
            label: "Data Santri",
            href: "/pimpinan/santri",
            icon: "bi-people",
          },
          {
            label: "Rekap Tagihan",
            href: "/pimpinan/tagihan",
            icon: "bi-receipt",
          },
          {
            label: "Status Pembayaran",
            href: "/pimpinan/pembayaran",
            icon: "bi-wallet2",
          },
          {
            label: "Tunggakan Santri",
            href: "/pimpinan/tunggakan",
            icon: "bi-exclamation-circle",
          },
        ],
      },

      {
        title: "LAPORAN KEUANGAN",
        items: [
          {
            label: "Laporan Pemasukan",
            href: "/pimpinan/laporan/pemasukan",
            icon: "bi-graph-up-arrow",
          },
          {
            label: "Laporan Pengeluaran",
            href: "/pimpinan/laporan/pengeluaran",
            icon: "bi-graph-down",
          },
          {
            label: "Rekap Bulanan",
            href: "/pimpinan/laporan/bulanan",
            icon: "bi-calendar-month",
          },
          {
            label: "Riwayat Transaksi",
            href: "/pimpinan/transaksi",
            icon: "bi-clock-history",
          },
        ],
      },

      {
        title: "PERSETUJUAN",
        items: [
          {
            label: "Keringanan Santri",
            href: "/pimpinan/persetujuan/keringanan",
            icon: "bi-check2-square",
          },
        ],
      },

      {
        title: "INFORMASI",
        items: [
          {
            label: "Pengumuman",
            href: "/pimpinan/pengumuman",
            icon: "bi-megaphone",
          },
          {
            label: "Log Aktivitas",
            href: "/pimpinan/log-aktivitas",
            icon: "bi-journal-text",
          },
        ],
      },
    ],
  },

  // ==========================================
  // SANTRI
  // ==========================================

  santri: {
    dashboard: "/santri",
    dashboardTitle: "Dashboard Santri",

    groups: [
      {
        title: "AKUN SAYA",
        items: [
          {
            label: "Profil Santri",
            href: "/santri/profil",
            icon: "bi-person-circle",
          },
          {
            label: "Kelas & Kamar",
            href: "/santri/kelas-kamar",
            icon: "bi-house",
          },
        ],
      },

      {
        title: "KEUANGAN",
        items: [
          {
            label: "Tagihan Saya",
            href: "/santri/tagihan",
            icon: "bi-receipt",
          },
          {
            label: "Pembayaran Online",
            href: "/santri/pembayaran",
            icon: "bi-qr-code",
          },
          {
            label: "Riwayat Pembayaran",
            href: "/santri/riwayat-pembayaran",
            icon: "bi-clock-history",
          },
          {
            label: "Kuitansi Pembayaran",
            href: "/santri/kuitansi",
            icon: "bi-file-earmark-pdf",
          },
        ],
      },

      {
        title: "INFORMASI",
        items: [
          {
            label: "Pengumuman",
            href: "/santri/pengumuman",
            icon: "bi-megaphone",
          },
          {
            label: "Notifikasi",
            href: "/santri/notifikasi",
            icon: "bi-bell",
          },
        ],
      },
    ],
  },
};