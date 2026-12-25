import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { 
  Package, 
  Plus, 
  Tag, 
  DollarSign, 
  Download, 
  Upload, 
  RefreshCw, 
  Loader2, 
  CheckCircle2, 
  AlertCircle, 
  X, 
  Search, 
  FileSpreadsheet, 
  Check, 
  Pencil, 
  Trash2,
  Layers,
  ArrowUpRight,
  Filter
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { supabase } from '../../../lib/supabase';
import { formatNominalInput, parseNominalInput } from '../../../lib/formatters';

interface Variant {
  id: string;
  sku: string;
  variant_name: string;
  price: number;
  is_active: boolean;
  product_id?: string;
}

interface ProductItem {
  id: string;
  name: string;
  brand?: string;
  is_active: boolean;
  category?: {
    id: string;
    category_name: string;
  } | null;
  variants: Variant[];
}

export const ProductManagement: React.FC = () => {
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedBrandFilter, setSelectedBrandFilter] = useState('ALL');

  // Alerts
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [importSummary, setImportSummary] = useState<{
    total: number;
    updated: number;
    inserted: number;
  } | null>(null);

  // Modal Tambah Produk Manual
  const [showAddModal, setShowAddModal] = useState(false);
  const [productName, setProductName] = useState('');
  const [selectedBrandOption, setSelectedBrandOption] = useState<string>('Nexus');
  const [customBrandName, setCustomBrandName] = useState('');
  const [selectedCategoryOption, setSelectedCategoryOption] = useState<string>('Smartphones');
  const [customCategoryName, setCustomCategoryName] = useState('');
  const [categoriesList, setCategoriesList] = useState<{ id: string; category_name: string }[]>([]);
  const [brandsList, setBrandsList] = useState<{ id: string; name: string; is_active: boolean }[]>([]);
  const [variantSKU, setVariantSKU] = useState('');
  const [variantName, setVariantName] = useState('');
  const [variantPrice, setVariantPrice] = useState<number>(0);

  // Modal Edit Master Produk
  const [editingProduct, setEditingProduct] = useState<ProductItem | null>(null);
  const [editProductName, setEditProductName] = useState('');
  const [editBrandOption, setEditBrandOption] = useState('Nexus');
  const [editCustomBrand, setEditCustomBrand] = useState('');
  const [editCategoryOption, setEditCategoryOption] = useState('Smartphones');
  const [editCustomCategory, setEditCustomCategory] = useState('');
  const [editProductIsActive, setEditProductIsActive] = useState(true);

  // Modal Edit Varian Produk & Harga
  const [editingVariant, setEditingVariant] = useState<Variant | null>(null);
  const [editVariantSku, setEditVariantSku] = useState('');
  const [editVariantName, setEditVariantName] = useState('');
  const [editVariantPrice, setEditVariantPrice] = useState<number>(0);
  const [editVariantIsActive, setEditVariantIsActive] = useState(true);

  // Modal Tambah Varian ke Produk Eksisting
  const [addingVariantProduct, setAddingVariantProduct] = useState<ProductItem | null>(null);
  const [newVariantSku, setNewVariantSku] = useState('');
  const [newVariantName, setNewVariantName] = useState('');
  const [newVariantPrice, setNewVariantPrice] = useState<number>(0);

  // Hidden File Input Ref
  const fileInputRef = useRef<HTMLInputElement>(null);

  const formatIDR = (val: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(val);
  };

  // Fetch Products & Variants from Supabase
  const loadProducts = useCallback(async () => {
    try {
      setLoading(true);
      setErrorMessage(null);

      const [prodRes, catRes, brandRes] = await Promise.all([
        supabase
          .from('products')
          .select(`
            id,
            name,
            brand,
            is_active,
            category:product_categories(id, category_name),
            variants:product_variants(*)
          `)
          .order('created_at', { ascending: false }),
        supabase
          .from('product_categories')
          .select('id, category_name')
          .order('category_name', { ascending: true }),
        supabase
          .from('brands')
          .select('id, name, is_active')
          .order('name', { ascending: true })
      ]);

      if (prodRes.error) throw prodRes.error;

      if (prodRes.data) {
        setProducts(prodRes.data as unknown as ProductItem[]);
      }
      if (catRes.data) {
        setCategoriesList(catRes.data);
      }
      if (brandRes.data) {
        setBrandsList(brandRes.data);
      }
    } catch (err: any) {
      console.error('Error loading products:', err);
      setErrorMessage('Gagal memuat katalog produk: ' + (err.message || 'Koneksi terputus'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  // 1. Download Excel (.xlsx) Template for Master Products
  const handleDownloadTemplate = () => {
    const headers = ['Brand', 'Kategori', 'Nama Model Produk', 'Kode SKU Master', 'Nama Varian', 'Harga Acuan Resmi', 'Status'];
    const rows = [
      ['Nexus', 'Smartphones', 'Smartphone Nexus 10', 'NEX10-128-BLK', 'Nexus 10 128GB Midnight Black', 4999000, 'Aktif'],
      ['Nexus', 'Smartphones', 'Smartphone Nexus 10', 'NEX10-256-SLV', 'Nexus 10 256GB Glacier Silver', 6299000, 'Aktif'],
      ['Audio Pro', 'Audio & Accessories', 'True Wireless Earbuds Pro', 'TWS-PRO-WHT', 'TWS Pro Arctic White', 799000, 'Aktif'],
      ['Audio Pro', 'Audio & Accessories', 'True Wireless Earbuds Pro', 'TWS-PRO-BLK', 'TWS Pro Matte Black', 799000, 'Aktif'],
      ['PowerTech', 'Audio & Accessories', 'Fast Charging Adapter 65W', 'ADP-65W-GAN', 'GaN Fast Charger 65W Type-C', 299000, 'Aktif'],
    ];

    const worksheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    worksheet['!cols'] = [
      { wch: 15 },
      { wch: 22 },
      { wch: 28 },
      { wch: 18 },
      { wch: 32 },
      { wch: 20 },
      { wch: 12 }
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Master Produk');
    const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `template_master_produk_${new Date().toISOString().split('T')[0]}.xlsx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // 2. Parse and Upload Excel / CSV File (Upsert Logic with Brand Support)
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploading(true);
      setErrorMessage(null);
      setSuccessMessage(null);
      setImportSummary(null);

      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: 'array' });
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows: any[] = XLSX.utils.sheet_to_json(firstSheet, { defval: '' });

      if (!rows || rows.length === 0) {
        throw new Error('File Excel/CSV kosong atau tidak memiliki baris data.');
      }

      let insertedCount = 0;
      let updatedCount = 0;

      for (const row of rows) {
        const brandKey = Object.keys(row).find(k => k.toLowerCase().includes('brand') || k.toLowerCase().includes('merek'));
        const catKey = Object.keys(row).find(k => k.toLowerCase().includes('kategori') || k.toLowerCase().includes('category'));
        const prodKey = Object.keys(row).find(k => k.toLowerCase().includes('nama model') || k.toLowerCase().includes('nama produk') || k.toLowerCase().includes('produk'));
        const skuKey = Object.keys(row).find(k => k.toLowerCase().includes('sku'));
        const varKey = Object.keys(row).find(k => k.toLowerCase().includes('varian') || k.toLowerCase().includes('variant'));
        const priceKey = Object.keys(row).find(k => k.toLowerCase().includes('harga') || k.toLowerCase().includes('price'));
        const statusKey = Object.keys(row).find(k => k.toLowerCase().includes('status'));

        if (!prodKey || !skuKey || !priceKey) continue;

        const brand = brandKey ? String(row[brandKey]).trim() : 'Nexus';
        const catName = catKey ? String(row[catKey]).trim() : 'Smartphones';
        const prodName = String(row[prodKey]).trim();
        const sku = String(row[skuKey]).trim();
        const varName = varKey ? String(row[varKey]).trim() : prodName;
        const rawPrice = row[priceKey];
        const price = typeof rawPrice === 'number' ? rawPrice : parseFloat(String(rawPrice).replace(/[^0-9.-]+/g, '')) || 0;
        const statusStr = statusKey ? String(row[statusKey]).trim().toLowerCase() : 'aktif';
        const isActive = statusStr === 'aktif' || statusStr === 'active' || statusStr === 'true';

        if (!sku || !prodName || price <= 0) continue;

        // Step A: Ensure Category Exists
        let categoryId: string | null = null;
        const { data: existingCat } = await supabase
          .from('product_categories')
          .select('id')
          .ilike('category_name', catName)
          .maybeSingle();

        if (existingCat) {
          categoryId = existingCat.id;
        } else {
          const { data: newCat } = await supabase
            .from('product_categories')
            .insert([{ category_name: catName }])
            .select()
            .single();
          if (newCat) categoryId = newCat.id;
        }

        // Step A.2: Ensure Brand Exists in brands table
        if (brand) {
          await supabase
            .from('brands')
            .upsert({
              name: brand,
              description: 'Didaftarkan dari Import Excel/CSV',
              is_active: true
            }, { onConflict: 'name' });
        }

        // Step B: Ensure Product Exists (with brand)
        let productId: string | null = null;
        const { data: existingProd } = await supabase
          .from('products')
          .select('id')
          .ilike('name', prodName)
          .maybeSingle();

        if (existingProd) {
          productId = existingProd.id;
          if (brand) {
            await supabase.from('products').update({ brand }).eq('id', existingProd.id);
          }
        } else {
          const { data: newProd } = await supabase
            .from('products')
            .insert([{
              name: prodName,
              brand: brand || 'Nexus',
              category_id: categoryId,
              is_active: true,
            }])
            .select()
            .single();
          if (newProd) productId = newProd.id;
        }

        if (!productId) continue;

        // Step C: Check if Variant exists by SKU
        const { data: existingVariant } = await supabase
          .from('product_variants')
          .select('id, price, variant_name')
          .eq('sku', sku)
          .maybeSingle();

        if (existingVariant) {
          const { error: updErr } = await supabase
            .from('product_variants')
            .update({
              product_id: productId,
              variant_name: varName,
              price: price,
              is_active: isActive,
              updated_at: new Date().toISOString(),
            })
            .eq('id', existingVariant.id);

          if (!updErr) updatedCount++;
        } else {
          const { error: insErr } = await supabase
            .from('product_variants')
            .insert([{
              product_id: productId,
              sku: sku,
              variant_name: varName,
              price: price,
              is_active: isActive,
            }]);

          if (!insErr) insertedCount++;
        }
      }

      setImportSummary({
        total: insertedCount + updatedCount,
        inserted: insertedCount,
        updated: updatedCount,
      });

      setSuccessMessage(`Proses import selesai: ${insertedCount} varian baru ditambahkan, ${updatedCount} varian diperbarui.`);
      await loadProducts();
    } catch (err: any) {
      console.error('File upload error:', err);
      setErrorMessage(err.message || 'Gagal memproses file Excel/CSV');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // 3. Add Manual Product & Variant
  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalBrand = (selectedBrandOption === '__ADD_NEW__' ? customBrandName : selectedBrandOption).trim() || 'Nexus';
    const finalCategory = (selectedCategoryOption === '__ADD_NEW__' ? customCategoryName : selectedCategoryOption).trim() || 'Smartphones';

    if (selectedBrandOption === '__ADD_NEW__' && !customBrandName.trim()) {
      setErrorMessage('Silakan isi nama brand baru terlebih dahulu.');
      return;
    }
    if (selectedCategoryOption === '__ADD_NEW__' && !customCategoryName.trim()) {
      setErrorMessage('Silakan isi nama kategori baru terlebih dahulu.');
      return;
    }

    if (!productName.trim() || !variantSKU.trim() || variantPrice <= 0) return;

    try {
      setSubmitting(true);
      setErrorMessage(null);

      // 1. Ensure category
      let categoryId: string | null = null;
      const { data: existingCat } = await supabase
        .from('product_categories')
        .select('id')
        .ilike('category_name', finalCategory)
        .maybeSingle();

      if (existingCat) {
        categoryId = existingCat.id;
      } else {
        const { data: newCat, error: catErr } = await supabase
          .from('product_categories')
          .insert([{ category_name: finalCategory }])
          .select()
          .single();
        if (catErr) throw catErr;
        if (newCat) categoryId = newCat.id;
      }

      // Ensure brand exists in brands table if new
      if (selectedBrandOption === '__ADD_NEW__' && customBrandName.trim()) {
        await supabase
          .from('brands')
          .upsert({
            name: finalBrand,
            description: 'Didaftarkan dari Tambah Produk',
            is_active: true
          }, { onConflict: 'name' });
      }

      // 2. Ensure product (with brand)
      let productId: string | null = null;
      const { data: existingProd } = await supabase
        .from('products')
        .select('id')
        .ilike('name', productName.trim())
        .maybeSingle();

      if (existingProd) {
        productId = existingProd.id;
        await supabase
          .from('products')
          .update({ 
            brand: finalBrand,
            category_id: categoryId,
          })
          .eq('id', existingProd.id);
      } else {
        const { data: newProd, error: prodErr } = await supabase
          .from('products')
          .insert([{
            name: productName.trim(),
            brand: finalBrand,
            category_id: categoryId,
            is_active: true,
          }])
          .select()
          .single();
        if (prodErr) throw prodErr;
        if (newProd) productId = newProd.id;
      }

      if (!productId) throw new Error('Gagal membuat produk');

      // 3. Upsert variant by SKU
      const cleanSku = variantSKU.trim().toUpperCase();
      const vName = variantName.trim() || `${productName.trim()} Default`;

      const { data: existingVar } = await supabase
        .from('product_variants')
        .select('id')
        .eq('sku', cleanSku)
        .maybeSingle();

      if (existingVar) {
        await supabase
          .from('product_variants')
          .update({
            product_id: productId,
            variant_name: vName,
            price: variantPrice,
            is_active: true,
            updated_at: new Date().toISOString(),
          })
          .eq('id', existingVar.id);
        setSuccessMessage(`Varian SKU ${cleanSku} (Brand: ${finalBrand}, Kategori: ${finalCategory}) berhasil diperbarui.`);
      } else {
        await supabase
          .from('product_variants')
          .insert([{
            product_id: productId,
            sku: cleanSku,
            variant_name: vName,
            price: variantPrice,
            is_active: true,
          }]);
        setSuccessMessage(`Produk ${productName} (Brand: ${finalBrand}, Kategori: ${finalCategory}) varian ${vName} berhasil ditambahkan.`);
      }

      setProductName('');
      setSelectedBrandOption(finalBrand);
      setCustomBrandName('');
      setSelectedCategoryOption(finalCategory);
      setCustomCategoryName('');
      setVariantSKU('');
      setVariantName('');
      setVariantPrice(0);
      setShowAddModal(false);

      await loadProducts();
    } catch (err: any) {
      console.error('Error adding product:', err);
      setErrorMessage(err.message || 'Gagal menambahkan produk');
    } finally {
      setSubmitting(false);
    }
  };

  // Delete Variant
  const handleDeleteVariant = async (variantId: string, sku: string) => {
    if (!window.confirm(`Yakin ingin menghapus varian produk SKU "${sku}"?`)) return;

    try {
      const { error } = await supabase.from('product_variants').delete().eq('id', variantId);
      if (error) throw error;
      setSuccessMessage(`Varian SKU ${sku} berhasil dihapus.`);
      await loadProducts();
    } catch (err: any) {
      setErrorMessage('Gagal menghapus varian: ' + err.message);
    }
  };

  // 4. Open Edit Product Modal
  const handleOpenEditProduct = (prod: ProductItem) => {
    setEditingProduct(prod);
    setEditProductName(prod.name);
    setEditBrandOption(prod.brand || (distinctBrands[0] || 'Nexus'));
    setEditCustomBrand('');
    setEditCategoryOption(prod.category?.category_name || (allCategories[0] || 'Smartphones'));
    setEditCustomCategory('');
    setEditProductIsActive(prod.is_active ?? true);
  };

  // 5. Submit Update Master Product
  const handleUpdateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;

    const finalBrand = (editBrandOption === '__ADD_NEW__' ? editCustomBrand : editBrandOption).trim() || 'Nexus';
    const finalCategory = (editCategoryOption === '__ADD_NEW__' ? editCustomCategory : editCategoryOption).trim() || 'Smartphones';

    if (editBrandOption === '__ADD_NEW__' && !editCustomBrand.trim()) {
      setErrorMessage('Silakan isi nama brand baru terlebih dahulu.');
      return;
    }
    if (editCategoryOption === '__ADD_NEW__' && !editCustomCategory.trim()) {
      setErrorMessage('Silakan isi nama kategori baru terlebih dahulu.');
      return;
    }
    if (!editProductName.trim()) {
      setErrorMessage('Nama model produk tidak boleh kosong.');
      return;
    }

    try {
      setSubmitting(true);
      setErrorMessage(null);

      // A. Ensure category
      let categoryId: string | null = null;
      const { data: existingCat } = await supabase
        .from('product_categories')
        .select('id')
        .ilike('category_name', finalCategory)
        .maybeSingle();

      if (existingCat) {
        categoryId = existingCat.id;
      } else {
        const { data: newCat, error: catErr } = await supabase
          .from('product_categories')
          .insert([{ category_name: finalCategory }])
          .select()
          .single();
        if (catErr) throw catErr;
        if (newCat) categoryId = newCat.id;
      }

      // Ensure brand exists in brands table if new
      if (editBrandOption === '__ADD_NEW__' && editCustomBrand.trim()) {
        await supabase
          .from('brands')
          .upsert({
            name: finalBrand,
            description: 'Didaftarkan dari Edit Produk',
            is_active: true
          }, { onConflict: 'name' });
      }

      // B. Update product
      const { error: prodErr } = await supabase
        .from('products')
        .update({
          name: editProductName.trim(),
          brand: finalBrand,
          category_id: categoryId,
          is_active: editProductIsActive,
          updated_at: new Date().toISOString(),
        })
        .eq('id', editingProduct.id);

      if (prodErr) throw prodErr;

      setSuccessMessage(`Master produk "${editProductName.trim()}" (Brand: ${finalBrand}) berhasil diperbarui.`);
      setEditingProduct(null);
      await loadProducts();
    } catch (err: any) {
      console.error('Error updating product:', err);
      setErrorMessage(err.message || 'Gagal memperbarui master produk');
    } finally {
      setSubmitting(false);
    }
  };

  // 6. Delete Entire Product
  const handleDeleteProduct = async (productId: string, prodName: string) => {
    if (!window.confirm(`Yakin ingin menghapus master produk "${prodName}" beserta seluruh SKU variannya? Data harga resmi produk ini akan dihapus dari sistem.`)) return;

    try {
      setSubmitting(true);
      const { error } = await supabase.from('products').delete().eq('id', productId);
      if (error) throw error;
      setSuccessMessage(`Master produk "${prodName}" berhasil dihapus.`);
      setEditingProduct(null);
      await loadProducts();
    } catch (err: any) {
      setErrorMessage('Gagal menghapus produk: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // 7. Open Edit Variant Modal
  const handleOpenEditVariant = (variant: Variant) => {
    setEditingVariant(variant);
    setEditVariantSku(variant.sku);
    setEditVariantName(variant.variant_name);
    setEditVariantPrice(variant.price);
    setEditVariantIsActive(variant.is_active);
  };

  // 8. Submit Update Variant
  const handleUpdateVariant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVariant) return;
    if (!editVariantSku.trim() || editVariantPrice <= 0) {
      setErrorMessage('Kode SKU dan harga acuan resmi harus diisi dengan valid.');
      return;
    }

    try {
      setSubmitting(true);
      setErrorMessage(null);

      const cleanSku = editVariantSku.trim().toUpperCase();

      const { error } = await supabase
        .from('product_variants')
        .update({
          sku: cleanSku,
          variant_name: editVariantName.trim() || cleanSku,
          price: editVariantPrice,
          is_active: editVariantIsActive,
          updated_at: new Date().toISOString(),
        })
        .eq('id', editingVariant.id);

      if (error) throw error;

      setSuccessMessage(`Varian SKU "${cleanSku}" berhasil diperbarui.`);
      setEditingVariant(null);
      await loadProducts();
    } catch (err: any) {
      console.error('Error updating variant:', err);
      setErrorMessage(err.message || 'Gagal memperbarui varian produk');
    } finally {
      setSubmitting(false);
    }
  };

  // 9. Open Add Variant Modal
  const handleOpenAddVariant = (prod: ProductItem) => {
    setAddingVariantProduct(prod);
    setNewVariantSku('');
    setNewVariantName('');
    setNewVariantPrice(0);
  };

  // 10. Submit New Variant to Existing Product
  const handleSaveNewVariant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addingVariantProduct) return;
    if (!newVariantSku.trim() || newVariantPrice <= 0) {
      setErrorMessage('Kode SKU dan harga acuan resmi harus diisi.');
      return;
    }

    try {
      setSubmitting(true);
      setErrorMessage(null);

      const cleanSku = newVariantSku.trim().toUpperCase();

      // Check if SKU already exists
      const { data: existingVar } = await supabase
        .from('product_variants')
        .select('id')
        .eq('sku', cleanSku)
        .maybeSingle();

      if (existingVar) {
        throw new Error(`Kode SKU "${cleanSku}" sudah terdaftar di sistem. Gunakan kode SKU lain.`);
      }

      const { error } = await supabase
        .from('product_variants')
        .insert([{
          product_id: addingVariantProduct.id,
          sku: cleanSku,
          variant_name: newVariantName.trim() || `${addingVariantProduct.name} Varian`,
          price: newVariantPrice,
          is_active: true,
        }]);

      if (error) throw error;

      setSuccessMessage(`Varian SKU "${cleanSku}" berhasil ditambahkan ke produk "${addingVariantProduct.name}".`);
      setAddingVariantProduct(null);
      await loadProducts();
    } catch (err: any) {
      console.error('Error adding variant:', err);
      setErrorMessage(err.message || 'Gagal menambahkan varian baru');
    } finally {
      setSubmitting(false);
    }
  };

  // Distinct Brands from Database & Products (case-insensitive deduplication)
  const distinctBrands = useMemo(() => {
    const map = new Map<string, string>();
    brandsList.filter(b => b.is_active).forEach(b => {
      const name = b.name?.trim();
      if (name && !map.has(name.toLowerCase())) {
        map.set(name.toLowerCase(), name);
      }
    });
    products.forEach(p => {
      const name = p.brand?.trim();
      if (name && !map.has(name.toLowerCase())) {
        map.set(name.toLowerCase(), name);
      }
    });
    if (map.size === 0) {
      map.set('nexus', 'Nexus');
      map.set('audio pro', 'Audio Pro');
      map.set('powertech', 'PowerTech');
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'id'));
  }, [brandsList, products]);

  // Brands that actually have products in the catalog (for the filter dropdown)
  const filterBrandOptions = useMemo(() => {
    const brandDisplayMap = new Map<string, string>();
    distinctBrands.forEach((b) => brandDisplayMap.set(b.toLowerCase(), b));

    const activeMap = new Map<string, string>();
    products.forEach((p) => {
      const raw = (p.brand || 'Nexus').trim();
      const key = raw.toLowerCase();
      if (!activeMap.has(key)) {
        activeMap.set(key, brandDisplayMap.get(key) || raw);
      }
    });
    return Array.from(activeMap.values()).sort((a, b) => a.localeCompare(b, 'id'));
  }, [products, distinctBrands]);

  useEffect(() => {
    if (
      selectedBrandFilter !== 'ALL' &&
      !filterBrandOptions.some((b) => b.toLowerCase() === selectedBrandFilter.toLowerCase())
    ) {
      setSelectedBrandFilter('ALL');
    }
  }, [filterBrandOptions, selectedBrandFilter]);

  // All Categories from Database & Products
  const allCategories = useMemo(() => {
    const set = new Set<string>();
    categoriesList.forEach(c => {
      if (c.category_name && c.category_name.trim()) set.add(c.category_name.trim());
    });
    products.forEach(p => {
      if (p.category?.category_name && p.category.category_name.trim()) {
        set.add(p.category.category_name.trim());
      }
    });
    if (set.size === 0) {
      set.add('Smartphones');
      set.add('Audio & Accessories');
    }
    return Array.from(set).sort();
  }, [categoriesList, products]);

  const filteredProducts = products.filter(p => {
    const matchesSearch = 
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (p.brand && p.brand.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (p.category?.category_name && p.category.category_name.toLowerCase().includes(searchTerm.toLowerCase())) ||
      p.variants.some(v => 
        v.sku.toLowerCase().includes(searchTerm.toLowerCase()) ||
        v.variant_name.toLowerCase().includes(searchTerm.toLowerCase())
      );

    const brandName = (p.brand || 'Nexus').trim();
    const matchesBrand =
      selectedBrandFilter === 'ALL' ||
      brandName.toLowerCase() === selectedBrandFilter.toLowerCase();

    return matchesSearch && matchesBrand;
  });

  // Group filtered products by Brand (1 Brand card -> multiple Sub-Produk/Klasifikasi)
  const groupedByBrand = useMemo(() => {
    const brandDisplayMap = new Map<string, string>();
    distinctBrands.forEach((b) => brandDisplayMap.set(b.toLowerCase(), b));

    const groups = new Map<string, { brandKey: string; brandName: string; products: ProductItem[]; totalVariants: number }>();
    filteredProducts.forEach((p) => {
      const rawBrand = (p.brand || 'Nexus').trim();
      const key = rawBrand.toLowerCase();
      const displayName = brandDisplayMap.get(key) || rawBrand;
      if (!groups.has(key)) {
        groups.set(key, {
          brandKey: key,
          brandName: displayName,
          products: [],
          totalVariants: 0,
        });
      }
      const g = groups.get(key)!;
      g.products.push(p);
      g.totalVariants += p.variants?.length || 0;
    });

    return Array.from(groups.values()).sort((a, b) =>
      a.brandName.localeCompare(b.brandName, 'id')
    );
  }, [filteredProducts, distinctBrands]);

  const totalVariantsCount = filteredProducts.reduce((acc, p) => acc + (p.variants?.length || 0), 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">Katalog Master Produk & Harga Acuan</h2>
          <p className="text-xs text-slate-400 mt-1">
            Daftar harga master resmi. Dilengkapi fitur unduh template dan import batch CSV dengan pembaruan harga otomatis.
          </p>
        </div>

        {/* Action Buttons: Download Template, Upload CSV, Tambah Manual */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            onClick={() => loadProducts()}
            disabled={loading}
            title="Muat ulang dari database"
            className="p-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 rounded-xl transition-all cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-emerald-400' : ''}`} />
          </button>

          {/* Button Download Template */}
          <button
            onClick={handleDownloadTemplate}
            className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-all cursor-pointer shadow-sm hover:border-slate-700"
            title="Download Template Format Excel (.xlsx) untuk Master Produk"
          >
            <Download className="w-4 h-4 text-emerald-400" />
            <span>Download Template (XLSX)</span>
          </button>

          {/* Button Upload Excel/CSV File */}
          <input 
            type="file"
            ref={fileInputRef}
            onChange={handleFileUpload}
            accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="px-3.5 py-2 bg-emerald-950/60 hover:bg-emerald-900/60 border border-emerald-800/80 text-emerald-300 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-all cursor-pointer shadow-sm disabled:opacity-50"
            title="Upload Excel / CSV Master Produk (Otomatis Update & Insert)"
          >
            {uploading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
                <span>Memproses Data...</span>
              </>
            ) : (
              <>
                <Upload className="w-4 h-4 text-emerald-400" />
                <span>Upload Excel / CSV</span>
              </>
            )}
          </button>

          {/* Button Tambah Manual */}
          <button 
            onClick={() => {
              if (distinctBrands.length > 0 && (!selectedBrandOption || selectedBrandOption === '__ADD_NEW__')) {
                setSelectedBrandOption(distinctBrands[0]);
              }
              if (allCategories.length > 0 && (!selectedCategoryOption || selectedCategoryOption === '__ADD_NEW__')) {
                setSelectedCategoryOption(allCategories[0]);
              }
              setCustomBrandName('');
              setCustomCategoryName('');
              setShowAddModal(true);
            }}
            className="px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-emerald-600/20 transition-all flex items-center space-x-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Produk</span>
          </button>
        </div>
      </div>

      {/* Alert Banners */}
      {errorMessage && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-between text-rose-300 text-xs animate-fade-in">
          <div className="flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
            <span>{errorMessage}</span>
          </div>
          <button onClick={() => setErrorMessage(null)} className="text-rose-400 hover:text-rose-200">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {successMessage && !importSummary && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between text-emerald-300 text-xs animate-fade-in">
          <div className="flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            <span>{successMessage}</span>
          </div>
          <button onClick={() => setSuccessMessage(null)} className="text-emerald-400 hover:text-emerald-200">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Import Result Summary Card */}
      {importSummary && (
        <div className="p-4 rounded-2xl bg-emerald-950/40 border border-emerald-500/50 shadow-xl space-y-2 animate-fade-in">
          <div className="flex items-center justify-between border-b border-emerald-800/40 pb-2">
            <div className="flex items-center space-x-2">
              <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">Hasil Import File Master Produk</h4>
            </div>
            <button onClick={() => setImportSummary(null)} className="text-slate-400 hover:text-white p-1">
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs text-slate-300">
            File CSV telah berhasil diproses ke database Supabase Cloud.
          </p>
          <div className="grid grid-cols-3 gap-3 pt-1 font-mono text-xs">
            <div className="bg-slate-900/80 p-2.5 rounded-xl border border-slate-800">
              <span className="text-[10px] text-slate-500 block">TOTAL BARIS DIPROSES</span>
              <span className="text-lg font-bold text-white">{importSummary.total} Baris</span>
            </div>
            <div className="bg-slate-900/80 p-2.5 rounded-xl border border-slate-800">
              <span className="text-[10px] text-teal-400 block">PRODUK / HARGA DIUPDATE</span>
              <span className="text-lg font-bold text-teal-300">{importSummary.updated} Varian</span>
            </div>
            <div className="bg-slate-900/80 p-2.5 rounded-xl border border-slate-800">
              <span className="text-[10px] text-emerald-400 block">PRODUK BARU DIINSERT</span>
              <span className="text-lg font-bold text-emerald-400">{importSummary.inserted} Varian</span>
            </div>
          </div>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input 
              type="text" 
              placeholder="Cari nama produk, brand, SKU, kategori, atau varian..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-9 pr-4 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-slate-600"
            />
          </div>

          {/* Brand Filter Dropdown */}
          <div className="flex items-center space-x-2 bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs">
            <Tag className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="text-slate-400 font-medium">Brand:</span>
            <select
              value={selectedBrandFilter}
              onChange={(e) => setSelectedBrandFilter(e.target.value)}
              className="bg-transparent text-slate-100 font-semibold focus:outline-none cursor-pointer text-xs"
            >
              <option value="ALL" className="bg-slate-900 text-white">-- Semua Brand ({filterBrandOptions.length}) --</option>
              {filterBrandOptions.map(b => (
                <option key={b} value={b} className="bg-slate-900 text-white">
                  {b} ({products.filter(p => (p.brand || 'Nexus').trim().toLowerCase() === b.toLowerCase()).length})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center space-x-3 text-xs text-slate-400 shrink-0">
          <span>
            <strong className="text-white">{groupedByBrand.length}</strong> Brand ·{' '}
            <strong className="text-white">{filteredProducts.length}</strong> Sub-Produk ({totalVariantsCount} SKU)
          </span>
        </div>
      </div>

      {/* Products & Variants Grid (Grouped by Brand) */}
      {loading && products.length === 0 ? (
        <div className="glass-panel p-12 rounded-2xl flex flex-col items-center justify-center space-y-3 text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin text-emerald-400" />
          <p className="text-xs font-mono">Memuat katalog master harga dari Supabase...</p>
        </div>
      ) : groupedByBrand.length === 0 ? (
        <div className="glass-panel p-12 text-center text-slate-500 text-xs rounded-2xl">
          Tidak ada produk yang cocok dengan kata kunci pencarian atau filter brand.
        </div>
      ) : (
        <div className="space-y-5">
          {groupedByBrand.map((group) => (
            <div key={group.brandKey} className="glass-panel rounded-2xl border border-slate-800/80 overflow-hidden">
              {/* Brand Header Row */}
              <div className="bg-slate-900/90 px-5 py-3.5 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-300 shrink-0">
                    <Tag className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white uppercase tracking-wide">{group.brandName}</h3>
                    <div className="flex items-center space-x-2 mt-0.5 text-[11px] text-slate-400">
                      <span>{group.products.length} Sub-Produk</span>
                      <span>·</span>
                      <span>{group.totalVariants} SKU Varian</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Sub-Produk / Klasifikasi List */}
              <div className="divide-y divide-slate-800/80">
                {group.products.map((product) => (
                  <div key={product.id} className="bg-slate-950/30">
                    {/* Sub-Product Header */}
                    <div className="bg-slate-900/40 px-5 py-3 border-b border-slate-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center space-x-3">
                        <div className="w-7 h-7 rounded-lg bg-emerald-600/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                          <Package className="w-3.5 h-3.5" />
                        </div>
                        <div>
                          <div className="flex items-center space-x-2">
                            <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                              Sub-Produk
                            </span>
                            <h4 className="text-sm font-bold text-white">{product.name}</h4>
                          </div>
                          <div className="flex items-center space-x-2 mt-0.5">
                            <span className="text-[10px] px-2 py-0.5 rounded font-mono bg-slate-800 text-slate-400">
                              {product.category?.category_name || 'Kategori Umum'}
                            </span>
                            <span className="text-[10px] text-slate-500 font-mono">
                              {product.variants?.length || 0} Varian Terdaftar
                            </span>
                            <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono ${
                              product.is_active 
                                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                                : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                            }`}>
                              {product.is_active ? 'Aktif' : 'Non-Aktif'}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center space-x-2 shrink-0">
                        <button
                          onClick={() => handleOpenEditProduct(product)}
                          className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 hover:text-white rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-all cursor-pointer shadow-sm hover:border-slate-600"
                          title="Edit Informasi Sub-Produk (Nama, Brand, Kategori, Status)"
                        >
                          <Pencil className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Edit Produk</span>
                        </button>

                        <button
                          onClick={() => handleOpenAddVariant(product)}
                          className="px-3 py-1.5 bg-emerald-950/60 hover:bg-emerald-900/60 border border-emerald-800/80 text-emerald-300 hover:text-white rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-all cursor-pointer shadow-sm hover:border-emerald-700"
                          title="Tambah Varian Baru untuk Sub-Produk Ini"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>+ Varian</span>
                        </button>
                      </div>
                    </div>

                    {/* Variants Table */}
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-950/60 text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-800/60">
                        <tr>
                          <th className="py-2.5 px-5">Kode SKU Master</th>
                          <th className="py-2.5 px-5">Nama Varian Produk</th>
                          <th className="py-2.5 px-5 text-right">Harga Acuan Resmi (Single Source)</th>
                          <th className="py-2.5 px-5 text-center">Status</th>
                          <th className="py-2.5 px-5 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/40 text-slate-300">
                        {product.variants?.map((v) => (
                          <tr key={v.id} className="hover:bg-slate-800/20 transition-colors">
                            <td className="py-3 px-5 font-mono text-slate-200 font-semibold">{v.sku}</td>
                            <td className="py-3 px-5 text-white">{v.variant_name}</td>
                            <td className="py-3 px-5 text-right font-mono font-bold text-emerald-400">
                              {formatIDR(v.price)}
                            </td>
                            <td className="py-3 px-5 text-center">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono ${
                                v.is_active 
                                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                                  : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                              }`}>
                                {v.is_active ? 'Aktif' : 'Non-Aktif'}
                              </span>
                            </td>
                            <td className="py-3 px-5 text-right space-x-1.5 whitespace-nowrap">
                              <button
                                onClick={() => handleOpenEditVariant(v)}
                                className="p-1.5 text-slate-400 hover:text-emerald-400 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer inline-flex items-center"
                                title="Edit Varian & Harga Acuan"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteVariant(v.id, v.sku)}
                                className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer inline-flex items-center"
                                title="Hapus Varian"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Tambah Master Produk Manual */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-lg p-6 rounded-3xl border border-slate-700 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-base font-bold text-white">Tambah Master Produk & Varian Baru</h3>
              <button 
                type="button" 
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-400 mb-4">
              Data harga yang Anda masukkan akan langsung menjadi acuan resmi perhitungan sell-out di database.
            </p>

            <form onSubmit={handleAddProduct} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Brand / Merek Dropdown */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-medium text-slate-300">Brand / Merek</label>
                    {selectedBrandOption === '__ADD_NEW__' && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedBrandOption(distinctBrands[0] || 'Nexus');
                          setCustomBrandName('');
                        }}
                        className="text-[10px] text-slate-400 hover:text-rose-400 transition-colors cursor-pointer"
                      >
                        Batal
                      </button>
                    )}
                  </div>
                  <select 
                    value={selectedBrandOption}
                    onChange={(e) => {
                      setSelectedBrandOption(e.target.value);
                      if (e.target.value !== '__ADD_NEW__') {
                        setCustomBrandName('');
                      }
                    }}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                  >
                    {distinctBrands.map((b) => (
                      <option key={b} value={b} className="bg-slate-900 text-white">
                        {b}
                      </option>
                    ))}
                    <option value="__ADD_NEW__" className="bg-slate-900 text-emerald-400 font-bold">
                      + Tambah Brand Baru (Add New Brand)...
                    </option>
                  </select>

                  {/* Input Tambah Brand Baru */}
                  {selectedBrandOption === '__ADD_NEW__' && (
                    <div className="mt-2 animate-fade-in space-y-1">
                      <input 
                        type="text" 
                        required
                        autoFocus
                        value={customBrandName}
                        onChange={(e) => setCustomBrandName(e.target.value)}
                        placeholder="Ketik nama brand baru (cth: Sony, Xiaomi)"
                        className="w-full bg-slate-950 border border-emerald-500/70 rounded-xl px-3 py-1.5 text-xs text-emerald-300 placeholder-slate-500 focus:outline-none focus:border-emerald-400 shadow-inner"
                      />
                      <span className="text-[10px] text-emerald-400/80 block">
                        Brand baru akan otomatis didaftarkan ke sistem
                      </span>
                    </div>
                  )}
                </div>

                {/* Kategori Produk Dropdown */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-medium text-slate-300">Kategori Produk</label>
                    {selectedCategoryOption === '__ADD_NEW__' && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCategoryOption(allCategories[0] || 'Smartphones');
                          setCustomCategoryName('');
                        }}
                        className="text-[10px] text-slate-400 hover:text-rose-400 transition-colors cursor-pointer"
                      >
                        Batal
                      </button>
                    )}
                  </div>
                  <select 
                    value={selectedCategoryOption}
                    onChange={(e) => {
                      setSelectedCategoryOption(e.target.value);
                      if (e.target.value !== '__ADD_NEW__') {
                        setCustomCategoryName('');
                      }
                    }}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                  >
                    {allCategories.map((c) => (
                      <option key={c} value={c} className="bg-slate-900 text-white">
                        {c}
                      </option>
                    ))}
                    <option value="__ADD_NEW__" className="bg-slate-900 text-emerald-400 font-bold">
                      + Tambah Kategori Baru (Add New Category)...
                    </option>
                  </select>

                  {/* Input Tambah Kategori Baru */}
                  {selectedCategoryOption === '__ADD_NEW__' && (
                    <div className="mt-2 animate-fade-in space-y-1">
                      <input 
                        type="text" 
                        required
                        autoFocus
                        value={customCategoryName}
                        onChange={(e) => setCustomCategoryName(e.target.value)}
                        placeholder="Ketik kategori baru (cth: Wearables, Tablet)"
                        className="w-full bg-slate-950 border border-emerald-500/70 rounded-xl px-3 py-1.5 text-xs text-emerald-300 placeholder-slate-500 focus:outline-none focus:border-emerald-400 shadow-inner"
                      />
                      <span className="text-[10px] text-emerald-400/80 block">
                        Kategori baru akan didaftarkan ke master kategori
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Nama Model Produk</label>
                <input 
                  type="text" 
                  required
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  placeholder="Contoh: Smartphone Nexus 10"
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="p-3 bg-slate-900/60 rounded-xl border border-slate-800 space-y-3">
                <span className="text-[11px] font-semibold text-emerald-400 block">Varian Pertama (SKU Master)</span>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">Kode SKU Unik</label>
                    <input 
                      type="text" 
                      required
                      value={variantSKU}
                      onChange={(e) => setVariantSKU(e.target.value)}
                      placeholder="WHP-Z1-BLK"
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">Nama Varian</label>
                    <input 
                      type="text" 
                      value={variantName}
                      onChange={(e) => setVariantName(e.target.value)}
                      placeholder="Matte Black 64GB"
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Harga Acuan Resmi (IDR)</label>
                  <div className="relative">
                    <span className="absolute left-3 top-2 text-xs font-mono text-emerald-400 font-bold">Rp</span>
                    <input 
                      type="text"
                      inputMode="numeric"
                      required
                      value={variantPrice ? formatNominalInput(variantPrice) : ''}
                      onChange={(e) => setVariantPrice(parseNominalInput(e.target.value))}
                      placeholder="Contoh: 799.000"
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-emerald-300 font-mono font-bold focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <span className="text-[10px] text-slate-400 font-mono mt-0.5 block">
                    {formatIDR(variantPrice)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-800">
                <button 
                  type="button" 
                  disabled={submitting}
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl text-xs text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button 
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-emerald-600/30 flex items-center space-x-2 disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <span>Simpan Master Produk</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Edit Master Produk */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-lg p-6 rounded-3xl border border-slate-700 shadow-2xl relative max-h-[90vh] overflow-y-auto animate-fade-in">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center space-x-2">
                <div className="w-7 h-7 rounded-lg bg-emerald-600/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                  <Pencil className="w-3.5 h-3.5" />
                </div>
                <h3 className="text-base font-bold text-white">Edit Master Produk</h3>
              </div>
              <button 
                type="button" 
                onClick={() => setEditingProduct(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-400 mb-4">
              Perubahan nama model, brand, kategori, atau status akan langsung tersinkronisasi ke seluruh database.
            </p>

            <form onSubmit={handleUpdateProduct} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Brand / Merek Dropdown */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-medium text-slate-300">Brand / Merek</label>
                    {editBrandOption === '__ADD_NEW__' && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditBrandOption(editingProduct.brand || distinctBrands[0] || 'Nexus');
                          setEditCustomBrand('');
                        }}
                        className="text-[10px] text-slate-400 hover:text-rose-400 transition-colors cursor-pointer"
                      >
                        Batal
                      </button>
                    )}
                  </div>
                  <select 
                    value={editBrandOption}
                    onChange={(e) => {
                      setEditBrandOption(e.target.value);
                      if (e.target.value !== '__ADD_NEW__') {
                        setEditCustomBrand('');
                      }
                    }}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                  >
                    {distinctBrands.map((b) => (
                      <option key={b} value={b} className="bg-slate-900 text-white">
                        {b}
                      </option>
                    ))}
                    <option value="__ADD_NEW__" className="bg-slate-900 text-emerald-400 font-bold">
                      + Tambah Brand Baru (Add New Brand)...
                    </option>
                  </select>

                  {editBrandOption === '__ADD_NEW__' && (
                    <div className="mt-2 animate-fade-in space-y-1">
                      <input 
                        type="text" 
                        required
                        autoFocus
                        value={editCustomBrand}
                        onChange={(e) => setEditCustomBrand(e.target.value)}
                        placeholder="Ketik nama brand baru..."
                        className="w-full bg-slate-950 border border-emerald-500/70 rounded-xl px-3 py-1.5 text-xs text-emerald-300 placeholder-slate-500 focus:outline-none focus:border-emerald-400 shadow-inner"
                      />
                    </div>
                  )}
                </div>

                {/* Kategori Produk Dropdown */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-medium text-slate-300">Kategori Produk</label>
                    {editCategoryOption === '__ADD_NEW__' && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditCategoryOption(editingProduct.category?.category_name || allCategories[0] || 'Smartphones');
                          setEditCustomCategory('');
                        }}
                        className="text-[10px] text-slate-400 hover:text-rose-400 transition-colors cursor-pointer"
                      >
                        Batal
                      </button>
                    )}
                  </div>
                  <select 
                    value={editCategoryOption}
                    onChange={(e) => {
                      setEditCategoryOption(e.target.value);
                      if (e.target.value !== '__ADD_NEW__') {
                        setEditCustomCategory('');
                      }
                    }}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                  >
                    {allCategories.map((c) => (
                      <option key={c} value={c} className="bg-slate-900 text-white">
                        {c}
                      </option>
                    ))}
                    <option value="__ADD_NEW__" className="bg-slate-900 text-emerald-400 font-bold">
                      + Tambah Kategori Baru (Add New Category)...
                    </option>
                  </select>

                  {editCategoryOption === '__ADD_NEW__' && (
                    <div className="mt-2 animate-fade-in space-y-1">
                      <input 
                        type="text" 
                        required
                        autoFocus
                        value={editCustomCategory}
                        onChange={(e) => setEditCustomCategory(e.target.value)}
                        placeholder="Ketik kategori baru..."
                        className="w-full bg-slate-950 border border-emerald-500/70 rounded-xl px-3 py-1.5 text-xs text-emerald-300 placeholder-slate-500 focus:outline-none focus:border-emerald-400 shadow-inner"
                      />
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Nama Model Produk</label>
                <input 
                  type="text" 
                  required
                  value={editProductName}
                  onChange={(e) => setEditProductName(e.target.value)}
                  placeholder="Contoh: Smartphone Nexus 10"
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              {/* Status Aktif */}
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Status Publikasi Master</label>
                <div className="flex items-center space-x-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setEditProductIsActive(true)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                      editProductIsActive 
                        ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40 shadow-sm' 
                        : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
                    }`}
                  >
                    ● Aktif (Tersedia)
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditProductIsActive(false)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                      !editProductIsActive 
                        ? 'bg-rose-500/20 text-rose-400 border-rose-500/40 shadow-sm' 
                        : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
                    }`}
                  >
                    ○ Non-Aktif (Diarsipkan)
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-slate-800">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleDeleteProduct(editingProduct.id, editingProduct.name)}
                  className="px-3 py-2 rounded-xl text-xs text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 border border-rose-500/20 transition-colors flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
                  title="Hapus master produk ini beserta seluruh variannya"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus Produk</span>
                </button>

                <div className="flex items-center space-x-2">
                  <button 
                    type="button" 
                    disabled={submitting}
                    onClick={() => setEditingProduct(null)}
                    className="px-4 py-2 rounded-xl text-xs text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    Batal
                  </button>
                  <button 
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-emerald-600/30 flex items-center space-x-2 disabled:opacity-60 cursor-pointer"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Menyimpan...</span>
                      </>
                    ) : (
                      <span>Simpan Perubahan</span>
                    )}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Edit Varian & Harga */}
      {editingVariant && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-md p-6 rounded-3xl border border-slate-700 shadow-2xl relative animate-fade-in">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center space-x-2">
                <div className="w-7 h-7 rounded-lg bg-emerald-600/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                  <Pencil className="w-3.5 h-3.5" />
                </div>
                <h3 className="text-base font-bold text-white">Edit Varian & Harga Acuan</h3>
              </div>
              <button 
                type="button" 
                onClick={() => setEditingVariant(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-400 mb-4">
              Perubahan harga acuan resmi akan menjadi patokan dasar perhitungan sell-out di seluruh laporan penjualan.
            </p>

            <form onSubmit={handleUpdateVariant} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Kode SKU Master (Unik)</label>
                <input 
                  type="text" 
                  required
                  value={editVariantSku}
                  onChange={(e) => setEditVariantSku(e.target.value)}
                  placeholder="NEX10-128-BLK"
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono uppercase focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Nama Varian Produk</label>
                <input 
                  type="text" 
                  required
                  value={editVariantName}
                  onChange={(e) => setEditVariantName(e.target.value)}
                  placeholder="Nexus 10 128GB Midnight Black"
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Harga Acuan Resmi (IDR)</label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-xs font-mono text-emerald-400 font-bold">Rp</span>
                  <input 
                    type="text"
                    inputMode="numeric"
                    required
                    value={editVariantPrice ? formatNominalInput(editVariantPrice) : ''}
                    onChange={(e) => setEditVariantPrice(parseNominalInput(e.target.value))}
                    placeholder="Contoh: 1.500.000"
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-emerald-300 font-mono font-bold focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <span className="text-[10px] text-slate-400 font-mono mt-1 block">
                  {formatIDR(editVariantPrice)}
                </span>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Status Varian</label>
                <div className="flex items-center space-x-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setEditVariantIsActive(true)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                      editVariantIsActive 
                        ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40 shadow-sm' 
                        : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
                    }`}
                  >
                    ● Aktif
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditVariantIsActive(false)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                      !editVariantIsActive 
                        ? 'bg-rose-500/20 text-rose-400 border-rose-500/40 shadow-sm' 
                        : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
                    }`}
                  >
                    ○ Non-Aktif
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-800">
                <button 
                  type="button" 
                  disabled={submitting}
                  onClick={() => setEditingVariant(null)}
                  className="px-4 py-2 rounded-xl text-xs text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button 
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-emerald-600/30 flex items-center space-x-2 disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <span>Simpan Perubahan</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Tambah Varian Baru ke Produk Eksisting */}
      {addingVariantProduct && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-md p-6 rounded-3xl border border-slate-700 shadow-2xl relative animate-fade-in">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center space-x-2">
                <div className="w-7 h-7 rounded-lg bg-emerald-600/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                  <Plus className="w-3.5 h-3.5" />
                </div>
                <h3 className="text-base font-bold text-white">Tambah Varian Baru</h3>
              </div>
              <button 
                type="button" 
                onClick={() => setAddingVariantProduct(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-400 mb-4">
              Menambahkan SKU varian baru untuk master model: <strong className="text-emerald-400 font-bold">{addingVariantProduct.name}</strong> (Brand: {addingVariantProduct.brand || 'Nexus'}).
            </p>

            <form onSubmit={handleSaveNewVariant} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Kode SKU Unik</label>
                <input 
                  type="text" 
                  required
                  autoFocus
                  value={newVariantSku}
                  onChange={(e) => setNewVariantSku(e.target.value)}
                  placeholder="Contoh: NEX10-512-GLD"
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono uppercase focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Nama Varian Produk</label>
                <input 
                  type="text" 
                  required
                  value={newVariantName}
                  onChange={(e) => setNewVariantName(e.target.value)}
                  placeholder="Contoh: Nexus 10 512GB Sunset Gold"
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Harga Acuan Resmi (IDR)</label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-xs font-mono text-emerald-400 font-bold">Rp</span>
                  <input 
                    type="text"
                    inputMode="numeric"
                    required
                    value={newVariantPrice ? formatNominalInput(newVariantPrice) : ''}
                    onChange={(e) => setNewVariantPrice(parseNominalInput(e.target.value))}
                    placeholder="Contoh: 7.500.000"
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-emerald-300 font-mono font-bold focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <span className="text-[10px] text-slate-400 font-mono mt-1 block">
                  {formatIDR(newVariantPrice)}
                </span>
              </div>

              <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-800">
                <button 
                  type="button" 
                  disabled={submitting}
                  onClick={() => setAddingVariantProduct(null)}
                  className="px-4 py-2 rounded-xl text-xs text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button 
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-emerald-600/30 flex items-center space-x-2 disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <span>+ Tambah Varian</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
