**Technical Specification Document (TSD)**

**Nama Proyek:** Sales Tracking & Attendance System  
**Backend:** Go (Gin Web Framework), PostgreSQL (Supabase), Supabase Auth, Redis  
**Web Admin Panel:** React (Vite), Zustand, Zod, Tailwind CSS  
**Mobile Client:** Kotlin / Jetpack Compose (Android), Swift / SwiftUI (iOS)  
**Pola Arsitektur:** Clean Architecture (Backend, Android, iOS) & Feature-Driven Modular Architecture (Web Admin)  

---

### 1. Arsitektur Sistem, Alur Autentikasi & Offline Sync

* **Auth Flow & RBAC:**
  * Web Admin & Mobile Native mengautentikasi langsung ke Supabase Auth SDK untuk mendapatkan JWT access token & refresh token.
  * Token dikirim pada header request (`Authorization: Bearer <token>`) ke Backend Go-Gin.
  * Middleware Go-Gin memvalidasi asymmetric signature JWT via public key Supabase (JWKS) tanpa query network tambahan per request, serta mengekstrak klaim peran pengguna (*role*: `admin` atau `sales`).
* **Caching Layer:**
  * Redis digunakan untuk caching master data katalog produk & varian (TTL 24 jam), alokasi penempatan toko aktif (TTL 1 jam, auto-evict saat update), konfigurasi global aplikasi (TTL 12 jam), serta invalidasi cache target bulanan saat terjadi transaksi baru.
* **Offline-First Synchronization (Mobile):**
  * Input penjualan disimpan pertama kali ke database lokal (`Room` di Android, `SwiftData` di iOS) dengan status `PENDING` dan UUID `outbox_id`.
  * Background worker (`WorkManager` / `BGTaskScheduler`) mengirim antrean ke backend secara otomatis begitu jaringan tersedia menggunakan header `X-Idempotency-Key` untuk mencegah data ganda.

---

### 2. Clean Architecture: Backend (Go + Gin)

Backend menerapkan Dependency Inversion Principle secara modular, memisahkan domain inti dari framework, database, dan library pihak ketiga.

```text
backend/
├── cmd/
│   └── api/
│       └── main.go                  # Entry point, dependency injection, server start
├── config/
│   └── config.go                # Env parsing & configuration
├── internal/
│   ├── domain/                  # Enterprise Business Rules (Entities & Interfaces)
│   │   ├── user.go              # User entity & UserRepository interface
│   │   ├── attendance.go        # Attendance entity (GPS & status) & interface
│   │   ├── transaction.go       # Transaction & Item entities, interface
│   │   ├── product.go           # Product, Category, & Variant entities, interface
│   │   ├── store.go             # Store & Assignment entities, interface
│   │   ├── target.go            # SalesTarget entity (user & store-level)
│   │   └── config.go            # AppConfig, PeriodCutOff, Holiday entities
│   │
│   ├── usecase/                 # Application Business Rules (Use Cases)
│   │   ├── attendance_uc.go     # Check-in validation (GPS & date) & history summary
│   │   ├── transaction_uc.go    # Validasi harga master, kalkulasi omset, cut-off check
│   │   ├── sync_uc.go           # Batch outbox sync & conflict handling
│   │   ├── target_uc.go         # Progress tracking & caching aggregator
│   │   ├── admin_user_uc.go     # Manajemen akun sales (CRUD, status, soft-delete)
│   │   ├── admin_store_uc.go    # Manajemen toko & penugasan multi-toko (assignment)
│   │   ├── admin_product_uc.go  # Manajemen katalog, kategori, SKU & harga acuan
│   │   ├── admin_target_uc.go   # Penetapan target bulanan (per user & per toko)
│   │   └── admin_config_uc.go   # Pengaturan periode cut-off buku, helpdesk, hari libur
│   │
│   ├── repository/              # Interface Adapters - Data Layer
│   │   ├── postgres/            # PostgreSQL (Supabase) via pgx / GORM
│   │   │   ├── user_repo.go
│   │   │   ├── attendance_repo.go
│   │   │   ├── transaction_repo.go
│   │   │   ├── product_repo.go
│   │   │   ├── store_repo.go
│   │   │   ├── target_repo.go
│   │   │   └── config_repo.go
│   │   └── redis/               # Caching & Idempotency Layer
│   │       ├── cache_repo.go
│   │       ├── idempotency_repo.go
│   │       └── target_cache.go
│   │
│   └── delivery/http/           # Interface Adapters - Delivery Layer
│       ├── handler/             # Gin Handlers (Controller)
│       │   ├── auth_handler.go
│       │   ├── attendance_handler.go
│       │   ├── transaction_handler.go
│       │   ├── sync_handler.go
│       │   ├── dashboard_handler.go
│       │   ├── admin_user_handler.go
│       │   ├── admin_store_handler.go
│       │   ├── admin_product_handler.go
│       │   ├── admin_target_handler.go
│       │   └── admin_config_handler.go
│       ├── middleware/          # Supabase JWT Auth, RBAC, Idempotency Middleware
│       │   ├── auth_middleware.go
│       │   └── idempotency_middleware.go
│       └── router.go            # Route definitions
├── pkg/                         # Shared libraries (Logger, Response Helper)
│   ├── logger/
│   └── response/
├── go.mod
└── go.sum
```

**Alur Eksekusi Go Clean Architecture:**  
`HTTP Request` $\rightarrow$ `Router/Middleware (Auth & RBAC)` $\rightarrow$ `Handler (Delivery)` $\rightarrow$ `Usecase (Core Logic & Validation)` $\rightarrow$ `Repository (Postgres/Redis Interface)` $\rightarrow$ `Database/Supabase Engine`.

---

### 3. Modular Clean Architecture: Mobile Native (5-Tab Navigation)

Aplikasi Mobile dirancang khusus untuk staf lapangan (*sales roving*) dengan **5 menu navigasi utama pada Bottom Navigation Bar**:
1. **Home:** Dashboard metrik target bulanan, akumulasi omset berjalan, visual progress bar, dan status toko penempatan hari ini.
2. **Check-In:** Antarmuka absensi harian (status: Hadir, Off, Training), koordinat GPS instan, dan server timestamp.
3. **History:** Ringkasan akumulasi kehadiran (Total Check-in, Total Off Day, Total Training Day) serta daftar transaksi omset per tanggal & per toko.
4. **Pencapaian:** Visualisasi grafik perbandingan target vs realisasi (harian, mingguan, bulanan) dan histori performa penjualan.
5. **Profile:** Informasi personal sales, daftar toko penempatan resmi aktif, kontak langsung helpdesk IT, pusat bantuan, ubah kata sandi, dan logout.

#### A. Android Native (Kotlin + Jetpack Compose)
* **Arsitektur:** Clean Architecture + MVI (Model-View-Intent).
* **Local Storage:** Encrypted Room Database (SQLite).
* **Location Service:** Google Play Services `FusedLocationProviderClient` untuk tagging koordinat GPS absensi.
* **Network & Background Sync:** Retrofit/Ktor + WorkManager (`NetworkType.CONNECTED`).

```text
android/app/src/main/java/com/app/salestracking/
├── core/
│   ├── network/             # Supabase Auth Interceptor, Retrofit client
│   ├── database/            # Room AppDatabase, TypeConverters, Migrations
│   ├── location/            # LocationManager, FusedLocationProviderClient wrapper
│   └── di/                  # Hilt Dependency Injection modules
├── navigation/
│   ├── BottomNavigationBar.kt   # 5-Tab Bar (Home, CheckIn, History, Pencapaian, Profile)
│   ├── AppNavHost.kt            # Jetpack Compose Navigation Graph
│   └── Screen.kt                # Sealed class rute navigasi
├── features/                # MODULAR FEATURE MODULES
│   ├── auth/                # Login, Token DataStore
│   ├── home/                # Target summary, Real-time omset progress bar
│   ├── attendance/          # Check-in form + GPS validator, Attendance history
│   ├── transactions/        # Daily Sell-out, Store selector, Product stepper
│   ├── achievements/        # Breakdown target & chart performa berkala
│   └── profile/             # Profile info, Store assignments, IT Helpdesk, Change password
└── sync/
    └── SyncOutboxWorker.kt  # Android WorkManager background sync
```

#### B. iOS Native (Swift + SwiftUI)
* **Arsitektur:** Clean Architecture + MVVM.
* **Local Storage:** SwiftData / SQLite terenkripsi dengan Apple Keychain Helper.
* **Location Service:** `CoreLocation` (`CLLocationManager`) untuk verifikasi titik koordinat absensi.
* **Network & Background Sync:** URLSession (`async`/`await`) + `BGTaskScheduler`.

```text
ios/SalesTracking/
├── Core/
│   ├── Network/             # SupabaseAuthManager, APIClient, RequestAdapters
│   ├── Storage/             # SwiftData ModelContainer, KeychainHelper
│   ├── Location/            # CoreLocationService (GPS Tracker & Validator)
│   └── DI/                  # DependencyContainer
├── Navigation/
│   ├── MainTabView.swift    # SwiftUI TabView (5 Tab Utama)
│   └── AppCoordinator.swift # Navigation Router & Deeplink
├── Features/                # MODULAR FEATURE MODULES
│   ├── Auth/                # LoginView, AuthViewModel
│   ├── Home/                # DashboardView, TargetProgressBarView
│   ├── Attendance/          # CheckInView, CoreLocationService, HistoryView
│   ├── Transactions/        # SellOutView, StorePickerView, QuantityStepper
│   ├── Achievements/        # AchievementView, TargetBreakdownChart
│   └── Profile/             # ProfileView, StoreListView, HelpdeskContactView
└── Sync/
    └── SyncManager.swift    # BGTaskScheduler handler & retry policy
```

---

### 4. Modular Feature-Driven Architecture: Web Admin Panel (React + Vite)

Dikhususkan untuk antarmuka Administrator: manajemen pengguna, plotting toko penempatan, katalog produk, penetapan target, konfigurasi global aplikasi, dan laporan konsolidasi.

```text
frontend/
├── public/
├── src/
│   ├── assets/                  # Static assets & icons
│   ├── components/              # Shared UI components (Atomic UI: Button, Input, Modal, Table)
│   │   ├── ui/
│   │   └── Layout.tsx           # Admin Sidebar & Header Navigation
│   ├── config/                  # Supabase client init, env variables
│   │   └── supabase.ts
│   ├── lib/                     # Axios instance with interceptors, formatters
│   │   └── api-client.ts
│   ├── features/                # MODULAR ADMIN MODULES
│   │   ├── auth/                # Admin Login & Session Manager
│   │   │   ├── api/
│   │   │   ├── components/
│   │   │   └── store/
│   │   ├── users/               # Sales & Admin User Management (FR-13)
│   │   │   ├── api/             # fetchUsers(), createUser(), updateUser(), softDeleteUser()
│   │   │   ├── components/      # UserTable.tsx, UserFormModal.tsx
│   │   │   └── schemas/         # userSchema.ts
│   │   ├── stores/              # Store Management & Assignment (FR-14)
│   │   │   ├── api/             # fetchStores(), assignUserStores()
│   │   │   ├── components/      # StoreTransferList.tsx, StoreTable.tsx
│   │   │   └── store/           # useStoreAssignmentStore.ts
│   │   ├── products/            # Master Product, Category & Variant (FR-15)
│   │   │   ├── api/             # CRUD categories, products, variants & prices
│   │   │   ├── components/      # ProductFormModal.tsx, VariantTable.tsx
│   │   │   └── schemas/         # productSchema.ts
│   │   ├── targets/             # Target Setting Module (FR-16)
│   │   │   ├── api/             # setMonthlyTarget(), fetchTargetOverview()
│   │   │   ├── components/      # TargetInputGrid.tsx (User/Store selector)
│   │   │   └── schemas/         # targetSchema.ts
│   │   ├── config/              # Master Global App Config (FR-17)
│   │   │   ├── api/             # fetchAppConfigs(), updateConfig(), triggerPeriodCutOff()
│   │   │   ├── components/      # CutOffSchedulerModal.tsx, HolidayCalendar.tsx, HelpdeskConfigForm.tsx
│   │   │   └── schemas/         # configSchema.ts
│   │   └── reports/             # Global Reporting & Rekapitulasi Omset
│   │       ├── api/             # fetchConsolidatedReports(), exportReportExcel()
│   │       └── components/      # ReportExportTable.tsx, OmsetChart.tsx
│   ├── hooks/                   # Shared custom hooks
│   ├── routes/                  # React Router configuration
│   │   └── AppRoutes.tsx
│   ├── App.tsx
│   └── main.tsx
├── vite.config.ts
├── tailwind.config.js
└── package.json
```

---

### 5. Validasi Skema, State Management & Kalkulasi Validasi Omset

#### A. Validasi Skema & Client Input Transaksi
Client mengirimkan kuantitas produk per varian untuk toko penempatan yang dipilih. Client tidak menentukan harga satuan untuk mencegah manipulasi.

```typescript
// Shared Client Schema (Zod) - Modul Input Transaksi
import { z } from 'zod';

export const transactionItemClientSchema = z.object({
  variant_id: z.string().uuid("Variant ID tidak valid"),
  quantity: z.number().int().nonnegative("Kuantitas minimal 0"),
});

export const sellOutPayloadSchema = z.object({
  store_id: z.string().uuid("Pilih toko yang valid"),
  attendance_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal YYYY-MM-DD"),
  items: z.array(transactionItemClientSchema)
    .min(1, "Minimal harus ada satu item yang dilaporkan")
    .refine((items) => items.some(item => item.quantity > 0), {
      message: "Setidaknya salah satu varian harus memiliki kuantitas > 0",
    }),
});

export type SellOutPayload = z.infer<typeof sellOutPayloadSchema>;
```

#### B. Logika Verifikasi & Kalkulasi Omset di Backend (Anti-Tampering & ACID Integrity)
Kalkulasi omset di sisi client hanya digunakan sebagai visualisasi instan (*optimistic feedback*). **Backend Go-Gin wajib melakukan validasi ulang secara ketat dengan tahapan:**
1. **Validasi Alokasi Toko (Business Rule BR-02):**  
   Sistem memverifikasi relasi `user_store_assignments` untuk memastikan `store_id` yang dilaporkan memang terdaftar aktif untuk `user_id` pelapor.
2. **Validasi Periode Cut-Off (Business Rule BR-03):**  
   Sistem memeriksa tabel `period_cutoffs`. Jika tanggal `attendance_date` berada pada bulan buku yang statusnya `is_closed = true`, request ditolak dengan kode status `422 Unprocessable Entity (Period Closed)`.
3. **Penyelarasan Harga Master dari Database (*Single Source of Truth*):**  
   Backend mengambil daftar `price` aktif langsung dari tabel `product_variants` di database PostgreSQL. Kuantitas dikalikan dengan harga acuan resmi dari server:
   $$\text{Verified Omset} = \sum_{i=1}^{n} (\text{DB Master Price}_i \times \text{Kuantitas}_i)$$
4. **Penerapan Database Transaction & Mutex Lock:**  
   Penyimpanan ke tabel `daily_transactions` dan `daily_transaction_items` dibungkus dalam blok transaksi ACID (`pgx.Tx` / `db.Transaction`) dengan pengecekan `idempotency_key` untuk mencegah entri ganda atau *race condition*.
5. **Cache Invalidation:**  
   Setelah transaksi sukses tersimpan, backend secara otomatis menghapus/memperbarui cache Redis untuk metrik target bulanan user dan toko terkait.

#### C. Skema Zod Modul Master Konfigurasi & Admin
```typescript
// src/features/config/schemas/configSchema.ts
import { z } from 'zod';

export const cutOffPeriodSchema = z.object({
  year: z.number().int().min(2026),
  month: z.number().int().min(1).max(12),
  cut_off_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format YYYY-MM-DD"),
  is_closed: z.boolean(),
});

export const helpdeskConfigSchema = z.object({
  it_contact_phone: z.string().min(8, "Nomor kontak minimal 8 karakter"),
  support_email: z.string().email("Format email helpdesk tidak valid"),
  help_center_url: z.string().url("URL pusat bantuan tidak valid"),
});
```

---

### 6. Skema Relasi Database (PostgreSQL / Supabase)

* `profiles`:  
  `id (UUID, PK -> auth.users.id)`, `full_name (VARCHAR)`, `role (enum: 'admin' | 'sales')`, `avatar_url (TEXT)`, `is_active (BOOL)`, `created_at (TIMESTAMP)`, `deleted_at (TIMESTAMP, nullable for soft delete)`
* `stores`:  
  `id (UUID, PK)`, `store_code (VARCHAR UNIQUE)`, `store_name (VARCHAR)`, `address (TEXT)`, `is_active (BOOL)`, `created_at (TIMESTAMP)`
* `user_store_assignments`:  
  `user_id (UUID, FK -> profiles.id)`, `store_id (UUID, FK -> stores.id)`, `assigned_at (TIMESTAMP)`, `is_active (BOOL)`  
  $\rightarrow$ **Composite PK** (`user_id`, `store_id`)
* `attendances`:  
  `id (UUID, PK)`, `user_id (UUID, FK -> profiles.id)`, `date (DATE)`, `status (enum: 'hadir' | 'off' | 'training')`, `check_in_time (TIMESTAMP)`, `latitude (NUMERIC(10, 8), NULLABLE)`, `longitude (NUMERIC(11, 8), NULLABLE)`, `created_at (TIMESTAMP)`  
  $\rightarrow$ **Constraint:** `UNIQUE (user_id, date)`
* `product_categories`:  
  `id (UUID, PK)`, `category_name (VARCHAR UNIQUE)`, `created_at (TIMESTAMP)`
* `products`:  
  `id (UUID, PK)`, `category_id (UUID, FK -> product_categories.id)`, `name (VARCHAR)`, `is_active (BOOL)`, `created_at (TIMESTAMP)`
* `product_variants`:  
  `id (UUID, PK)`, `product_id (UUID, FK -> products.id)`, `sku (VARCHAR UNIQUE)`, `variant_name (VARCHAR)`, `price (NUMERIC)`, `is_active (BOOL)`
* `daily_transactions`:  
  `id (UUID, PK)`, `user_id (UUID, FK -> profiles.id)`, `store_id (UUID, FK -> stores.id)`, `transaction_date (DATE)`, `total_omset (NUMERIC)`, `is_locked (BOOL, default false)`, `idempotency_key (TEXT, UNIQUE)`, `created_at (TIMESTAMP)`, `updated_at (TIMESTAMP)`  
  $\rightarrow$ **Constraint:** `UNIQUE (user_id, store_id, transaction_date)`
* `daily_transaction_items`:  
  `id (UUID, PK)`, `transaction_id (UUID, FK -> daily_transactions.id ON DELETE CASCADE)`, `variant_id (UUID, FK -> product_variants.id)`, `quantity (INT)`, `unit_price (NUMERIC)`  
  $\rightarrow$ **Constraint:** `UNIQUE (transaction_id, variant_id)`
* `sales_targets`:  
  `id (UUID, PK)`, `target_type (enum: 'user' | 'store')`, `user_id (UUID, FK, nullable)`, `store_id (UUID, FK, nullable)`, `month (INT)`, `year (INT)`, `target_nominal (NUMERIC)`, `created_at (TIMESTAMP)`  
  $\rightarrow$ **Constraint:** `UNIQUE (target_type, user_id, store_id, month, year)`
* `period_cutoffs`:  
  `id (UUID, PK)`, `year (INT)`, `month (INT)`, `cut_off_date (DATE)`, `is_closed (BOOL, default false)`, `closed_at (TIMESTAMP, nullable)`, `closed_by (UUID, FK -> profiles.id, nullable)`  
  $\rightarrow$ **Constraint:** `UNIQUE (year, month)`
* `app_configurations`:  
  `id (UUID, PK)`, `config_key (VARCHAR UNIQUE)`, `config_value (JSONB)`, `description (TEXT)`, `updated_at (TIMESTAMP)`, `updated_by (UUID, FK -> profiles.id)`  
  *(Menyimpan nomor kontak helpdesk IT, tautan bantuan, dan kalender libur nasional/cuti bersama).*

---

### 7. Endpoint Utama API (Go Gin)

| Method | Endpoint | Deskripsi | Hak Akses | Cache / Sync Strategy |
| :--- | :--- | :--- | :--- | :--- |
| **Autentikasi & Profil** | | | | |
| `GET` | `/api/v1/auth/me` | Ambil profil user & daftar toko penempatan aktif | Sales & Admin | Cache Redis (1 jam) |
| `PUT` | `/api/v1/auth/change-password` | Perbarui kata sandi user | Sales & Admin | Direct via Supabase Auth |
| **Absensi & Riwayat (Mobile)** | | | | |
| `POST` | `/api/v1/attendance/check-in` | Submit absensi harian beserta koordinat GPS | Sales | Invalidate attendance summary |
| `GET` | `/api/v1/attendance/history` | Riwayat absensi & ringkasan metrik (Hadir/Off/Training) | Sales | Direct query DB |
| **Transaksi & Sync (Mobile)** | | | | |
| `GET` | `/api/v1/products/active` | Ambil katalog master produk & varian aktif | Sales & Admin | Cache Redis (24 jam) + Local DB Cache |
| `POST` | `/api/v1/transactions/sell-out` | Simpan penjualan harian per toko (validasi harga master) | Sales | Mutex / ACID DB Tx + Idempotency Key |
| `POST` | `/api/v1/sync/outbox` | Batch sync antrean transaksi lokal (offline mode) | Sales | Batch ACID Tx + Conflict Check |
| `GET` | `/api/v1/dashboard/metrics` | Realisasi omset vs target bulanan | Sales & Admin | Cache Redis (15 menit) |
| **Modul Web Admin - Users & Stores** | | | | |
| `GET` | `/api/v1/admin/users` | List seluruh staf penjualan & status akun | Admin | Direct query DB |
| `POST` | `/api/v1/admin/users` | Tambah akun sales baru | Admin | Direct DB Tx |
| `PUT` | `/api/v1/admin/users/:id` | Ubah profil / status aktif / soft delete akun | Admin | Direct DB Tx |
| `GET` | `/api/v1/admin/stores` | List master toko & alamat | Admin | Cache Redis (1 jam) |
| `POST` | `/api/v1/admin/assign-stores` | Plotting alokasi multi-toko per user | Admin | Invalidate user store Redis cache |
| **Modul Web Admin - Produk, Target & Laporan** | | | | |
| `POST` | `/api/v1/admin/products` | CRUD master produk, kategori & varian | Admin | Invalidate products Redis cache |
| `POST` | `/api/v1/admin/targets` | Penetapan target omset bulanan (user/store) | Admin | Invalidate target Redis cache |
| `GET` | `/api/v1/admin/reports/consolidated` | Rekapitulasi laporan omset per toko/cabang | Admin | Direct query aggregation |
| **Modul Web Admin - Master Config & Cut-off** | | | | |
| `GET` | `/api/v1/config/public` | Ambil konfigurasi publik (helpdesk IT, libur) | Public/Auth | Cache Redis (12 jam) |
| `GET` | `/api/v1/admin/configs` | Ambil seluruh konfigurasi master aplikasi | Admin | Direct query DB |
| `PUT` | `/api/v1/admin/configs` | Simpan perubahan parameter bantuan/helpdesk | Admin | Invalidate config Redis cache |
| `POST` | `/api/v1/admin/cut-offs` | Konfigurasi jadwal & kunci cut-off buku | Admin | Invalidate cut-off & tx state |

---

### 8. Kebutuhan Non-Fungsional (NFR), Idempotency & Standar Keamanan

* **Performa & Latensi API:**  
  * Waktu respon rata-rata API $\le 1.5$ detik pada jaringan seluler 4G, dengan batas toleransi maksimal 2.0 detik untuk transaksi *batch synchronization*.
  * Payload transaksi dioptimalkan $\le 50$ KB per permintaan.
* **Keamanan & Standar Autentikasi:**  
  * Seluruh komunikasi wajib menggunakan enkripsi TLS 1.3 / HTTPS.
  * Hashing kata sandi dikelola via Supabase Auth menggunakan algoritma standar industri (bcrypt/Argon2 dengan salt).
  * Token JWT disimpan pada *Secure Storage* perangkat (*Android Keystore* dan *iOS Keychain*).
* **Idempotensi & Konkurensi Database:**  
  * Setiap request pengiriman data transaksi harian wajib menyertakan header `X-Idempotency-Key` (UUIDv4). Backend menyimpan key ini di Redis (TTL 24 jam) dan kolom `daily_transactions.idempotency_key` untuk menjamin request yang terkirim berulang kali tidak menduplikasi nilai omset.
  * Operasi kalkulasi omset menggunakan isolasi transaksi ACID database guna mencegah *race condition* dan konflik data concurrent.