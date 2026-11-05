Business Requirements Document (BRD)
Nama Proyek: Sales Tracking & Attendance Mobile & Web Application
Versi Dokumen: 1.0
Tanggal: 27 Oktober 2026
Status: Draft / Initial Specification
1. Pendahuluan & Ringkasan Eksekutif
Aplikasi ini dikembangkan untuk memudahkan tim penjualan (sales/frontliner) dalam mencatat kehadiran harian serta melaporkan hasil penjualan (sell-out) secara langsung per toko penempatan (multi-store allocation). Sistem ini mengintegrasikan absensi, pencatatan transaksi varian produk, serta pemantauan pencapaian target harian/bulanan yang disajikan secara terpusat bagi user dan admin.
2. Sasaran Bisnis (Business Objectives)
* Otomasi Pelaporan: Menghilangkan pelaporan manual berbasis spreadsheet atau pesan instan untuk sales update.
* Akurasi Data Penempatan: Memastikan pencatatan penjualan teratribusi secara tepat pada masing-masing toko ketika seorang sales bertugas di lebih dari 1 lokasi (roving/multi-store).
* Monitoring Real-Time: Memberikan visibilitas langsung kepada sales mengenai persentase pencapaian target terhadap omset riil, serta kontrol terpusat bagi admin/manajemen.
3. Cakupan Sistem & Platform
* Mobile App (Android & iOS): Digunakan utama oleh Sales/User untuk absensi, input transaksi harian, dan monitoring target.
* Web Admin Panel: Digunakan oleh Administrator untuk manajemen master data, konfigurasi target, alokasi toko, dan pelaporan global.
4. Peran Pengguna (User Roles)
* Admin: Mengelola data master (produk, harga, toko, akun), konfigurasi target sales, alokasi penempatan toko per user, dan pengaturan global aplikasi.
* Sales / Staff: Mengakses aplikasi mobile, melakukan absensi, menginput dan memperbarui transaksi penjualan harian berdasarkan toko penempatan, serta memantau profil dan target pribadi.
5. Kebutuhan Fungsional (Functional Requirements)
5.1. Modul Autentikasi & Akun
* FR-01 (Login Multi-Role): Sistem memvalidasi kredensial (username/email & password) dan mengarahkan pengguna sesuai hak akses (Mobile untuk User, Web/Mobile untuk Admin).
* FR-02 (Manajemen Profil): Menampilkan nama lengkap, foto profil, daftar toko penempatan aktif, pusat bantuan, kontak helpdesk IT, tombol ganti kata sandi, dan tombol logout.
5.2. Modul Dashboard Sales (Mobile)
* FR-03 (Tampilan Target & Pencapaian): Menampilkan metrik total target bulanan, total omset riil yang telah terkumpul, dan persentase pencapaian secara visual (progress bar).
* FR-04 (Navigasi Utama): Menyediakan navigasi bawah (Bottom Navigation Bar) yang terdiri dari:
    * Home: Mengarah ke Dashboard utama.
    * Check-In: Mengarah ke antarmuka absensi harian.
    * History: Mengarah ke riwayat absensi dan input penjualan harian.
    * Pencapaian: Mengarah ke visualisasi breakdown target dan histori pencapaian berkala.
    * Profile: Mengarah ke data personal dan utilitas akun.
5.3. Modul Absensi & Riwayat (Attendance & History)
* FR-05 (Absensi Masuk): User melakukan absensi check-in harian (dengan tagging waktu dan status absensi).
* FR-06 (Ringkasan Kehadiran): Bagian atas layar History menampilkan statistik akumulasi:
    * Total Check-in
    * Total Off Day
    * Total Training Day
* FR-07 (Daftar Riwayat Tanggal): Bagian bawah menampilkan daftar tanggal absensi.
* FR-08 (Alokasi Multi-Toko Harian):
    * Jika user ditugaskan di >1 toko pada tanggal yang sama, sistem menyediakan pemisahan entri data per toko.
    * Pada tampilan detail tanggal, disediakan dropdown pemilihan lokasi toko sebelum melakukan pembaharuan data omset.
5.4. Modul Pencatatan Penjualan (Daily Sell-Out Input)
* FR-09 (Katalog Varian Produk): Menampilkan daftar master produk aktif beserta varian dan harga satuan yang berlaku.
* FR-10 (Input Kuantitas): Memungkinkan user menginput kuantitas (quantity) barang terjual per varian pada toko yang dipilih.
* FR-11 (Kalkulasi Otomatis Omset): Sistem secara otomatis menghitung nilai total penjualan:$$\text{Omset} = \sum (\text{Harga Satuan} \times \text{Kuantitas})$$
* FR-12 (Sinkronisasi Metrik): Nilai penjualan yang tersimpan langsung memperbarui metrik pencapaian omset pada Dashboard.
5.5. Modul Web Admin Panel
* FR-13 (User Management): Tambah, lihat, ubah, dan hapus (soft delete) akun pengguna serta pengaturan status aktif.
* FR-14 (Store Assignment): Menentukan relasi penempatan satu user ke satu atau banyak toko (many-to-many relationship).
* FR-15 (Product & Variant Management): Kelola katalog produk, kategori, varian SKU, dan harga jual acuan.
* FR-16 (Target Setting): Mengatur besaran target omset nominal per user atau per toko per periode kalender.
* FR-17 (App Configuration): Mengatur parameter bantuan, kontak helpdesk IT, serta status hari libur/cuti bersama.
6. Kebutuhan Non-Fungsional (Non-Functional Requirements)
* NFR-01 (Ketersediaan & Keandalan): Sistem ditargetkan memiliki SLA uptime minimal 99.5%.
* NFR-02 (Performa): Waktu respon API untuk sinkronisasi transaksi harian maksimal 2 detik pada koneksi seluler standar (4G).
* NFR-03 (Keamanan Data): Enkripsi kata sandi menggunakan hashing standar industri (e.g., bcrypt/Argon2) serta komunikasi seluruh data melalui protokol HTTPS/TLS.
* NFR-04 (Integritas Data): Penerapan database transactional locks saat pembaruan kuantitas produk agar kalkulasi omset tetap akurat dan bebas dari konflik data.
7. Aturan Bisnis (Business Rules)
* BR-01: Satu akun sales dapat diasosiasikan dengan lebih dari satu toko penempatan aktif secara bersamaan.
* BR-02: Pembaruan omset harian hanya dapat dilakukan pada toko yang tercatat dalam daftar penempatan resmi user tersebut.
* BR-03: Data transaksi yang telah diinput pada periode buku yang sudah ditutup (cut-off) oleh Admin tidak dapat diubah kembali oleh sales tanpa izin admin.
