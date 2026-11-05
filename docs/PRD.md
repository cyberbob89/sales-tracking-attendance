Product Requirements Document (PRD)
Nama Produk: Sales Tracking & Attendance System
Platform: Mobile App (Android & iOS) dan Web Admin Panel
Versi: 1.0
Tanggal: 27 Oktober 2026
Status: Ready for Development
1. Ikhtisar Produk & Masalah Pengguna
* Latar Belakang: Pelaporan penjualan (sell-out) dan absensi lapangan selama ini rentan terhadap human error, terlambat, dan sulit diverifikasi ketika seorang staf penjualan (sales roving) memegang lebih dari satu toko dalam satu hari.
* Tujuan Produk: Menyediakan solusi terpadu bagi staf lapangan untuk mencatat absensi dan omset harian per toko secara real-time, sekaligus memberikan kontrol terpusat bagi manajemen dalam memantau target dan distribusi toko.
2. User Persona & Hak Akses
Peran	Platform	Kebutuhan Utama
Sales / Frontliner	Mobile (Flutter / React Native)	Check-in harian cepat, input penjualan per toko tanpa kalkulasi manual, pemantauan progress target harian/bulanan.
Admin / Operasional	Web Panel (React / Vue)	Master data produk & varian, plotting penempatan toko, penetapan target penjualan, monitoring laporan konsolidasi.
3. Spesifikasi Fungsional Terinci
Modul Autentikasi & Akun
* Mobile & Web Login: Otentikasi berbasis JWT (JSON Web Token) dengan identifier email/username dan kata sandi.
    * Validasi error: Pesan spesifik untuk akun nonaktif atau kredensial keliru.
    * Sesi: Refresh token berlaku 30 hari di mobile, sesi web kedaluwarsa setelah 8 jam inaktivitas.
* Profil Pengguna: Menampilkan detail nama, avatar, daftar toko yang ditugaskan, tombol ubah kata sandi, dan tautan langsung ke kontak helpdesk IT.
Modul Dashboard & Navigasi Mobile
* Struktur Navigasi: 5 menu utama pada Bottom Navigation Bar: Home, Check-In, History, Pencapaian, Profile.
* Kartu Target & Realisasi: Menampilkan nominal target bulan berjalan, akumulasi omset yang tercatat, dan persentase pencapaian dalam bentuk visual progress bar.
* State Management: Dashboard wajib memicu pembaruan otomatis (cache invalidation) setiap kali ada data transaksi baru yang berhasil dikirim.
Modul Absensi & Riwayat Multi-Toko
* Check-In Engine: Mencatat timestamp server, koordinat GPS (opsional untuk verifikasi kehadiran), dan status hari (Hadir, Off, Training).
* Ringkasan Kehadiran: Menampilkan agregat 3 metrik pada bagian atas layar: Total Check-in, Total Off Day, dan Total Training Day.
* Dropdown Alokasi Toko: Jika sales terikat pada >1 toko, layar input mewajibkan pemilihan toko aktif terlebih dahulu sebelum membuka formulir omset. Transaksi disimpan dengan ID relasi: user_id, store_id, dan attendance_date.
Modul Input Transaksi Penjualan (Daily Sell-Out)
* Katalog Varian Produk: Mengambil daftar varian aktif beserta harga acuan langsung dari server (dengan caching lokal SQLite/Hive untuk stabilitas jaringan).
* Formulir Kuantitas: Input numerik bertipe non-negatif integer per varian. Dilengkapi tombol stepper (+/-) dan input manual.
* Kalkulasi Real-Time: Total per varian dan total keseluruhan dihitung di sisi client untuk tampilan instan, lalu diverifikasi ulang oleh backend saat request dikirim:$$\text{Total Omset} = \sum_{i=1}^{n} (\text{Harga Satuan}_i \times \text{Kuantitas}_i)$$
* Aturan Cut-Off: Entri transaksi terkunci otomatis jika tanggal buku telah ditandai closed oleh Admin.
Modul Web Admin Panel
* User & Store Assignment: Interface penugasan many-to-many antara user dan toko menggunakan UI multi-select/transfer list.
* Katalog Produk: CRUD master produk, SKU, varian, dan harga jual acuan.
* Manajemen Target: Penetapan target nominal omset bulanan per individu sales atau per toko cabang.
* Konfigurasi Global: Penjadwalan tanggal cut-off buku bulanan, kalender libur/cuti bersama, dan nomor helpdesk.
4. Persyaratan Teknis & Non-Fungsional
* Performa: Waktu respons API rata-rata $\le 1.5$ detik pada jaringan 4G. Payload sinkronisasi JSON dioptimalkan di bawah 50 KB per request.
* Keamanan: Penyimpanan kredensial menggunakan hashing Argon2/bcrypt dengan salt. Komunikasi wajib menggunakan HTTPS dengan TLS 1.3. Token disimpan pada Secure Storage (Keystore/Keychain).
* Konkurensi & Integritas: Database menggunakan mekanisme transaction isolation (ACID) untuk mencegah race condition pada kalkulasi omset dan entri ganda pada tanggal yang sama.
* Offline Resilience: Transaksi yang gagal dikirim karena kendala sinyal masuk ke antrean lokal (outbox queue) dan otomatis disinkronkan saat koneksi kembali stabil.
5. Metrik Keberhasilan Produk (Success Metrics)
* Tingkat Adopsi: 100% transisi pelaporan dari spreadsheet/chat ke aplikasi dalam 1 bulan peluncuran.
* Efisiensi Waktu: Pengurangan waktu rekapitulasi data penjualan cabang oleh admin dari 2–3 hari menjadi real-time.
* Akurasi Data: Penurunan anomali atribusi toko pada laporan omset roving sales hingga 0%.
