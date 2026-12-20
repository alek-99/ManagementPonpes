-- =====================================================================
-- SCHEMA DATABASE: SISTEM MANAJEMEN & PEMBAYARAN BULANAN PONDOK PESANTREN
-- Stack  : Next.js, MySQL 8.0+, Bootstrap/AdminLTE 4, KaseraPay, Fonnte
-- Aktor  : Santri, Admin, Pimpinan
-- Catatan: Semua nama tabel & kolom memakai Bahasa Indonesia (snake_case)
-- =====================================================================

CREATE DATABASE IF NOT EXISTS ponpes_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
USE ponpes_db;

SET FOREIGN_KEY_CHECKS = 0;

-- ---------------------------------------------------------------------
-- 1. AKUN & HAK AKSES
-- ---------------------------------------------------------------------
CREATE TABLE pengguna (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  nama_pengguna   VARCHAR(50)  NOT NULL COMMENT 'Untuk santri = NIS',
  email           VARCHAR(100) NULL,
  kata_sandi      VARCHAR(255) NOT NULL COMMENT 'Hash bcrypt/argon2',
  nama_lengkap    VARCHAR(120) NOT NULL,
  peran           ENUM('admin','pimpinan','santri') NOT NULL,
  aktif           TINYINT(1)   NOT NULL DEFAULT 1,
  terakhir_login  DATETIME     NULL,
  dibuat_pada     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  diperbarui_pada TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_pengguna_nama (nama_pengguna),
  UNIQUE KEY uq_pengguna_email (email),
  KEY idx_pengguna_peran (peran)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 2. DATA MASTER AKADEMIK & ASRAMA
-- ---------------------------------------------------------------------
CREATE TABLE tahun_ajaran (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  nama            VARCHAR(20) NOT NULL COMMENT 'Contoh: 2026/2027',
  tanggal_mulai   DATE NOT NULL,
  tanggal_selesai DATE NOT NULL,
  aktif           TINYINT(1) NOT NULL DEFAULT 0,
  dibuat_pada     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_tahun_ajaran_nama (nama)
) ENGINE=InnoDB;

CREATE TABLE kelas (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  nama         VARCHAR(60) NOT NULL COMMENT 'Contoh: Wustho 1, Ula 2',
  jenjang      VARCHAR(40) NULL,
  wali_kelas   VARCHAR(120) NULL,
  aktif        TINYINT(1) NOT NULL DEFAULT 1,
  dibuat_pada  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_kelas_nama (nama)
) ENGINE=InnoDB;

CREATE TABLE kamar (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  nama_kamar   VARCHAR(60) NOT NULL,
  gedung       VARCHAR(60) NULL,
  kapasitas    SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  musyrif      VARCHAR(120) NULL COMMENT 'Pengurus/pembina kamar',
  aktif        TINYINT(1) NOT NULL DEFAULT 1,
  dibuat_pada  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_kamar_nama (gedung, nama_kamar)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 3. SANTRI & WALI
-- ---------------------------------------------------------------------
CREATE TABLE santri (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  pengguna_id     BIGINT UNSIGNED NULL,
  nis             VARCHAR(30)  NOT NULL,
  nama_lengkap    VARCHAR(120) NOT NULL,
  jenis_kelamin   ENUM('L','P') NOT NULL,
  tempat_lahir    VARCHAR(80)  NULL,
  tanggal_lahir   DATE NULL,
  alamat          TEXT NULL,
  no_hp           VARCHAR(20) NULL,
  foto            VARCHAR(255) NULL,
  kelas_id        BIGINT UNSIGNED NULL,
  kamar_id        BIGINT UNSIGNED NULL,
  tahun_masuk     YEAR NULL,
  status          ENUM('aktif','cuti','lulus','keluar') NOT NULL DEFAULT 'aktif',
  dibuat_pada     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  diperbarui_pada TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_santri_nis (nis),
  UNIQUE KEY uq_santri_pengguna (pengguna_id),
  KEY idx_santri_status (status),
  KEY idx_santri_kelas (kelas_id),
  KEY idx_santri_kamar (kamar_id),
  CONSTRAINT fk_santri_pengguna FOREIGN KEY (pengguna_id) REFERENCES pengguna(id) ON DELETE SET NULL,
  CONSTRAINT fk_santri_kelas FOREIGN KEY (kelas_id) REFERENCES kelas(id) ON DELETE SET NULL,
  CONSTRAINT fk_santri_kamar FOREIGN KEY (kamar_id) REFERENCES kamar(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE wali_santri (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  santri_id     BIGINT UNSIGNED NOT NULL,
  nama          VARCHAR(120) NOT NULL,
  hubungan      ENUM('ayah','ibu','wali') NOT NULL DEFAULT 'ayah',
  no_whatsapp   VARCHAR(20) NOT NULL COMMENT 'Format 628xxxx, tujuan notifikasi Fonnte. Satu santri boleh punya banyak wali/nomor',
  pekerjaan     VARCHAR(80) NULL,
  alamat        TEXT NULL,
  terima_notifikasi TINYINT(1) NOT NULL DEFAULT 1 COMMENT '1 = nomor ini menerima notifikasi WA (boleh lebih dari satu per santri)',
  dibuat_pada   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_wali_santri (santri_id),
  CONSTRAINT fk_wali_santri FOREIGN KEY (santri_id) REFERENCES santri(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 4. KEUANGAN: JENIS, TARIF, KERINGANAN, TAGIHAN
-- ---------------------------------------------------------------------
CREATE TABLE jenis_pembayaran (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  kode            VARCHAR(20) NOT NULL,
  nama            VARCHAR(80) NOT NULL COMMENT 'Syahriyah, Makan, Asrama, Daftar Ulang, dll',
  deskripsi       VARCHAR(255) NULL,
  periode         ENUM('bulanan','tahunan','sekali') NOT NULL DEFAULT 'bulanan',
  nominal_default DECIMAL(12,2) NOT NULL DEFAULT 0,
  wajib           TINYINT(1) NOT NULL DEFAULT 1,
  aktif           TINYINT(1) NOT NULL DEFAULT 1,
  dibuat_pada     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_jenis_pembayaran_kode (kode)
) ENGINE=InnoDB;

CREATE TABLE tarif_pembayaran (
  id                  BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  jenis_pembayaran_id BIGINT UNSIGNED NOT NULL,
  tahun_ajaran_id     BIGINT UNSIGNED NOT NULL,
  kelas_id            BIGINT UNSIGNED NULL COMMENT 'NULL = berlaku untuk semua kelas',
  nominal             DECIMAL(12,2) NOT NULL,
  dibuat_pada         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_tarif (jenis_pembayaran_id, tahun_ajaran_id, kelas_id),
  CONSTRAINT fk_tarif_jenis FOREIGN KEY (jenis_pembayaran_id) REFERENCES jenis_pembayaran(id),
  CONSTRAINT fk_tarif_tahun FOREIGN KEY (tahun_ajaran_id) REFERENCES tahun_ajaran(id),
  CONSTRAINT fk_tarif_kelas FOREIGN KEY (kelas_id) REFERENCES kelas(id)
) ENGINE=InnoDB;

CREATE TABLE keringanan_santri (
  id                  BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  santri_id           BIGINT UNSIGNED NOT NULL,
  jenis_pembayaran_id BIGINT UNSIGNED NULL COMMENT 'NULL = semua jenis pembayaran',
  nama_keringanan     VARCHAR(100) NOT NULL COMMENT 'Beasiswa yatim, anak pengurus, dll',
  tipe                ENUM('persen','nominal') NOT NULL,
  nilai               DECIMAL(12,2) NOT NULL,
  berlaku_dari        DATE NOT NULL,
  berlaku_sampai      DATE NULL,
  alasan              VARCHAR(255) NULL,
  disetujui_oleh      BIGINT UNSIGNED NULL COMMENT 'pengguna (pimpinan/admin)',
  aktif               TINYINT(1) NOT NULL DEFAULT 1,
  dibuat_pada         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_keringanan_santri (santri_id),
  CONSTRAINT fk_keringanan_santri FOREIGN KEY (santri_id) REFERENCES santri(id) ON DELETE CASCADE,
  CONSTRAINT fk_keringanan_jenis FOREIGN KEY (jenis_pembayaran_id) REFERENCES jenis_pembayaran(id),
  CONSTRAINT fk_keringanan_penyetuju FOREIGN KEY (disetujui_oleh) REFERENCES pengguna(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE tagihan (
  id                  BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  nomor_tagihan       VARCHAR(40) NOT NULL COMMENT 'Contoh: INV-202701-00012',
  santri_id           BIGINT UNSIGNED NOT NULL,
  jenis_pembayaran_id BIGINT UNSIGNED NOT NULL,
  tahun_ajaran_id     BIGINT UNSIGNED NOT NULL,
  periode_bulan       TINYINT UNSIGNED NULL COMMENT '1-12, NULL jika bukan bulanan',
  periode_tahun       SMALLINT UNSIGNED NOT NULL,
  jatuh_tempo         DATE NOT NULL,
  nominal             DECIMAL(12,2) NOT NULL,
  diskon              DECIMAL(12,2) NOT NULL DEFAULT 0,
  total_tagihan       DECIMAL(12,2) GENERATED ALWAYS AS (nominal - diskon) STORED COMMENT 'Tanpa denda; keterlambatan dicatat sebagai tunggakan',
  total_dibayar       DECIMAL(12,2) NOT NULL DEFAULT 0,
  sisa_tagihan        DECIMAL(12,2) GENERATED ALWAYS AS (nominal - diskon - total_dibayar) STORED,
  status              ENUM('belum_bayar','sebagian','lunas','dibatalkan') NOT NULL DEFAULT 'belum_bayar',
  catatan             VARCHAR(255) NULL,
  dibuat_oleh         BIGINT UNSIGNED NULL,
  dibuat_pada         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  diperbarui_pada     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_tagihan_nomor (nomor_tagihan),
  UNIQUE KEY uq_tagihan_periode (santri_id, jenis_pembayaran_id, periode_tahun, periode_bulan),
  KEY idx_tagihan_status_tempo (status, jatuh_tempo),
  KEY idx_tagihan_periode (periode_tahun, periode_bulan),
  CONSTRAINT fk_tagihan_santri FOREIGN KEY (santri_id) REFERENCES santri(id),
  CONSTRAINT fk_tagihan_jenis FOREIGN KEY (jenis_pembayaran_id) REFERENCES jenis_pembayaran(id),
  CONSTRAINT fk_tagihan_tahun FOREIGN KEY (tahun_ajaran_id) REFERENCES tahun_ajaran(id),
  CONSTRAINT fk_tagihan_pembuat FOREIGN KEY (dibuat_oleh) REFERENCES pengguna(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 5. TRANSAKSI PEMBAYARAN (KASERAPAY / TUNAI / TRANSFER MANUAL)
-- ---------------------------------------------------------------------
CREATE TABLE transaksi_pembayaran (
  id                  BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  kode_transaksi      VARCHAR(40) NOT NULL COMMENT 'Dikirim ke KaseraPay sebagai order/merchant ref',
  santri_id           BIGINT UNSIGNED NOT NULL,
  metode              ENUM('kaserapay','tunai','transfer_manual') NOT NULL,
  total_bayar         DECIMAL(12,2) NOT NULL COMMENT 'Jumlah yang dibayar santri = jumlah yang melunasi tagihan',
  biaya_admin         DECIMAL(12,2) NOT NULL DEFAULT 0 COMMENT 'Biaya admin KaseraPay, DITANGGUNG PONPES (tidak menambah total_bayar santri)',
  status              ENUM('menunggu','berhasil','gagal','kedaluwarsa','dibatalkan') NOT NULL DEFAULT 'menunggu',
  -- Data KaseraPay (sesuaikan dengan dokumentasi API resmi)
  kaserapay_referensi VARCHAR(100) NULL,
  kaserapay_channel   VARCHAR(50)  NULL COMMENT 'QRIS, VA BCA, dll',
  nomor_va            VARCHAR(50)  NULL,
  url_pembayaran      VARCHAR(500) NULL,
  kedaluwarsa_pada    DATETIME NULL,
  dibayar_pada        DATETIME NULL,
  -- Pencatatan manual
  bukti_transfer      VARCHAR(255) NULL,
  dicatat_oleh        BIGINT UNSIGNED NULL COMMENT 'admin yang input (tunai/manual)',
  catatan             VARCHAR(255) NULL,
  dibuat_pada         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  diperbarui_pada     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_transaksi_kode (kode_transaksi),
  UNIQUE KEY uq_transaksi_kasera_ref (kaserapay_referensi),
  KEY idx_transaksi_status (status, dibuat_pada),
  KEY idx_transaksi_santri (santri_id),
  CONSTRAINT fk_transaksi_santri FOREIGN KEY (santri_id) REFERENCES santri(id),
  CONSTRAINT fk_transaksi_pencatat FOREIGN KEY (dicatat_oleh) REFERENCES pengguna(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE detail_transaksi (
  id               BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  transaksi_id     BIGINT UNSIGNED NOT NULL,
  tagihan_id       BIGINT UNSIGNED NOT NULL,
  jumlah_dibayar   DECIMAL(12,2) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_detail (transaksi_id, tagihan_id),
  KEY idx_detail_tagihan (tagihan_id),
  CONSTRAINT fk_detail_transaksi FOREIGN KEY (transaksi_id) REFERENCES transaksi_pembayaran(id) ON DELETE CASCADE,
  CONSTRAINT fk_detail_tagihan FOREIGN KEY (tagihan_id) REFERENCES tagihan(id)
) ENGINE=InnoDB;

CREATE TABLE kuitansi (
  id             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  transaksi_id   BIGINT UNSIGNED NOT NULL,
  nomor_kuitansi VARCHAR(40) NOT NULL,
  berkas_pdf     VARCHAR(255) NULL,
  diterbitkan_pada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_kuitansi_nomor (nomor_kuitansi),
  UNIQUE KEY uq_kuitansi_transaksi (transaksi_id),
  CONSTRAINT fk_kuitansi_transaksi FOREIGN KEY (transaksi_id) REFERENCES transaksi_pembayaran(id)
) ENGINE=InnoDB;

CREATE TABLE log_webhook_kaserapay (
  id               BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  transaksi_id     BIGINT UNSIGNED NULL,
  referensi        VARCHAR(100) NULL,
  muatan           JSON NOT NULL COMMENT 'Payload mentah dari KaseraPay',
  tanda_tangan     VARCHAR(255) NULL COMMENT 'Signature header untuk verifikasi',
  valid            TINYINT(1) NOT NULL DEFAULT 0,
  status_proses    ENUM('diterima','diproses','gagal','diabaikan') NOT NULL DEFAULT 'diterima',
  pesan_error      VARCHAR(500) NULL,
  diterima_pada    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_webhook_referensi (referensi),
  KEY idx_webhook_transaksi (transaksi_id),
  CONSTRAINT fk_webhook_transaksi FOREIGN KEY (transaksi_id) REFERENCES transaksi_pembayaran(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 6. KAS KELUAR (UNTUK LAPORAN PIMPINAN)
-- ---------------------------------------------------------------------
CREATE TABLE kategori_pengeluaran (
  id     BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  nama   VARCHAR(80) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_kategori_pengeluaran (nama)
) ENGINE=InnoDB;

CREATE TABLE pengeluaran (
  id                    BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  kategori_pengeluaran_id BIGINT UNSIGNED NOT NULL,
  tanggal               DATE NOT NULL,
  uraian                VARCHAR(255) NOT NULL,
  nominal               DECIMAL(12,2) NOT NULL,
  bukti                 VARCHAR(255) NULL,
  dicatat_oleh          BIGINT UNSIGNED NULL,
  dibuat_pada           TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_pengeluaran_tanggal (tanggal),
  CONSTRAINT fk_pengeluaran_kategori FOREIGN KEY (kategori_pengeluaran_id) REFERENCES kategori_pengeluaran(id),
  CONSTRAINT fk_pengeluaran_pencatat FOREIGN KEY (dicatat_oleh) REFERENCES pengguna(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 7. PENGUMUMAN & NOTIFIKASI WHATSAPP (FONNTE)
-- ---------------------------------------------------------------------
CREATE TABLE pengumuman (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  judul         VARCHAR(150) NOT NULL,
  isi           TEXT NOT NULL,
  target        ENUM('semua','kelas','kamar') NOT NULL DEFAULT 'semua',
  target_id     BIGINT UNSIGNED NULL COMMENT 'kelas_id / kamar_id sesuai target',
  kirim_wa      TINYINT(1) NOT NULL DEFAULT 0,
  dibuat_oleh   BIGINT UNSIGNED NULL,
  dipublikasi_pada DATETIME NULL,
  dibuat_pada   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_pengumuman_pembuat FOREIGN KEY (dibuat_oleh) REFERENCES pengguna(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE template_notifikasi (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  kode        VARCHAR(40) NOT NULL,
  judul       VARCHAR(100) NOT NULL,
  isi_pesan   TEXT NOT NULL COMMENT 'Placeholder: {nama_santri}, {nominal}, {jatuh_tempo}, dst',
  aktif       TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (id),
  UNIQUE KEY uq_template_kode (kode)
) ENGINE=InnoDB;

CREATE TABLE notifikasi_wa (
  id               BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  santri_id        BIGINT UNSIGNED NULL,
  wali_santri_id   BIGINT UNSIGNED NULL,
  tagihan_id       BIGINT UNSIGNED NULL,
  transaksi_id     BIGINT UNSIGNED NULL,
  pengumuman_id    BIGINT UNSIGNED NULL,
  template_id      BIGINT UNSIGNED NULL,
  jenis            ENUM('tagihan_baru','pengingat_jatuh_tempo','tunggakan','pembayaran_berhasil','pengumuman','lainnya') NOT NULL,
  nomor_tujuan     VARCHAR(20) NOT NULL,
  pesan            TEXT NOT NULL,
  status           ENUM('antrian','terkirim','gagal','dibatalkan') NOT NULL DEFAULT 'antrian',
  fonnte_id        VARCHAR(100) NULL COMMENT 'ID pesan dari respons Fonnte',
  respons_api      JSON NULL,
  jumlah_percobaan TINYINT UNSIGNED NOT NULL DEFAULT 0,
  dijadwalkan_pada DATETIME NULL,
  dikirim_pada     DATETIME NULL,
  dibuat_pada      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_notif_status (status, dijadwalkan_pada),
  KEY idx_notif_santri (santri_id),
  KEY idx_notif_tagihan (tagihan_id),
  CONSTRAINT fk_notif_santri FOREIGN KEY (santri_id) REFERENCES santri(id) ON DELETE SET NULL,
  CONSTRAINT fk_notif_wali FOREIGN KEY (wali_santri_id) REFERENCES wali_santri(id) ON DELETE SET NULL,
  CONSTRAINT fk_notif_tagihan FOREIGN KEY (tagihan_id) REFERENCES tagihan(id) ON DELETE SET NULL,
  CONSTRAINT fk_notif_transaksi FOREIGN KEY (transaksi_id) REFERENCES transaksi_pembayaran(id) ON DELETE SET NULL,
  CONSTRAINT fk_notif_pengumuman FOREIGN KEY (pengumuman_id) REFERENCES pengumuman(id) ON DELETE SET NULL,
  CONSTRAINT fk_notif_template FOREIGN KEY (template_id) REFERENCES template_notifikasi(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 8. PENGATURAN & AUDIT
-- ---------------------------------------------------------------------
CREATE TABLE pengaturan (
  kunci            VARCHAR(80) NOT NULL,
  nilai            TEXT NULL,
  keterangan       VARCHAR(255) NULL,
  diperbarui_pada  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (kunci)
) ENGINE=InnoDB COMMENT='Token/secret API disimpan di .env, bukan di tabel ini';

CREATE TABLE log_aktivitas (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  pengguna_id   BIGINT UNSIGNED NULL,
  aksi          VARCHAR(60) NOT NULL COMMENT 'tambah, ubah, hapus, login, bayar, dll',
  tabel         VARCHAR(60) NULL,
  data_id       BIGINT UNSIGNED NULL,
  data_lama     JSON NULL,
  data_baru     JSON NULL,
  alamat_ip     VARCHAR(45) NULL,
  dibuat_pada   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_log_pengguna (pengguna_id),
  KEY idx_log_tabel (tabel, data_id),
  CONSTRAINT fk_log_pengguna FOREIGN KEY (pengguna_id) REFERENCES pengguna(id) ON DELETE SET NULL
) ENGINE=InnoDB;

SET FOREIGN_KEY_CHECKS = 1;

-- =====================================================================
-- VIEW UNTUK DASHBOARD & LAPORAN PIMPINAN
-- =====================================================================

-- Rekap tunggakan per santri
CREATE OR REPLACE VIEW v_tunggakan_santri AS
SELECT
  s.id AS santri_id, s.nis, s.nama_lengkap, k.nama AS kelas,
  COUNT(t.id) AS jumlah_tagihan_tertunggak,
  SUM(t.sisa_tagihan) AS total_tunggakan,
  MIN(t.jatuh_tempo) AS jatuh_tempo_tertua
FROM tagihan t
JOIN santri s ON s.id = t.santri_id
LEFT JOIN kelas k ON k.id = s.kelas_id
WHERE t.status IN ('belum_bayar','sebagian') AND t.jatuh_tempo < CURDATE()
GROUP BY s.id, s.nis, s.nama_lengkap, k.nama;

-- Pemasukan per bulan (hanya transaksi berhasil)
CREATE OR REPLACE VIEW v_pemasukan_bulanan AS
SELECT
  YEAR(dibayar_pada) AS tahun,
  MONTH(dibayar_pada) AS bulan,
  metode,
  COUNT(*) AS jumlah_transaksi,
  SUM(total_bayar) AS total_pemasukan
FROM transaksi_pembayaran
WHERE status = 'berhasil'
GROUP BY YEAR(dibayar_pada), MONTH(dibayar_pada), metode;

-- Ringkasan tagihan per periode (persentase kolektibilitas)
CREATE OR REPLACE VIEW v_ringkasan_tagihan_periode AS
SELECT
  periode_tahun, periode_bulan,
  COUNT(*) AS jumlah_tagihan,
  SUM(total_tagihan) AS total_tagihan,
  SUM(total_dibayar) AS total_terbayar,
  SUM(sisa_tagihan) AS total_sisa,
  ROUND(SUM(total_dibayar) / NULLIF(SUM(total_tagihan),0) * 100, 2) AS persen_terkumpul
FROM tagihan
WHERE status <> 'dibatalkan'
GROUP BY periode_tahun, periode_bulan;

-- =====================================================================
-- DATA AWAL (SEED)
-- =====================================================================
INSERT INTO jenis_pembayaran (kode, nama, periode, nominal_default, wajib) VALUES
  ('SYH',  'Syahriyah (SPP Bulanan)', 'bulanan', 150000, 1),
  ('MKN',  'Uang Makan',              'bulanan', 300000, 1),
  ('ASR',  'Uang Asrama/Listrik',     'bulanan',  50000, 1),
  ('DFT',  'Daftar Ulang Tahunan',    'tahunan', 500000, 1),
  ('KGT',  'Kegiatan/Haflah',         'sekali',  100000, 0);

INSERT INTO template_notifikasi (kode, judul, isi_pesan) VALUES
 ('TAGIHAN_BARU', 'Tagihan Baru',
  'Assalamualaikum Bapak/Ibu wali dari {nama_santri}.\nTagihan {jenis_pembayaran} periode {periode} sebesar Rp{nominal} telah terbit. Jatuh tempo: {jatuh_tempo}.\nBayar online: {tautan_bayar}\nJazakumullah khairan.'),
 ('PENGINGAT', 'Pengingat Jatuh Tempo',
  'Assalamualaikum. Pengingat: tagihan {jenis_pembayaran} {nama_santri} sebesar Rp{sisa} akan jatuh tempo pada {jatuh_tempo}.\nBayar: {tautan_bayar}'),
 ('TUNGGAKAN', 'Pengingat Tunggakan',
  'Assalamualaikum. Tagihan {jenis_pembayaran} {nama_santri} sebesar Rp{sisa} belum terbayar dan tercatat sebagai tunggakan (jatuh tempo {jatuh_tempo}). Mohon segera melakukan pembayaran.\nBayar: {tautan_bayar}'),
 ('PEMBAYARAN_BERHASIL', 'Pembayaran Berhasil',
  'Alhamdulillah, pembayaran {kode_transaksi} sebesar Rp{total_bayar} untuk {nama_santri} telah kami terima pada {waktu_bayar}.\nKuitansi: {tautan_kuitansi}\nJazakumullah khairan.');

INSERT INTO pengaturan (kunci, nilai, keterangan) VALUES
  ('nama_pondok',            'Pondok Pesantren ...', 'Nama lembaga di header & kuitansi'),
  ('tanggal_terbit_tagihan', '1',   'Tanggal tiap bulan tagihan otomatis dibuat'),
  ('tanggal_jatuh_tempo',    '10',  'Tanggal jatuh tempo tiap bulan'),
  ('pengingat_h_minus',      '3',   'Kirim pengingat H-n sebelum jatuh tempo'),
  ('masa_berlaku_pembayaran_jam', '24', 'Kedaluwarsa link/VA KaseraPay'),
  ('izinkan_bayar_sebagian', '1',   '1 = santri boleh bayar sebagian tagihan (diizinkan)'),
  ('biaya_admin_ditanggung',  'ponpes', 'Biaya admin KaseraPay ditanggung ponpes');

INSERT INTO kategori_pengeluaran (nama) VALUES
  ('Operasional Dapur'), ('Biaya Admin Payment Gateway'), ('Listrik & Air'), ('Gaji Asatidz'), ('Perawatan Gedung'), ('Kegiatan'), ('Lain-lain');

-- Akun admin awal dibuat lewat script seeder Next.js (hash kata sandi dibuat di aplikasi).