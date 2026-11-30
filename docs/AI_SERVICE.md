# Python AI Intelligence Microservice Documentation

> **Layanan Microservice AI Terpadu (Verifikasi Wajah Biometrik, Deteksi Liveness Absensi, Prediksi Target & Omset Penjualan, serta Asisten Analitik Berbasis Bahasa Alami)**

---

## 1. Arsitektur & Teknologi

* **Direktori:** `ai-service/`
* **Framework:** FastAPI (Python 3.12)
* **Port Standar:** `8000`
* **Machine Learning & Komputasi:** Scikit-Learn, NumPy, Pandas, Pillow
* **Integrasi Database:** PostgreSQL Pool (`psycopg2-binary`) langsung ke database `salestracking`

---

## 2. Daftar Endpoint Utama

### A. Health & Status
* **`GET /health`**
  Memeriksa status kesehatan engine AI dan daftar kapabilitas yang aktif.
  ```json
  {
    "status": "healthy",
    "service": "Sales Tracking AI Intelligence Service",
    "capabilities": [
      "biometric_face_verification",
      "anti_spoofing_liveness",
      "sales_demand_forecasting",
      "business_intelligence_nlp"
    ]
  }
  ```

### B. Biometrik Wajah & Liveness Check (Presensi Sales)
* **`POST /api/v1/ai/face/verify`**
  Memverifikasi kesesuaian wajah karyawan dan mendeteksi anti-spoofing (foto layar/kertas).
  * **Payload Request:**
    ```json
    {
      "user_id": "00000000-0000-0000-0000-000000000002",
      "attendance_image_base64": "<base64_string>",
      "base_image_base64": "<base64_string>",
      "latitude": -6.1950,
      "longitude": 106.8200
    }
    ```
  * **Response:**
    ```json
    {
      "success": true,
      "is_face_matched": true,
      "face_similarity_score": 96.5,
      "is_liveness_verified": true,
      "liveness_metrics": {
        "is_live": true,
        "liveness_score": 86.2,
        "blur_score": 98.4,
        "illumination_score": 74.0,
        "spoof_detected": false
      },
      "verification_status": "VERIFIED",
      "confidence_level": "HIGH"
    }
    ```

### C. Prediksi Omset & Target Penjualan (Forecasting)
* **`POST /api/v1/ai/forecast/sales`**
  Memproyeksikan target dan tren omset 30 hari ke depan berdasarkan histori transaksi harian.
  * **Payload Request:**
    ```json
    {
      "store_id": "10000000-0000-0000-0000-000000000001",
      "target_month": 12,
      "target_year": 2026,
      "historical_days": 30
    }
    ```

### D. Asisten Bisnis & Analitik NLP
* **`POST /api/v1/ai/assistant/query`**
  Menjawab pertanyaan operasional dalam bahasa alami Indonesia dengan data real-time database.
  * **Payload Request:**
    ```json
    {
      "query": "Berapa total omset penjualan toko saat ini?",
      "role": "admin"
    }
    ```

---

## 3. Hasil Pengujian Benchmark 500 Skenario

Pengujian otomatis dijalankan menggunakan script `ai-service/benchmark_500.py` dengan 10 thread paralel:

| Metrik | Hasil Uji |
|:---|:---|
| **Total Skenario Diuji** | **500 Skenario** |
| **Tingkat Keberhasilan (Pass Rate)** | **100.00% (500/500 Sukses)** |
| **Total Waktu Eksekusi** | **1.68 detik** |
| **Throughput Rata-rata** | **298.49 Request / Detik** |
| **Rata-rata Latensi (Mean)** | **32.77 ms** |
| **P95 Latensi** | **71.64 ms** |
| **Biometric Face & Liveness** | 150/150 Pass (Avg 12.77 ms) |
| **Sales Forecasting** | 150/150 Pass (Avg 61.05 ms) |
| **NLP Analytics Assistant** | 150/150 Pass (Avg 34.35 ms) |
| **System Health & Robustness** | 50/50 Pass (Avg 3.16 ms) |
