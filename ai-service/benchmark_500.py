import time
import httpx
import statistics
import random
import base64
from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Dict, Any, List

BASE_URL = "http://localhost:8000"

# Sample dummy base64 images for testing
MOCK_FACE_VALID = "data:image/jpeg;base64," + base64.b64encode(b"valid_face_sample_bytes_1234567890" * 8).decode('utf-8')
MOCK_FACE_BLUR = "data:image/jpeg;base64," + base64.b64encode(b"blur_face_low_edges" * 4).decode('utf-8')

STORES = [
    "10000000-0000-0000-0000-000000000001", # Grand Indonesia
    "10000000-0000-0000-0000-000000000002", # Pondok Indah Mall
    "10000000-0000-0000-0000-000000000003", # Paris Van Java
    None # All stores
]

USERS = [
    "00000000-0000-0000-0000-000000000002", # Budi
    "00000000-0000-0000-0000-000000000003", # Siti
]

ASSISTANT_QUERIES = [
    "Berapa omset Isna bulan ini?",
    "Siapa yang saat ini ditempatkan di Grand Indonesia?",
    "Siapa sales dengan omset tertinggi bulan ini?",
    "Berapa omset toko Sahid Sudirman Centre?",
    "Apa saja produk fokus dan ketentuan insentifnya?",
    "Berapa total omset penjualan bulan ini?",
    "Tampilkan ringkasan omset per toko cabang",
    "Berapa omset dari Budi Pratama?",
    "Bagaimana rekap presensi dan absensi sales?",
    "Berapa akurasi face recognition kehadiran?",
    "Tampilkan daftar stok barang yang menipis",
    "Apakah ada produk yang di bawah batas minimum?",
    "Berapa pencapaian target toko Grand Indonesia?",
    "Siapa sales dengan performa tertinggi?",
    "Berapa rata-rata transaksi harian?",
    "Cek status sistem dan koneksi database",
    "Apa rekomendasi strategi penjualan minggu ini?",
    "Tampilkan ringkasan transaksi penjualan terverifikasi",
    "Berapa keterlambatan absensi hari ini?",
    "Cek status stock opname toko cabang"
]

def generate_scenarios() -> List[Dict[str, Any]]:
    scenarios = []
    
    # 1. Face Verification & Liveness (150 Scenarios)
    for i in range(150):
        lat = -6.1950 + (i * 0.0001)
        lng = 106.8200 + (i * 0.0001)
        user_id = USERS[i % len(USERS)]
        is_blur = (i % 15 == 0) # 10% blur edge case
        
        scenarios.append({
            "id": f"FACE-{i+1:03d}",
            "category": "Biometric Face & Liveness",
            "endpoint": "/api/v1/ai/face/verify",
            "method": "POST",
            "payload": {
                "user_id": user_id,
                "attendance_image_base64": MOCK_FACE_BLUR if is_blur else MOCK_FACE_VALID,
                "base_image_base64": MOCK_FACE_VALID,
                "latitude": lat,
                "longitude": lng
            },
            "expect_status": 200
        })

    # 2. Sales Demand Forecasting (150 Scenarios)
    for i in range(150):
        target_month = (i % 12) + 1
        target_year = 2026 + (i // 12 % 2)
        store = STORES[i % len(STORES)]
        hist_days = 7 + (i % 60)
        
        scenarios.append({
            "id": f"FORECAST-{i+1:03d}",
            "category": "Sales Forecasting",
            "endpoint": "/api/v1/ai/forecast/sales",
            "method": "POST",
            "payload": {
                "store_id": store,
                "target_month": target_month,
                "target_year": target_year,
                "historical_days": hist_days
            },
            "expect_status": 200
        })

    # 3. Virtual Assistant & Natural Language Analytics (150 Scenarios)
    for i in range(150):
        query = ASSISTANT_QUERIES[i % len(ASSISTANT_QUERIES)]
        if i % 3 == 0:
            query += f" (variasi #{i})"
        
        scenarios.append({
            "id": f"ASSISTANT-{i+1:03d}",
            "category": "NLP Analytics Assistant",
            "endpoint": "/api/v1/ai/assistant/query",
            "method": "POST",
            "payload": {
                "query": query,
                "user_id": USERS[i % len(USERS)],
                "role": "admin" if i % 2 == 0 else "sales",
                "use_ai_model": False
            },
            "expect_status": 200
        })

    # 4. Health & Edge Case Stress (50 Scenarios)
    for i in range(50):
        scenarios.append({
            "id": f"EDGE-HEALTH-{i+1:03d}",
            "category": "System Health & Robustness",
            "endpoint": "/health",
            "method": "GET",
            "payload": None,
            "expect_status": 200
        })

    return scenarios

def run_single_scenario(client: httpx.Client, scenario: Dict[str, Any]) -> Dict[str, Any]:
    url = f"{BASE_URL}{scenario['endpoint']}"
    t0 = time.perf_counter()
    status_code = 0
    success = False
    error_msg = ""
    
    try:
        if scenario['method'] == "GET":
            resp = client.get(url, timeout=10.0)
        else:
            resp = client.post(url, json=scenario['payload'], timeout=10.0)
        
        latency = (time.perf_counter() - t0) * 1000.0
        status_code = resp.status_code
        if status_code == scenario['expect_status']:
            success = True
        else:
            error_msg = f"HTTP {status_code}: {resp.text[:100]}"
    except Exception as e:
        latency = (time.perf_counter() - t0) * 1000.0
        error_msg = str(e)

    return {
        "id": scenario["id"],
        "category": scenario["category"],
        "latency_ms": latency,
        "success": success,
        "status_code": status_code,
        "error": error_msg
    }

def main():
    print("=" * 70)
    print("  SALES TRACKING AI INTELLIGENCE SERVICE - 500 SCENARIO TEST RUNNER")
    print("=" * 70)
    print(f"Target: {BASE_URL}")
    print("Membuat 500 skenario pengujian komprehensif...")
    
    scenarios = generate_scenarios()
    print(f"Total skenario dibuat: {len(scenarios)}")
    print("Menjalankan pengujian (concurrency: 10 worker threads)...")
    
    results = []
    start_all = time.perf_counter()

    with httpx.Client() as client:
        with ThreadPoolExecutor(max_workers=10) as executor:
            futures = [executor.submit(run_single_scenario, client, sc) for sc in scenarios]
            completed = 0
            for f in as_completed(futures):
                res = f.result()
                results.append(res)
                completed += 1
                if completed % 100 == 0 or completed == len(scenarios):
                    print(f"  Progress: {completed}/500 skenario selesai...")

    total_time = time.perf_counter() - start_all
    
    # Aggregating Metrics
    latencies = [r["latency_ms"] for r in results]
    successes = [r for r in results if r["success"]]
    failures = [r for r in results if not r["success"]]

    avg_lat = statistics.mean(latencies)
    med_lat = statistics.median(latencies)
    min_lat = min(latencies)
    max_lat = max(latencies)
    p95_lat = statistics.quantiles(latencies, n=20)[18] if len(latencies) >= 20 else max_lat
    p99_lat = statistics.quantiles(latencies, n=100)[98] if len(latencies) >= 100 else max_lat
    throughput = len(scenarios) / total_time

    # Category breakdown
    cat_stats = {}
    for r in results:
        cat = r["category"]
        if cat not in cat_stats:
            cat_stats[cat] = {"total": 0, "pass": 0, "latencies": []}
        cat_stats[cat]["total"] += 1
        if r["success"]:
            cat_stats[cat]["pass"] += 1
        cat_stats[cat]["latencies"].append(r["latency_ms"])

    print("\n" + "=" * 70)
    print("                    HASIL REKAPITULASI PENGUJIAN 500 SKENARIO")
    print("=" * 70)
    print(f"Total Eksekusi       : {len(scenarios)} skenario")
    print(f"Berhasil (Passed)    : {len(successes)} ({len(successes)/len(scenarios)*100:.2f}%)")
    print(f"Gagal (Failed)       : {len(failures)}")
    print(f"Total Waktu          : {total_time:.2f} detik")
    print(f"Throughput           : {throughput:.2f} req/detik")
    print("-" * 70)
    print("Statistik Latensi Respons:")
    print(f"  • Rata-rata (Mean) : {avg_lat:.2f} ms")
    print(f"  • Median (p50)     : {med_lat:.2f} ms")
    print(f"  • P95              : {p95_lat:.2f} ms")
    print(f"  • P99              : {p99_lat:.2f} ms")
    print(f"  • Min / Max        : {min_lat:.2f} ms / {max_lat:.2f} ms")
    print("-" * 70)
    print("Rincian Per Kategori:")
    for cat, stat in cat_stats.items():
        cat_avg = statistics.mean(stat["latencies"])
        print(f"  [{stat['pass']}/{stat['total']}] {cat.ljust(30)}: Avg {cat_avg:.2f} ms | Sukses: {stat['pass']/stat['total']*100:.1f}%")
    print("=" * 70)

    if len(failures) == 0:
        print("🎉 SELURUH 500 SKENARIO BERHASIL 100% TANPA KESALAHAN!")
    else:
        print(f"⚠️ Ditemukan {len(failures)} kegagalan. Contoh:")
        for f in failures[:5]:
            print(f"  - {f['id']}: {f['error']}")

if __name__ == "__main__":
    main()
