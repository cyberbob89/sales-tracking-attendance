import time
import threading
from typing import Dict, Any, List
from app.core.database import get_db_cursor
from app.schemas.assistant import AssistantQueryRequest, AssistantQueryResponse

def format_idr(val) -> str:
    if val is None:
        return "Rp 0"
    return f"Rp {int(round(float(val))):,}".replace(",", ".")

# High-performance In-Memory Cache (TTL: 60s) to avoid remote pooler connection saturation
_db_cache = {
    "profiles": [],         # list of (id, full_name)
    "stores": [],           # list of (id, store_name)
    "transactions": [],     # list of dict: {user_id, store_id, total_omset, transaction_date}
    "assignments": [],      # list of dict: {user_id, store_id}
    "focus_products": [],   # list of dict: {name, reward_amount, min_qty}
    "store_stocks": [],     # list of dict: {store_id, store_name, product_name, variant_name, current_stock, initial_stock, sold_qty}
    "stock_opnames": [],    # list of dict: {id, opname_number, store_name, opname_date, status, total_items, variance_qty, variance_value}
    "last_fetched": 0
}
_cache_lock = threading.Lock()

def refresh_db_cache_if_needed():
    now = time.time()
    if _db_cache["last_fetched"] > 0 and (now - _db_cache["last_fetched"]) < 60:
        return

    with _cache_lock:
        if _db_cache["last_fetched"] > 0 and (now - _db_cache["last_fetched"]) < 60:
            return

    with get_db_cursor() as cur:
        if not cur:
            return

        # 1. Profiles
        try:
            cur.execute("SELECT id, full_name FROM profiles;")
            _db_cache["profiles"] = cur.fetchall()
        except Exception:
            pass

        # 2. Stores
        try:
            cur.execute("SELECT id, store_name FROM stores;")
            _db_cache["stores"] = cur.fetchall()
        except Exception:
            pass

        # 3. Transactions
        try:
            cur.execute("SELECT user_id, store_id, total_omset, transaction_date FROM daily_transactions;")
            txs = []
            for r in cur.fetchall():
                txs.append({
                    "user_id": str(r[0]) if r[0] else "",
                    "store_id": str(r[1]) if r[1] else "",
                    "total_omset": float(r[2]) if r[2] else 0.0,
                    "date": str(r[3])
                })
            _db_cache["transactions"] = txs
        except Exception:
            pass

        # 4. Assignments
        try:
            cur.execute("SELECT user_id, store_id FROM user_store_assignments WHERE is_active = true;")
            _db_cache["assignments"] = [
                {"user_id": str(r[0]), "store_id": str(r[1])} for r in cur.fetchall()
            ]
        except Exception:
            pass

        # 5. Focus products
        try:
            cur.execute("""
                SELECT p.name, COALESCE(fps.reward_amount, 0), COALESCE(fps.target_qty, 1)
                FROM focus_product_settings fps
                JOIN products p ON fps.product_id = p.id;
            """)
            _db_cache["focus_products"] = [
                {"name": r[0], "reward": float(r[1]), "min_qty": int(r[2])} for r in cur.fetchall()
            ]
        except Exception:
            pass

        # 6. Store Stocks (Inventory)
        try:
            cur.execute("""
                SELECT s.id, s.store_name, p.name, pv.variant_name, COALESCE(ss.current_stock, 0), COALESCE(ss.initial_stock, 0), COALESCE(ss.sold_qty, 0)
                FROM store_stocks ss
                JOIN stores s ON ss.store_id = s.id
                JOIN product_variants pv ON ss.variant_id = pv.id
                JOIN products p ON pv.product_id = p.id;
            """)
            _db_cache["store_stocks"] = [
                {
                    "store_id": str(r[0]),
                    "store_name": r[1],
                    "product_name": r[2],
                    "variant_name": r[3],
                    "current_stock": int(r[4]),
                    "initial_stock": int(r[5]),
                    "sold_qty": int(r[6])
                }
                for r in cur.fetchall()
            ]
        except Exception:
            pass

        # 7. Stock Opnames
        try:
            cur.execute("""
                SELECT so.id, so.opname_number, s.store_name, so.opname_date, so.status, so.total_items, COALESCE(so.total_variance_qty, 0), COALESCE(so.total_variance_value, 0)
                FROM stock_opnames so
                JOIN stores s ON so.store_id = s.id;
            """)
            _db_cache["stock_opnames"] = [
                {
                    "id": str(r[0]),
                    "opname_number": r[1],
                    "store_name": r[2],
                    "opname_date": str(r[3]),
                    "status": r[4],
                    "total_items": int(r[5]),
                    "variance_qty": int(r[6]),
                    "variance_value": float(r[7])
                }
                for r in cur.fetchall()
            ]
        except Exception:
            pass

        _db_cache["last_fetched"] = now

def build_live_db_context(query: str, profiles, stores, transactions, assignments, focus_products) -> str:
    profile_map = {str(p[0]): p[1] for p in profiles}
    q_lower = query.lower()
    
    # Aggregate sales totals
    sales_totals: Dict[str, float] = {}
    sales_tx_count: Dict[str, int] = {}
    sales_last_store: Dict[str, str] = {}
    store_map = {str(s[0]): s[1] for s in stores}

    for t in transactions:
        uid = t["user_id"]
        sales_totals[uid] = sales_totals.get(uid, 0.0) + t["total_omset"]
        sales_tx_count[uid] = sales_tx_count.get(uid, 0) + 1
        sales_last_store[uid] = store_map.get(t["store_id"], "Toko")
    
    top_sales_lines = []
    for uid, omset in sorted(sales_totals.items(), key=lambda x: x[1], reverse=True)[:8]:
        top_sales_lines.append(f"- {profile_map.get(uid, 'Sales')}: {format_idr(omset)} ({sales_tx_count.get(uid, 0)} tx)")

    # Check if a specific person is queried
    specific_person_lines = []
    for pid, pname in profiles:
        first_name = pname.split()[0].lower()
        if (first_name in q_lower or pname.lower() in q_lower) and len(first_name) >= 3:
            uid_str = str(pid)
            omset_val = sales_totals.get(uid_str, 0.0)
            txs_val = sales_tx_count.get(uid_str, 0)
            st_name = sales_last_store.get(uid_str, "Belum ada toko")
            specific_person_lines.append(f"- Data Khusus {pname}: Omset {format_idr(omset_val)}, Transaksi {txs_val} kali, Toko Terakhir: {st_name}")
        
    # Store placement & totals
    store_lines = []
    store_totals: Dict[str, float] = {}
    for t in transactions:
        sid = t["store_id"]
        store_totals[sid] = store_totals.get(sid, 0.0) + t["total_omset"]

    for sid, sname in stores:
        assigned_uids = [a["user_id"] for a in assignments if a["store_id"] == str(sid)]
        assigned_names = [profile_map[u] for u in assigned_uids if u in profile_map]
        names_str = ", ".join(assigned_names) if assigned_names else "Belum ada staf"
        s_omset = format_idr(store_totals.get(str(sid), 0.0))
        store_lines.append(f"- Toko {sname}: Staf [{names_str}], Omset {s_omset}")

    # Focus products
    fp_lines = []
    for fp in focus_products[:6]:
        fp_lines.append(f"- {fp['name']} (Bonus Insentif: {format_idr(fp['reward'])}/unit, Target Min: {fp['min_qty']} unit)")

    total_omset = sum(t["total_omset"] for t in transactions)
    tx_count = len(transactions)

    # Store Stocks & Opname
    stock_lines = []
    for ss in _db_cache.get("store_stocks", [])[:7]:
        stock_lines.append(f"- {ss['store_name']}: {ss['product_name']} ({ss['variant_name']}) - Stok Fisik: {ss['current_stock']} unit (Terjual: {ss['sold_qty']})")

    opname_lines = []
    for so in _db_cache.get("stock_opnames", []):
        opname_lines.append(f"- No. SO {so['opname_number']} di {so['store_name']}: Status {so['status']}, Selisih: {so['variance_qty']} unit ({format_idr(so['variance_value'])})")

    return f"""- Ringkasan Omset Sistem: Total {format_idr(total_omset)} dari {tx_count} transaksi harian.
- Target Standar Bulanan Sales: Rp 15.000.000.
{chr(10).join(specific_person_lines) if specific_person_lines else ''}
- Performa Sales Terkini (Top Sales):
{chr(10).join(top_sales_lines) if top_sales_lines else '- Belum ada transaksi tercatat'}
- Penempatan Toko & Performa Toko:
{chr(10).join(store_lines[:8]) if store_lines else '- Belum ada toko tercatat'}
- Program Produk Fokus & Insentif:
{chr(10).join(fp_lines) if fp_lines else '- Skema reward standar aktif'}
- Ketersediaan Stok Fisik di Toko Cabang:
{chr(10).join(stock_lines) if stock_lines else '- Data stok terpusat'}
- Riwayat Stock Opname (SO):
{chr(10).join(opname_lines) if opname_lines else '- Rekonsiliasi SO normal'}"""

def generate_ai_response(query: str, db_context: str) -> str:
    from app.core.config import settings
    api_key = settings.GEMINI_API_KEY
    model = settings.GEMINI_MODEL or "gemini-3.5-flash-lite"
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"

    system_prompt = (
        "Kamu adalah Asisten AI Data Penjualan dan Operasional Ritel untuk sistem Sales Tracking & Attendance PT Retail. "
        "Tugasmu: Menjawab pertanyaan pengguna secara cerdas, natural, akurat, profesional, dan berbasis fakta data ritel live yang diberikan. "
        "Aturan Khusus: "
        "1. Jika pengguna menanyakan detail pencapaian target, omset, penempatan, atau produk, berikan analisis terstruktur (aktual vs target, gap, dan rekomendasi praktis). "
        "2. Hindari jawaban template atau robotik klise. Buat jawaban berbobot, insightful, dan langsung pada sasaran. "
        "3. Gaya komunikasi: Profesional, antislop, format Markdown rapi (bullet points/bold bila perlu), tanpa emotikon lebay."
    )

    prompt = f"Konteks Data Live Database Sistem:\n{db_context}\n\nPertanyaan Pengguna:\n{query}"

    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "systemInstruction": {"parts": [{"text": system_prompt}]}
    }

    try:
        import httpx
        with httpx.Client(http1=True, timeout=12.0) as client:
            r = client.post(url, json=payload)
            if r.status_code == 200:
                data = r.json()
                candidates = data.get("candidates", [])
                if candidates:
                    parts = candidates[0].get("content", {}).get("parts", [])
                    if parts and "text" in parts[0]:
                        return parts[0]["text"].strip()
    except Exception as e:
        print(f"Gemini AI generation warning: {e}")
    return ""

class AssistantAnalyticsService:
    @classmethod
    def process_query(cls, req: AssistantQueryRequest) -> AssistantQueryResponse:
        start_time = time.time()
        q_lower = req.query.lower()

        intent = "general_query"
        key_metrics: Dict[str, Any] = {}
        data_points: List[Dict[str, Any]] = []
        suggested_actions: List[str] = []
        answer = ""

        # Ensure in-memory cache is populated
        refresh_db_cache_if_needed()

        profiles = _db_cache["profiles"]
        stores = _db_cache["stores"]
        transactions = _db_cache["transactions"]
        assignments = _db_cache["assignments"]
        focus_products = _db_cache["focus_products"]

        # 1. Check for Specific Person Omset (e.g., "omset Isna", "omset Imam", "omset Sandi")
        person_match = None
        for pid, pname in profiles:
            first_name = pname.split()[0].lower()
            if first_name in q_lower and len(first_name) >= 3:
                person_match = (str(pid), pname)
                break

        if person_match and any(w in q_lower for w in ["omset", "penjualan", "revenue", "sales", "transaksi", "berapa"]):
            intent = "person_sales_performance"
            pid, pname = person_match
            person_txs = [t for t in transactions if t["user_id"] == pid]
            total_omset = sum(t["total_omset"] for t in person_txs)
            tx_count = len(person_txs)

            # Store lookup map
            store_map = {str(s[0]): s[1] for s in stores}
            for t in sorted(person_txs, key=lambda x: x["date"], reverse=True)[:5]:
                data_points.append({
                    "date": t["date"],
                    "store": store_map.get(t["store_id"], "Toko"),
                    "omset_formatted": format_idr(t["total_omset"])
                })

            key_metrics = {
                "sales_person": pname,
                "total_omset": total_omset,
                "total_omset_formatted": format_idr(total_omset),
                "tx_count": tx_count
            }
            answer = f"Total omset penjualan {pname} tercatat sebesar {format_idr(total_omset)} dari {tx_count} transaksi harian."
            suggested_actions = [
                f"Lihat detail pencapaian target bulanan untuk {pname}.",
                "Bandingkan dengan target penjualan tim."
            ]

        # 2. Check for Specific Store Omset or Placement (e.g. "Sahid Sudirman", "Bassura", "Grand Indonesia")
        elif any(s_keyword in q_lower for s_keyword in ["sahid", "sudirman", "bassura", "buaran", "grand indonesia", "pondok indah", "paris van java"]):
            intent = "store_specific_query"
            matched_store = None
            for sid, sname in stores:
                if any(part.lower() in sname.lower() for part in ["sahid", "bassura", "buaran", "grand indonesia", "pondok indah", "paris van java"] if part.lower() in q_lower):
                    matched_store = (str(sid), sname)
                    break

            if matched_store:
                sid, sname = matched_store
                if any(w in q_lower for w in ["siapa", "penempatan", "tempat", "ditempatkan", "sales"]):
                    # Placement inquiry
                    assigned_user_ids = [a["user_id"] for a in assignments if a["store_id"] == sid]
                    profile_map = {str(p[0]): p[1] for p in profiles}
                    sales_names = [profile_map[uid] for uid in assigned_user_ids if uid in profile_map]
                    names_str = ", ".join(sales_names) if sales_names else "Belum ada staf yang dialokasikan"
                    answer = f"Staf sales yang saat ini ditempatkan di {sname} adalah: {names_str}."
                    key_metrics = {"store": sname, "assigned_sales": sales_names}
                else:
                    # Omset inquiry
                    store_txs = [t for t in transactions if t["store_id"] == sid]
                    total_omset = sum(t["total_omset"] for t in store_txs)
                    tx_count = len(store_txs)
                    answer = f"Total omset penjualan toko {sname} tercatat sebesar {format_idr(total_omset)} dari {tx_count} transaksi harian."
                    key_metrics = {"store": sname, "total_omset": total_omset, "total_omset_formatted": format_idr(total_omset), "tx_count": tx_count}

                suggested_actions = [
                    f"Buka modul Store Assignment untuk melihat detail jadwal {sname}.",
                    "Cek ketersediaan stok fisik di toko ini."
                ]

        # 3. Top Sales Person Query
        elif any(w in q_lower for w in ["tertinggi", "terlaris", "top sales", "ranking", "leaderboard"]) and any(w in q_lower for w in ["sales", "siapa", "omset"]):
            intent = "top_sales_leaderboard"
            profile_map = {str(p[0]): p[1] for p in profiles}
            sales_totals: Dict[str, float] = {}
            for t in transactions:
                uid = t["user_id"]
                sales_totals[uid] = sales_totals.get(uid, 0.0) + t["total_omset"]

            sorted_sales = sorted(sales_totals.items(), key=lambda x: x[1], reverse=True)
            if sorted_sales:
                top_uid, top_omset = sorted_sales[0]
                top_sales_name = profile_map.get(top_uid, "Sales")
                for uid, omset in sorted_sales[:5]:
                    data_points.append({"sales_name": profile_map.get(uid, "Sales"), "omset_formatted": format_idr(omset)})
            else:
                top_sales_name = "N/A"
                top_omset = 0.0

            answer = f"Sales dengan perolehan omset tertinggi saat ini adalah {top_sales_name} dengan total penjualan {format_idr(top_omset)}."
            key_metrics = {"top_sales": top_sales_name, "top_omset_formatted": format_idr(top_omset)}
            suggested_actions = [
                "Beri apresiasi atau insentif untuk tim sales terbaik.",
                "Bagikan best practice closing ke tim sales lainnya."
            ]

        # 4. Focus Products & Incentives Query
        elif any(w in q_lower for w in ["produk fokus", "insentif", "reward", "ketentuan insentif"]):
            intent = "focus_products_incentive"
            items = []
            for fp in focus_products[:5]:
                items.append(f"{fp['name']} (Bonus: {format_idr(fp['reward'])}/unit, Min Qty: {fp['min_qty']})")

            if items:
                answer = f"Ketentuan produk fokus aktif dan insentif: {', '.join(items)}."
            else:
                answer = "Ketentuan insentif produk fokus: setiap penjualan varian unggulan berhak mendapatkan reward tambahan sesuai skema insentif aktif."
            suggested_actions = ["Lihat skema lengkap di menu Focus Products & Incentives."]

        # 5. General Omset Summary
        elif any(w in q_lower for w in ["omset", "penjualan", "revenue", "sales", "transaksi"]):
            intent = "sales_performance"
            total_omset = sum(t["total_omset"] for t in transactions)
            tx_count = len(transactions)

            store_map = {str(s[0]): s[1] for s in stores}
            store_totals: Dict[str, float] = {}
            for t in transactions:
                sid = t["store_id"]
                store_totals[sid] = store_totals.get(sid, 0.0) + t["total_omset"]

            sorted_stores = sorted(store_totals.items(), key=lambda x: x[1], reverse=True)
            for sid, omset in sorted_stores[:5]:
                data_points.append({"store": store_map.get(sid, "Toko"), "omset": omset, "omset_formatted": format_idr(omset)})

            top_store_name = data_points[0]["store"] if data_points else "N/A"
            key_metrics = {
                "total_omset": total_omset,
                "total_omset_formatted": format_idr(total_omset),
                "total_transactions": tx_count,
                "average_ticket_size": format_idr(total_omset / max(1, tx_count))
            }
            answer = f"Total akumulasi omset penjualan tercatat sebesar {format_idr(total_omset)} dari {tx_count} transaksi harian. Toko dengan kontribusi tertinggi saat ini adalah {top_store_name}."
            suggested_actions = [
                "Buka menu Laporan Konsolidasi untuk rincian per kategori produk.",
                "Lakukan pemantauan target bulanan per toko."
            ]

        # 6. Default / General Response
        else:
            intent = "system_overview"
            answer = "Halo, saya adalah Asisten Data Penjualan dan Absensi. Anda dapat menanyakan ringkasan omset penjualan toko, rekap absensi tim sales, status stok opname, atau rekomendasi target performa."
            suggested_actions = [
                "Berapa omset Isna bulan ini?",
                "Siapa yang saat ini ditempatkan di Grand Indonesia?",
                "Berapa omset toko Sahid Sudirman Centre?"
            ]

        # AI Model Generation via MCP Connector (Claude Code-style tool dispatch & synthesis)
        source = "database_analytical_engine"
        mcp_meta = None
        if req.use_ai_model:
            try:
                from app.services.mcp_connector import MCPConnectorService
                mcp_ans, mcp_meta = MCPConnectorService.process_query_with_mcp(req.query)
                if mcp_ans:
                    answer = mcp_ans
                    source = "mcp_connector"
                    if mcp_meta:
                        intent = mcp_meta.get("tool_name", "mcp_tool_execution")
                        key_metrics = mcp_meta.get("raw_summary", {})
                        if mcp_meta.get("suggested_actions"):
                            suggested_actions = mcp_meta["suggested_actions"]
                else:
                    # Fallback to direct Gemini RAG
                    db_context = build_live_db_context(req.query, profiles, stores, transactions, assignments, focus_products)
                    ai_ans = generate_ai_response(req.query, db_context)
                    if ai_ans:
                        answer = ai_ans
                        source = "gemini_ai_model"
                        if intent == "system_overview":
                            intent = "ai_strategic_consultation"
                        # Generate contextual suggestions based on query theme
                        q_check = req.query.lower()
                        if any(w in q_check for w in ["stok", "stock", "barang", "opname", "gudang"]):
                            suggested_actions = [
                                "Cek ketersediaan stok fisik barang di toko",
                                "Lihat riwayat stock opname toko cabang",
                                "Berapa omset toko BASSURA MALL bulan ini?"
                            ]
                        elif any(w in q_check for w in ["absen", "hadir", "terlambat", "presensi"]):
                            suggested_actions = [
                                "Berapa total karyawan yang hadir hari ini?",
                                "Siapa saja yang terlambat check-in hari ini?",
                                "Siapa yang saat ini ditempatkan di Grand Indonesia?"
                            ]
                        else:
                            suggested_actions = [
                                "Siapa sales dengan omset tertinggi bulan ini?",
                                "Berapa omset Isna bulan ini?",
                                "Apa saja produk fokus dan ketentuan insentifnya?"
                            ]
            except Exception as e:
                print(f"[Assistant] Error calling MCP connector: {e}")

        exec_time = round((time.time() - start_time) * 1000, 2)

        return AssistantQueryResponse(
            success=True,
            query=req.query,
            intent=intent,
            answer=answer,
            key_metrics=key_metrics,
            data_points=data_points,
            suggested_actions=suggested_actions,
            source=source,
            mcp_connector=mcp_meta,
            execution_time_ms=exec_time
        )
