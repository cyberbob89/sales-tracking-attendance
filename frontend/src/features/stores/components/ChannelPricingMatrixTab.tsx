import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  DollarSign, 
  Search, 
  Save, 
  RefreshCw, 
  CheckCircle2, 
  AlertCircle, 
  X, 
  Layers, 
  Sparkles, 
  Tag, 
  RotateCcw,
  Loader2,
  TrendingUp,
  Percent
} from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { formatNominalInput, parseNominalInput } from '../../../lib/formatters';

interface RetailChannelOption {
  id: string;
  channel_code: string;
  channel_name: string;
}

interface VariantPriceRow {
  variant_id: string;
  product_name: string;
  brand: string;
  sku: string;
  variant_name: string;
  master_price: number;
  channel_price: number | null; // null if following master
  custom_price_input: string;  // formatted string in input
  has_custom_price: boolean;
}

interface ChannelPricingMatrixTabProps {
  initialChannelId?: string;
}

export const ChannelPricingMatrixTab: React.FC<ChannelPricingMatrixTabProps> = ({ initialChannelId }) => {
  const [channels, setChannels] = useState<RetailChannelOption[]>([]);
  const [selectedChannelId, setSelectedChannelId] = useState<string>(initialChannelId || '');
  const [variantRows, setVariantRows] = useState<VariantPriceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [brandFilter, setBrandFilter] = useState('ALL');

  // Messages
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Load Channels
  useEffect(() => {
    const fetchChannels = async () => {
      try {
        const { data } = await supabase
          .from('retail_channels')
          .select('id, channel_code, channel_name')
          .eq('is_active', true)
          .order('channel_name', { ascending: true });

        if (data && data.length > 0) {
          setChannels(data);
          if (!selectedChannelId) {
            setSelectedChannelId(data[0].id);
          }
        }
      } catch (err: any) {
        console.error('Error fetching channels:', err);
      }
    };
    fetchChannels();
  }, []);

  // Sync if initialChannelId changes
  useEffect(() => {
    if (initialChannelId) {
      setSelectedChannelId(initialChannelId);
    }
  }, [initialChannelId]);

  // Load Pricing Matrix for Selected Channel
  const loadPricingMatrix = useCallback(async () => {
    if (!selectedChannelId) return;

    try {
      setLoading(true);
      setErrorMessage(null);

      // 1. Fetch all active variants and their products
      const { data: variants, error: vErr } = await supabase
        .from('product_variants')
        .select(`
          id,
          sku,
          variant_name,
          price,
          is_active,
          products (
            id,
            name,
            brand
          )
        `)
        .eq('is_active', true)
        .order('sku', { ascending: true });

      if (vErr) throw vErr;

      // 2. Fetch custom channel prices for selected channel
      const { data: channelPrices, error: cpErr } = await supabase
        .from('channel_product_prices')
        .select('variant_id, price')
        .eq('channel_id', selectedChannelId);

      if (cpErr) throw cpErr;

      const priceMap: Record<string, number> = {};
      (channelPrices || []).forEach((cp: any) => {
        priceMap[cp.variant_id] = Number(cp.price);
      });

      // 3. Assemble matrix rows
      const rows: VariantPriceRow[] = (variants || []).map((v: any) => {
        const masterPrice = Number(v.price) || 0;
        const customPrice = priceMap[v.id] !== undefined ? priceMap[v.id] : null;
        const effectivePrice = customPrice !== null ? customPrice : masterPrice;

        return {
          variant_id: v.id,
          product_name: v.products?.name || 'Produk',
          brand: v.products?.brand || 'PRODUK',
          sku: v.sku,
          variant_name: v.variant_name,
          master_price: masterPrice,
          channel_price: customPrice,
          custom_price_input: formatNominalInput(effectivePrice),
          has_custom_price: customPrice !== null
        };
      });

      setVariantRows(rows);
    } catch (err: any) {
      console.error('Error loading pricing matrix:', err);
      setErrorMessage(err.message || 'Gagal memuat matriks harga channel.');
    } finally {
      setLoading(false);
    }
  }, [selectedChannelId]);

  useEffect(() => {
    loadPricingMatrix();
  }, [loadPricingMatrix]);

  // Handle Input Change for a single variant
  const handlePriceInputChange = (variantId: string, rawValue: string) => {
    const formatted = formatNominalInput(rawValue);
    setVariantRows(prev => prev.map(row => {
      if (row.variant_id === variantId) {
        const numeric = parseNominalInput(formatted);
        const isDifferent = numeric !== row.master_price;
        return {
          ...row,
          custom_price_input: formatted,
          has_custom_price: isDifferent
        };
      }
      return row;
    }));
  };

  // Reset a variant to master price
  const handleResetToMaster = (variantId: string) => {
    setVariantRows(prev => prev.map(row => {
      if (row.variant_id === variantId) {
        return {
          ...row,
          custom_price_input: formatNominalInput(row.master_price),
          channel_price: null,
          has_custom_price: false
        };
      }
      return row;
    }));
  };

  // Quick Batch Percentage Adjustment
  const handleBatchAdjustPercentage = (percent: number) => {
    if (!window.confirm(`Yakin ingin menyesuaikan seluruh harga ${percent > 0 ? '+' : ''}${percent}% dari Harga Master untuk channel ini?`)) return;

    setVariantRows(prev => prev.map(row => {
      const calculated = Math.round(row.master_price * (1 + percent / 100));
      return {
        ...row,
        custom_price_input: formatNominalInput(calculated),
        has_custom_price: calculated !== row.master_price
      };
    }));
  };

  // Save All Changes to Supabase
  const handleSaveAll = async () => {
    if (!selectedChannelId) return;

    try {
      setSaving(true);
      setErrorMessage(null);

      // Collect items to upsert and items to delete
      const upsertItems: Array<{ channel_id: string; variant_id: string; price: number; updated_at: string }> = [];
      const deleteVariantIds: string[] = [];

      variantRows.forEach(row => {
        const currentNumeric = parseNominalInput(row.custom_price_input);
        if (row.has_custom_price && currentNumeric !== row.master_price && currentNumeric > 0) {
          upsertItems.push({
            channel_id: selectedChannelId,
            variant_id: row.variant_id,
            price: currentNumeric,
            updated_at: new Date().toISOString()
          });
        } else {
          deleteVariantIds.push(row.variant_id);
        }
      });

      // 1. Delete rows that reset to master price
      if (deleteVariantIds.length > 0) {
        await supabase
          .from('channel_product_prices')
          .delete()
          .eq('channel_id', selectedChannelId)
          .in('variant_id', deleteVariantIds);
      }

      // 2. Upsert custom prices
      if (upsertItems.length > 0) {
        const { error } = await supabase
          .from('channel_product_prices')
          .upsert(upsertItems, { onConflict: 'channel_id,variant_id' });

        if (error) throw error;
      }

      setSuccessMessage('Matriks harga khusus channel berhasil disimpan!');
      loadPricingMatrix();
    } catch (err: any) {
      console.error('Error saving channel prices:', err);
      setErrorMessage(err.message || 'Gagal menyimpan harga channel.');
    } finally {
      setSaving(false);
    }
  };

  // Brands list for filtering
  const brands = useMemo(() => {
    const set = new Set<string>();
    variantRows.forEach(r => {
      if (r.brand) set.add(r.brand);
    });
    return Array.from(set);
  }, [variantRows]);

  const filteredRows = variantRows.filter(r => {
    const matchSearch = r.product_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.variant_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.sku.toLowerCase().includes(searchTerm.toLowerCase());
    const matchBrand = brandFilter === 'ALL' || r.brand === brandFilter;
    return matchSearch && matchBrand;
  });

  const selectedChannel = channels.find(c => c.id === selectedChannelId);

  return (
    <div className="space-y-6">
      {/* Messages */}
      {errorMessage && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-between text-rose-300 text-xs">
          <div className="flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
            <span>{errorMessage}</span>
          </div>
          <button onClick={() => setErrorMessage(null)} className="text-rose-400 hover:text-rose-200">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {successMessage && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between text-emerald-300 text-xs">
          <div className="flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            <span>{successMessage}</span>
          </div>
          <button onClick={() => setSuccessMessage(null)} className="text-emerald-400 hover:text-emerald-200">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Top Channel Selector & Actions */}
      <div className="glass-panel p-5 rounded-2xl border border-slate-800 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0">
              <DollarSign className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold block">Pilih Channel Retail:</span>
              <div className="flex items-center space-x-2 mt-0.5">
                <select
                  value={selectedChannelId}
                  onChange={(e) => setSelectedChannelId(e.target.value)}
                  className="bg-slate-900 border border-emerald-500/40 rounded-xl px-3 py-1.5 text-sm font-bold text-emerald-300 focus:outline-none focus:border-emerald-400 cursor-pointer"
                >
                  {channels.map(c => (
                    <option key={c.id} value={c.id} className="bg-slate-900 text-white font-medium">
                      {c.channel_name} ({c.channel_code})
                    </option>
                  ))}
                </select>
                <span className="text-xs text-slate-400">
                  Matriks harga khusus untuk seluruh toko dalam channel ini.
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={handleSaveAll}
              disabled={saving || loading}
              className="px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white rounded-xl text-xs font-bold flex items-center space-x-2 transition-all shadow-lg shadow-emerald-500/25 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Perubahan Harga'}</span>
            </button>
          </div>
        </div>

        {/* Quick percentage adjustment shortcuts */}
        <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center space-x-1.5 text-slate-400">
            <Percent className="w-3.5 h-3.5 text-emerald-400" />
            <span>Shortcut Penyesuaian Cepat dari Harga Master:</span>
          </div>
          <div className="flex items-center space-x-1.5">
            <button
              type="button"
              onClick={() => handleBatchAdjustPercentage(5)}
              className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-[11px] font-mono transition-colors cursor-pointer"
            >
              +5%
            </button>
            <button
              type="button"
              onClick={() => handleBatchAdjustPercentage(10)}
              className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-[11px] font-mono transition-colors cursor-pointer"
            >
              +10%
            </button>
            <button
              type="button"
              onClick={() => handleBatchAdjustPercentage(-5)}
              className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-[11px] font-mono transition-colors cursor-pointer"
            >
              -5%
            </button>
            <button
              type="button"
              onClick={() => handleBatchAdjustPercentage(-10)}
              className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-[11px] font-mono transition-colors cursor-pointer"
            >
              -10%
            </button>
            <button
              type="button"
              onClick={() => handleBatchAdjustPercentage(0)}
              className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-amber-300 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer"
            >
              Reset ke Master (0%)
            </button>
          </div>
        </div>
      </div>

      {/* Control Bar: Search & Brand Filter */}
      <div className="glass-panel p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input 
            type="text" 
            placeholder="Cari SKU, nama produk, atau varian..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div className="flex items-center space-x-3 text-xs">
          <select
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
            className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-emerald-500 cursor-pointer"
          >
            <option value="ALL">Semua Brand</option>
            {brands.map(b => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>

          <span className="text-slate-400 font-mono">
            {filteredRows.length} Varian
          </span>
        </div>
      </div>

      {/* Matrix Table */}
      <div className="glass-panel rounded-2xl border border-slate-800/80 overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-400 space-y-2">
            <Loader2 className="w-6 h-6 animate-spin text-emerald-400 mx-auto" />
            <p className="text-xs font-mono">Memuat matriks harga varian produk...</p>
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="p-12 text-center text-slate-500 text-xs">
            Tidak ada produk varian yang cocok dengan kriteria filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900/60 text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-800">
                <tr>
                  <th className="py-3 px-5">SKU & Brand</th>
                  <th className="py-3 px-5">Produk & Varian</th>
                  <th className="py-3 px-5">Harga Master (Default)</th>
                  <th className="py-3 px-5">Harga Khusus {selectedChannel?.channel_name || 'Channel'}</th>
                  <th className="py-3 px-5">Status Harga</th>
                  <th className="py-3 px-5 text-center">Reset</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {filteredRows.map(row => {
                  const currentNumeric = parseNominalInput(row.custom_price_input);
                  const diff = currentNumeric - row.master_price;
                  const diffPercent = row.master_price > 0 ? ((diff / row.master_price) * 100).toFixed(1) : '0';

                  return (
                    <tr key={row.variant_id} className="hover:bg-slate-800/30 transition-colors">
                      <td className="py-3.5 px-5">
                        <span className="font-mono text-emerald-400 font-semibold block">{row.sku}</span>
                        <span className="text-[10px] text-slate-500 uppercase">{row.brand}</span>
                      </td>

                      <td className="py-3.5 px-5">
                        <span className="font-bold text-white block">{row.product_name}</span>
                        <span className="text-slate-400 text-[11px] block">{row.variant_name}</span>
                      </td>

                      <td className="py-3.5 px-5 font-mono text-slate-400 font-medium">
                        Rp {row.master_price.toLocaleString('id-ID')}
                      </td>

                      <td className="py-3.5 px-5">
                        <div className="flex items-center space-x-1.5 max-w-[190px]">
                          <span className="text-slate-500 text-xs font-mono">Rp</span>
                          <input 
                            type="text" 
                            value={row.custom_price_input}
                            onChange={(e) => handlePriceInputChange(row.variant_id, e.target.value)}
                            className={`w-full bg-slate-950 border rounded-lg px-2.5 py-1.5 text-xs font-mono font-bold focus:outline-none ${
                              row.has_custom_price 
                                ? 'border-emerald-500/60 text-emerald-300 bg-emerald-950/20' 
                                : 'border-slate-800 text-slate-200'
                            }`}
                          />
                        </div>
                      </td>

                      <td className="py-3.5 px-5">
                        {row.has_custom_price ? (
                          <div className="space-y-0.5">
                            <span className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                              Khusus {selectedChannel?.channel_name}
                            </span>
                            <span className={`block text-[10px] font-mono ${diff > 0 ? 'text-amber-400' : diff < 0 ? 'text-sky-400' : 'text-slate-500'}`}>
                              {diff > 0 ? `+Rp ${diff.toLocaleString('id-ID')} (+${diffPercent}%)` : diff < 0 ? `-Rp ${Math.abs(diff).toLocaleString('id-ID')} (${diffPercent}%)` : 'Sama dengan Master'}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[10px] text-slate-500 italic">
                            Mengikuti Harga Master
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-5 text-center">
                        {row.has_custom_price && (
                          <button
                            type="button"
                            onClick={() => handleResetToMaster(row.variant_id)}
                            className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer"
                            title="Reset ke harga master"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

