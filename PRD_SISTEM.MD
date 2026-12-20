PRD — Sistem Manajemen & Pembayaran Bulanan Pondok Pesantren
Versi: 1.0 (Draft) · Tanggal: 21 Desember 2026
Tech stack: Next.js, MySQL 8, Bootstrap 5 + AdminLTE 4, KaseraPay (payment gateway), Fonnte (notifikasi WhatsApp)
1. Ringkasan
Ponpes saat ini mengelola data santri dan pembayaran bulanan (syahriyah, uang makan, asrama) secara manual: buku kas, kuitansi tulis tangan, dan penagihan lewat pesan pribadi. Akibatnya rekap lambat, tunggakan sulit dipantau, dan wali santri tidak punya bukti pembayaran yang rapi.
Produk ini adalah aplikasi web terpadu yang mengotomatiskan penerbitan tagihan bulanan, pembayaran online lewat KaseraPay, pengiriman notifikasi WhatsApp lewat Fonnte, serta dasbor laporan untuk pimpinan.
2. Tujuan & Metrik Keberhasilan
Tujuan	Metrik	Target
Tagihan terbit otomatis	Tagihan terbit tanpa input manual	100%
Mempercepat pelunasan	Persentase tagihan lunas sebelum jatuh tempo	naik ≥ 25% dari kondisi awal
Mengurangi kerja rekap	Waktu menyusun laporan bulanan	dari hari menjadi < 5 menit
Transparansi	Wali menerima bukti bayar otomatis	≥ 95% transaksi online terkirim WA
Akurasi keuangan	Selisih kas vs sistem	0
Non-tujuan (fase 1): absensi/perizinan santri, nilai/rapor, tabungan santri, aplikasi mobile native.
3. Aktor & Hak Akses
Aktor	Deskripsi	Hak akses utama
Santri (atau wali via akun santri)	Pengguna layanan pembayaran	Lihat profil, tagihan, riwayat, bayar online, unduh kuitansi, lihat pengumuman
Admin (bendahara/TU)	Operator harian	CRUD data master & santri, atur tarif & keringanan, terbitkan/batalkan tagihan, input pembayaran tunai/manual, kirim pengumuman, lihat log notifikasi, laporan
Pimpinan (kyai/ketua yayasan)	Pengambil keputusan	Dasbor & laporan (hanya baca), persetujuan keringanan/beasiswa, lihat tunggakan, pemasukan vs pengeluaran
Catatan: kontrol akses berbasis peran (RBAC) diterapkan di middleware Next.js dan di setiap API route.
4. Ruang Lingkup Fitur
4.1 Autentikasi & Akun
• Login dengan nama pengguna (santri = NIS) dan kata sandi; hash argon2/bcrypt.
• Sesi aman (cookie HttpOnly), batas percobaan login, logout.
• Ubah kata sandi; reset kata sandi oleh admin.
• Pengalihan dasbor sesuai peran.
4.2 Data Master (Admin)
• Tahun ajaran, kelas, kamar/asrama.
• Santri: NIS, biodata, kelas, kamar, status (aktif, cuti, lulus, keluar); impor Excel/CSV.
• Wali santri: nama, hubungan, nomor WhatsApp (satu santri boleh memiliki lebih dari satu nomor penerima notifikasi).
• Pembuatan akun santri otomatis dari NIS.
4.3 Keuangan
1.  Jenis pembayaran — kode, nama, periode (bulanan/tahunan/sekali), nominal default.
2.  Tarif — per jenis, per tahun ajaran, opsional per kelas.
3.  Keringanan/beasiswa — persen atau nominal, masa berlaku, alasan; butuh persetujuan pimpinan.
4.  Tagihan
    ◦ Generate massal bulanan oleh penjadwal (cron) pada tanggal terbit yang dikonfigurasi.
    ◦ Generate manual untuk santri/jenis tertentu.
    ◦ Perhitungan: total = nominal − diskon.
    ◦ Mencegah duplikasi per santri + jenis + periode (unique key).
    ◦ Status: belum bayar, sebagian, lunas, dibatalkan.
5.  Tunggakan: denda tidak diberlakukan; tagihan yang lewat jatuh tempo tetap tercatat sebagai tunggakan.
6.  Pembayaran
    ◦ Online via KaseraPay (QRIS/VA/channel yang tersedia).
    ◦ Tunai dan transfer manual dicatat admin dengan bukti.
    ◦ Satu transaksi dapat melunasi beberapa tagihan sekaligus. Pembayaran sebagian diizinkan. Biaya admin KaseraPay ditanggung ponpes dan tidak dibebankan ke santri.
7.  Kuitansi — nomor unik, PDF otomatis, dapat diunduh santri dan admin.
8.  Pengeluaran/kas keluar — kategori dan pencatatan untuk laporan neraca sederhana pimpinan.
4.4 Notifikasi WhatsApp (Fonnte)
Jenis	Pemicu	Penerima
Tagihan baru	Tagihan terbit	Semua nomor WA wali
Pengingat jatuh tempo	H-n sebelum jatuh tempo (default H-3)	Semua nomor WA wali
Pengingat tunggakan	Lewat jatuh tempo, ulang tiap interval	Semua nomor WA wali
Pembayaran berhasil	Webhook KaseraPay sukses / input admin	Semua nomor WA wali
Pengumuman	Admin menandai kirim WA	Sesuai target (semua/kelas/kamar)
Ketentuan: pesan memakai template berplaceholder, masuk antrian dengan status, dikirim bertahap (jeda antar pesan agar tidak terkena pembatasan), dicoba ulang maksimal 3 kali, seluruh respons Fonnte dicatat.
4.5 Dasbor & Laporan
• Santri: total tunggakan, tagihan aktif, riwayat pembayaran.
• Admin: tagihan terbit bulan ini, transaksi menunggu, status antrian WA, daftar tunggakan.
• Pimpinan: total pemasukan vs pengeluaran, persentase kolektibilitas per bulan, grafik tren, 10 tunggakan terbesar, rekap per kelas/metode.
• Ekspor laporan ke PDF dan Excel.
4.6 Pengaturan & Audit
• Tanggal terbit & jatuh tempo, H-n pengingat, masa berlaku pembayaran, izin bayar sebagian.
• Log aktivitas (siapa, kapan, data lama/baru) untuk perubahan keuangan.
5. User Stories (Prioritas)
Santri
• Sebagai santri, saya ingin melihat tagihan yang belum dibayar agar tahu kewajiban saya. (P0)
• Sebagai santri, saya ingin membayar via QRIS/VA agar tidak perlu ke kantor. (P0)
• Sebagai santri, saya ingin mengunduh kuitansi sebagai bukti. (P0)
• Sebagai santri, saya ingin melihat riwayat pembayaran. (P1)
Admin
• Sebagai admin, saya ingin tagihan terbit otomatis tiap bulan. (P0)
• Sebagai admin, saya ingin mencatat pembayaran tunai dan kuitansinya terbit otomatis. (P0)
• Sebagai admin, saya ingin mengimpor data santri dari Excel. (P1)
• Sebagai admin, saya ingin memantau notifikasi WA yang gagal dan mengirim ulang. (P1)
• Sebagai admin, saya ingin membatalkan atau mengoreksi tagihan dengan jejak audit. (P1)
Pimpinan
• Sebagai pimpinan, saya ingin melihat ringkasan keuangan real-time. (P0)
• Sebagai pimpinan, saya ingin menyetujui keringanan/beasiswa. (P1)
• Sebagai pimpinan, saya ingin mengunduh laporan bulanan PDF/Excel. (P1)
6. Alur Utama
6.1 Penerbitan Tagihan Bulanan
1.  Cron berjalan pada tanggal terbit (mis. tanggal 1).
2.  Sistem mengambil santri berstatus aktif, mencari tarif sesuai jenis, tahun ajaran, dan kelas.
3.  Menghitung keringanan aktif untuk periode tersebut.
4.  Insert tagihan (abaikan jika sudah ada: unique key).
5.  Antrikan notifikasi “Tagihan Baru” ke wali utama.
6.2 Pembayaran Online via KaseraPay
1.  Santri memilih satu atau beberapa tagihan lalu menekan Bayar.
2.  Server membuat transaksi_pembayaran (status menunggu) beserta detail_transaksi.
3.  Server memanggil API KaseraPay untuk membuat pembayaran; menyimpan referensi, channel, nomor VA/QR, URL, dan waktu kedaluwarsa.
4.  Santri diarahkan ke halaman pembayaran / menampilkan QR.
5.  KaseraPay mengirim webhook ke /api/webhook/kaserapay.
6.  Server: simpan payload ke log_webhook_kaserapay → verifikasi tanda tangan → cek nominal dan referensi → (jika sukses) dalam satu transaksi database: ubah status transaksi menjadi berhasil, tambah total_dibayar dan perbarui status tagihan, terbitkan kuitansi.
7.  Antrikan notifikasi “Pembayaran Berhasil” ke wali.
8.  Transaksi yang tidak dibayar hingga batas waktu ditandai kedaluwarsa oleh penjadwal.
Prinsip penting: webhook bersifat idempoten (pemrosesan ulang payload yang sama tidak menggandakan pembayaran), dan status akhir hanya ditentukan oleh webhook terverifikasi atau pengecekan status ke API KaseraPay, bukan oleh redirect browser.
6.3 Pembayaran Tunai/Manual
Admin memilih santri, mencentang tagihan, memasukkan jumlah dan metode, lalu menyimpan. Transaksi langsung berstatus berhasil, kuitansi dibuat, dan notifikasi dikirim.
6.4 Pengingat & Keterlambatan
Cron harian: kirim pengingat H-n untuk tagihan belum lunas; tandai tagihan yang lewat jatuh tempo sebagai tunggakan (tanpa denda); kirim pengingat tunggakan dengan interval yang ditentukan.
7. Model Data (Ringkasan)
Skema lengkap tersedia di file schema_ponpes.sql.
Kelompok	Tabel
Akun	pengguna
Master	tahun_ajaran, kelas, kamar
Santri	santri, wali_santri
Keuangan	jenis_pembayaran, tarif_pembayaran, keringanan_santri, tagihan, transaksi_pembayaran, detail_transaksi, kuitansi, log_webhook_kaserapay, kategori_pengeluaran, pengeluaran
Komunikasi	pengumuman, template_notifikasi, notifikasi_wa
Sistem	pengaturan, log_aktivitas
View laporan	v_tunggakan_santri, v_pemasukan_bulanan, v_ringkasan_tagihan_periode
Relasi inti: santri 1—N tagihan; transaksi_pembayaran N—N tagihan melalui detail_transaksi; transaksi_pembayaran 1—1 kuitansi; santri 1—N wali_santri; tagihan/transaksi 1—N notifikasi_wa.
8. Arsitektur & Integrasi
• Frontend: Next.js (App Router) dengan Bootstrap 5 dan AdminLTE 4 sebagai tema dasbor; tiga layout per peran.
• Backend: Next.js Route Handlers (REST), akses MySQL lewat ORM (Prisma/Drizzle) atau mysql2; validasi input dengan Zod.
• Penjadwal: cron (node-cron di server Node atau layanan cron eksternal yang memanggil endpoint terproteksi) untuk generate tagihan, pengingat, kedaluwarsa transaksi, dan pengiriman antrian WA.
• Penyimpanan berkas: kuitansi PDF, bukti transfer, foto santri (disk server atau object storage).
• KaseraPay: pembuatan pembayaran + webhook callback; kunci API dan secret webhook di variabel lingkungan. Detail endpoint dan format signature mengikuti dokumentasi resmi KaseraPay.
• Fonnte: pengiriman pesan via API dengan token perangkat; status pengiriman dicatat.
Rancangan Endpoint (contoh)
Metode	Endpoint	Peran
POST	/api/auth/login	publik
GET	/api/santri/me/tagihan	santri
POST	/api/pembayaran/buat	santri
GET	/api/pembayaran/[kode]/status	santri
POST	/api/webhook/kaserapay	KaseraPay (verifikasi signature)
CRUD	/api/admin/santri, /kelas, /kamar, /tarif, /jenis-pembayaran	admin
POST	/api/admin/tagihan/generate	admin
POST	/api/admin/pembayaran/manual	admin
POST	/api/admin/notifikasi/kirim-ulang	admin
GET	/api/pimpinan/laporan/ringkasan	pimpinan
POST	/api/pimpinan/keringanan/[id]/setujui	pimpinan
9. Halaman Antarmuka (AdminLTE 4)
Santri: Dasbor · Tagihan Saya · Bayar · Riwayat & Kuitansi · Pengumuman · Profil.
Admin: Dasbor · Data Santri · Wali · Kelas · Kamar · Tahun Ajaran · Jenis & Tarif · Keringanan · Tagihan · Pembayaran (online/tunai) · Pengeluaran · Pengumuman · Notifikasi WA · Laporan · Pengaturan · Pengguna · Log Aktivitas.
Pimpinan: Dasbor Eksekutif · Laporan Keuangan · Tunggakan · Persetujuan Keringanan · Pengumuman.
Pedoman UI: responsif (santri dan wali dominan memakai ponsel), tabel dengan pencarian/filter/paginasi (DataTables), format Rupiah, tanggal Indonesia.
10. Kebutuhan Non-Fungsional
Aspek	Kebutuhan
Keamanan	HTTPS, hash kata sandi kuat, RBAC, proteksi CSRF/XSS/SQL injection (query berparameter), verifikasi signature webhook, rate limiting login, secret hanya di environment
Integritas data	Transaksi database (ACID) untuk pembayaran; unique key mencegah tagihan ganda; webhook idempoten
Kinerja	Halaman utama < 2 detik; generate 1.000 tagihan < 1 menit
Ketersediaan	Target 99% jam operasional; backup database harian, retensi minimal 30 hari
Auditabilitas	Log aktivitas untuk perubahan tagihan, pembayaran, tarif, dan keringanan
Privasi	Data pribadi santri/wali hanya diakses peran berwenang; nomor WA tidak ditampilkan ke pihak lain
Kompatibilitas	Browser modern (Chrome, Edge, Firefox, Safari) desktop dan mobile
Zona waktu	Asia/Jakarta (WIB) di aplikasi dan koneksi database
11. Aturan Bisnis Kunci
1.  Satu tagihan unik per santri + jenis pembayaran + periode.
2.  Tagihan yang sudah ada pembayarannya tidak boleh dihapus; hanya dibatalkan dengan alasan dan tercatat di log.
3.  Keringanan dihitung saat tagihan dibuat; perubahan keringanan tidak mengubah tagihan lama kecuali dikoreksi admin.
4.  Pembayaran sebagian diizinkan selama tidak melebihi sisa tagihan; status tagihan menjadi sebagian sampai lunas. Tidak ada denda: tagihan yang lewat jatuh tempo hanya tercatat sebagai tunggakan. Biaya admin KaseraPay ditanggung ponpes dan dicatat sebagai pengeluaran.
5.  Santri berstatus lulus/keluar tidak menerima tagihan baru; tunggakan lama tetap tercatat.
6.  Nomor kuitansi berurutan dan tidak dapat diubah.
12. Rencana Rilis
Fase	Cakupan	Estimasi
MVP	Autentikasi, data master, santri & wali, tarif, generate tagihan, pembayaran tunai, kuitansi	3–4 minggu
Fase 2	Integrasi KaseraPay + webhook, notifikasi WA Fonnte, penjadwal pengingat	3 minggu
Fase 3	Dasbor pimpinan, laporan PDF/Excel, keringanan & persetujuan, pengeluaran	2–3 minggu
Fase 4	Impor data, audit log lengkap, penyempurnaan UI, UAT, go-live	2 minggu
13. Risiko & Mitigasi
Risiko	Dampak	Mitigasi
Webhook gagal/terlambat	Status bayar tidak sinkron	Pengecekan status berkala ke API KaseraPay untuk transaksi menunggu; log webhook dan kirim ulang manual
Nomor WA salah/tidak aktif	Notifikasi tidak sampai	Validasi format 628xxx, status gagal terlihat di dasbor admin, kanal cadangan di portal
Nomor WA terblokir karena pengiriman massal	Notifikasi terhenti	Jeda antar pesan, antrian bertahap, template tidak spam
Kesalahan input tarif	Tagihan salah massal	Pratinjau sebelum generate, fitur pembatalan massal dengan log
Literasi digital wali rendah	Adopsi rendah	Tautan bayar langsung di WA, tetap sediakan pembayaran tunai
Kebocoran data	Reputasi dan hukum	RBAC, HTTPS, backup terenkripsi, minimisasi data
14. Keputusan Desain
1.  Wali tidak memiliki akun terpisah; cukup memakai akun santri.
2.  Biaya admin KaseraPay ditanggung ponpes dan tidak ditambahkan ke tagihan santri.
3.  Pembayaran sebagian diizinkan.
4.  Denda tidak diberlakukan; keterlambatan dicatat sebagai tunggakan.
5.  Satu santri boleh memiliki lebih dari satu nomor WA penerima.
6.  Modul tabungan/uang saku santri tidak diperlukan.
15. Lampiran
• schema_ponpes.sql — DDL MySQL lengkap, view laporan, dan data awal.