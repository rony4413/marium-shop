'use client';

import { Suspense, useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '../../supabase';
import Footer from '../../components/Footer';

const glass = 'bg-black/30 backdrop-blur-[3px] border border-white/15';
const menuItem =
  'flex items-center gap-3 px-4 py-3 text-gray-200 hover:bg-white/10 hover:text-white rounded-lg transition-colors';

const getSupplierName = (product: any) => {
  if (!product) return 'N/A';
  return product.supplier || product.supplier_name || 'N/A';
};

function ItemDetailsContent() {
  const params = useParams();
  const router = useRouter();
  const productId = params?.id as string;

  const [product, setProduct] = useState<any>(null);
  const [serials, setSerials] = useState<any[]>([]);
  const [salesHistory, setSalesHistory] = useState<any[]>([]);
  const [editingId, setEditingId] = useState<string | number | null>(null);
  const [editValue, setEditValue] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | number | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [prodEditOpen, setProdEditOpen] = useState(false);
  const [prodEditName, setProdEditName] = useState('');
  const [prodEditSupplier, setProdEditSupplier] = useState('');
  const [prodEditStock, setProdEditStock] = useState('0');
  const [prodEditPurchasePrice, setProdEditPurchasePrice] = useState('0');
  const [prodEditSellPrice, setProdEditSellPrice] = useState('0');
  const [savingProductEdit, setSavingProductEdit] = useState(false);
  const [deletingProductItem, setDeletingProductItem] = useState(false);
  const [isEditingProduct, setIsEditingProduct] = useState(false);
  const [editName, setEditName] = useState('');
  const [editSupplier, setEditSupplier] = useState('');
  const [editStock, setEditStock] = useState('');
  const [editPurchasePrice, setEditPurchasePrice] = useState('');
  const [editSellPrice, setEditSellPrice] = useState('');
  const [savingProduct, setSavingProduct] = useState(false);
  const [deletingProduct, setDeletingProduct] = useState(false);

  useEffect(() => {
    if (productId) {
      loadData(productId);
    }
  }, [productId]);

  const loadData = async (id: string) => {
    setLoading(true);
    setStatusMsg('');

    const { data: prodData, error: prodError } = await supabase
      .from('products')
      .select('*')
      .eq('id', id)
      .single();

    if (prodError || !prodData) {
      setStatusMsg('পণ্যটি খুঁজে পাওয়া যায়নি।');
      setLoading(false);
      return;
    }

    setProduct(prodData);

    const { data: serialData, error: serialError } = await supabase
      .from('product_serials')
      .select('*')
      .eq('product_id', id)
      .order('id', { ascending: true });

    if (serialError) {
      setStatusMsg(serialError.message);
    } else {
      setSerials(serialData || []);
    }

    // এই পণ্যের বিক্রির হিস্ট্রি আনা
    const { data: itemRows } = await supabase
      .from('sale_items')
      .select('*')
      .eq('product_id', id)
      .order('id', { ascending: false });

    if (itemRows && itemRows.length > 0) {
      const saleIds = Array.from(new Set(itemRows.map((r: any) => r.sale_id).filter(Boolean)));
      let salesMap: Record<string, any> = {};
      let customersMap: Record<string, any> = {};

      if (saleIds.length > 0) {
        const { data: salesRows } = await supabase.from('sales').select('*').in('id', saleIds);
        (salesRows || []).forEach((s: any) => {
          salesMap[s.id] = s;
        });

        const customerIds = Array.from(
          new Set((salesRows || []).map((s: any) => s.customer_id).filter(Boolean))
        );
        if (customerIds.length > 0) {
          const { data: custRows } = await supabase
            .from('customers')
            .select('id, name, phone')
            .in('id', customerIds);
          (custRows || []).forEach((c: any) => {
            customersMap[c.id] = c;
          });
        }
      }

      const serialMap: Record<string, string> = {};
      (serialData || []).forEach((s: any) => {
        serialMap[s.id] = s.serial_no;
      });

      const enriched = itemRows.map((it: any) => {
        const sale = salesMap[it.sale_id] || {};
        const cust = customersMap[sale.customer_id] || null;
        return {
          ...it,
          saleDate: sale.sale_date || 'N/A',
          customerName: cust?.name || 'General Customer',
          customerPhone: cust?.phone || '',
          serialNo: serialMap[it.serial_id] || '',
        };
      });

      setSalesHistory(enriched);
    } else {
      setSalesHistory([]);
    }

    setLoading(false);
  };

  const handleEditStart = (serialRow: any) => {
    setEditingId(serialRow.id);
    setEditValue(serialRow.serial_no || '');
    setStatusMsg('');
  };

  const handleEditCancel = () => {
    setEditingId(null);
    setEditValue('');
  };

  const handleSaveEdit = async (serialId: string | number) => {
    const trimmed = editValue.trim();
    if (!trimmed) {
      setStatusMsg('সিরিয়াল নম্বর ফাঁকা রাখা যাবে না।');
      return;
    }

    setBusyId(serialId);
    setStatusMsg('');

    const { error } = await supabase
      .from('product_serials')
      .update({ serial_no: trimmed })
      .eq('id', serialId);

    if (error) {
      setStatusMsg(`এডিট ব্যর্থ হয়েছে: ${error.message}`);
    } else {
      setSerials((prev) =>
        prev.map((row) => (row.id === serialId ? { ...row, serial_no: trimmed } : row))
      );
      setEditingId(null);
      setEditValue('');
      setStatusMsg('সিরিয়াল নম্বর আপডেট হয়েছে।');
    }

    setBusyId(null);
  };

  const handleDelete = async (serialId: string | number) => {
    const ok = window.confirm('এই সিরিয়াল নম্বরটি ডিলিট করলে স্টক ১ কমবে। আপনি কি নিশ্চিত?');
    if (!ok) return;

    setBusyId(serialId);
    setStatusMsg('');

    const { error: delError } = await supabase
      .from('product_serials')
      .delete()
      .eq('id', serialId);

    if (delError) {
      setStatusMsg(`ডিলিট ব্যর্থ হয়েছে: ${delError.message}`);
      setBusyId(null);
      return;
    }

    const currentStock = Number(product?.stock_qty || 0);
    const nextStock = Math.max(0, currentStock - 1);

    const { error: stockError } = await supabase
      .from('products')
      .update({ stock_qty: nextStock })
      .eq('id', productId);

    if (stockError) {
      setStatusMsg(`সিরিয়াল ডিলিট হয়েছে, কিন্তু স্টক আপডেটে সমস্যা: ${stockError.message}`);
    } else {
      setProduct((prev: any) => (prev ? { ...prev, stock_qty: nextStock } : prev));
      setStatusMsg('সিরিয়াল ডিলিট হয়েছে এবং স্টক ১ কমানো হয়েছে।');
    }

    setSerials((prev) => prev.filter((row) => row.id !== serialId));
    setBusyId(null);
  };

  const purchasePrice = Number(product?.purchase_price || 0);
  const sellPrice = Number(product?.sell_price || 0);
  const unitProfit = sellPrice - purchasePrice;
  const supplierName = getSupplierName(product);

  const openEditProduct = () => {
    if (!product) return;
    setEditName(product.name || '');
    setEditSupplier(product.supplier || product.supplier_name || '');
    setEditStock(String(product.stock_qty ?? 0));
    setEditPurchasePrice(String(product.purchase_price ?? 0));
    setEditSellPrice(String(product.sell_price ?? 0));
    setIsEditingProduct(true);
  };

  const handleSaveProduct = async () => {
    if (!product) return;
    if (!editName.trim()) {
      alert('পণ্যের নাম খালি রাখা যাবে না।');
      return;
    }
    setSavingProduct(true);
    setStatusMsg('');

    const payload: any = {
      name: editName.trim(),
      stock_qty: Math.max(0, Number(editStock || 0)),
      purchase_price: Math.max(0, Number(editPurchasePrice || 0)),
      sell_price: Math.max(0, Number(editSellPrice || 0)),
    };
    if ('supplier' in product || !('supplier_name' in product)) {
      payload.supplier = editSupplier.trim() || null;
    } else {
      payload.supplier_name = editSupplier.trim() || null;
    }

    const { error } = await supabase
      .from('products')
      .update(payload)
      .eq('id', product.id);

    setSavingProduct(false);
    if (error) {
      alert('আপডেট করতে সমস্যা হয়েছে: ' + error.message);
      return;
    }
    setIsEditingProduct(false);
    await loadData(String(product.id));
    setStatusMsg('পণ্যটি সফলভাবে আপডেট করা হয়েছে।');
  };

  const handleDeleteProduct = async () => {
    if (!product) return;
    if (salesHistory.length > 0) {
      alert('এই পণ্যটির বিক্রির হিস্ট্রি আছে, তাই সরাসরি ডিলিট করা যাবে না। চাইলে Edit করে স্টক 0 করে রাখতে পারেন।');
      return;
    }
    const ok = window.confirm(`"${product.name}" এবং এর সব সিরিয়াল নম্বর স্থায়ীভাবে ডিলিট করতে চান?`);
    if (!ok) return;

    setDeletingProduct(true);
    const { error: serErr } = await supabase
      .from('product_serials')
      .delete()
      .eq('product_id', product.id);
    if (serErr) {
      setDeletingProduct(false);
      alert('সিরিয়াল ডিলিট করতে সমস্যা হয়েছে: ' + serErr.message);
      return;
    }

    const { error: prodErr } = await supabase
      .from('products')
      .delete()
      .eq('id', product.id);
    setDeletingProduct(false);
    if (prodErr) {
      alert('পণ্যটি ডিলিট করতে সমস্যা হয়েছে: ' + prodErr.message);
      return;
    }

    router.push('/items');
  };

  const openProductEditModal = () => {
    if (!product) return;
    setProdEditName(String(product.name ?? ''));
    setProdEditSupplier(String(product.supplier ?? product.supplier_name ?? ''));
    setProdEditStock(String(product.stock_qty ?? 0));
    setProdEditPurchasePrice(String(product.purchase_price ?? 0));
    setProdEditSellPrice(String(product.sell_price ?? 0));
    setProdEditOpen(true);
  };

  const handleUpdateProductItem = async (e: any) => {
    e?.preventDefault?.();
    if (!product) return;
    const trimmedName = prodEditName.trim();
    if (!trimmedName) {
      setStatusMsg('পণ্যের নাম খালি রাখা যাবে না।');
      return;
    }
    setSavingProductEdit(true);
    setStatusMsg('');

    const payload: Record<string, any> = {
      name: trimmedName,
      stock_qty: Math.max(0, Number(prodEditStock) || 0),
      purchase_price: Math.max(0, Number(prodEditPurchasePrice) || 0),
      sell_price: Math.max(0, Number(prodEditSellPrice) || 0),
    };
    if (Object.prototype.hasOwnProperty.call(product, 'supplier_name') && !Object.prototype.hasOwnProperty.call(product, 'supplier')) {
      payload.supplier_name = prodEditSupplier.trim() || null;
    } else {
      payload.supplier = prodEditSupplier.trim() || null;
    }

    const { error } = await supabase.from('products').update(payload).eq('id', product.id);
    setSavingProductEdit(false);
    if (error) {
      setStatusMsg('আপডেট ব্যর্থ: ' + error.message);
      return;
    }
    setProdEditOpen(false);
    await loadData(String(product.id));
    setStatusMsg('পণ্যের তথ্য সফলভাবে আপডেট হয়েছে।');
  };

  const handleDeleteProductItem = async () => {
    if (!product) return;
    if (salesHistory.length > 0) {
      setStatusMsg('এই পণ্যের বিক্রির হিস্ট্রি আছে, তাই ডিলিট করা যাবে না। স্টক 0 করে রাখতে Edit ব্যবহার করুন।');
      return;
    }
    if (!window.confirm(`"${product.name}" এবং এর সব সিরিয়াল নম্বর স্থায়ীভাবে ডিলিট করতে চান?`)) return;

    setDeletingProductItem(true);
    setStatusMsg('');

    const { error: serialErr } = await supabase.from('product_serials').delete().eq('product_id', product.id);
    if (serialErr) {
      setDeletingProductItem(false);
      setStatusMsg('সিরিয়াল ডিলিট ব্যর্থ: ' + serialErr.message);
      return;
    }
    const { error: prodErr } = await supabase.from('products').delete().eq('id', product.id);
    setDeletingProductItem(false);
    if (prodErr) {
      setStatusMsg('পণ্য ডিলিট ব্যর্থ: ' + prodErr.message);
      return;
    }
    router.push('/items');
  };
  return (
    <div className="min-h-screen md:h-screen flex flex-col md:overflow-hidden bg-[#0f172a] text-white relative font-sans">
      <div
        className="fixed inset-0 z-0"
        style={{
          backgroundImage: "url('/bg-banner.jpg')",
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          opacity: 0.6,
        }}
      ></div>
      <div
        className="fixed inset-0 z-0"
        style={{
          background:
            'linear-gradient(to bottom, rgba(15,23,42,0.35), rgba(15,23,42,0.15) 50%, rgba(15,23,42,0.55))',
        }}
      ></div>

      <div className="relative z-10 flex flex-1 min-h-0">
        <aside className={`hidden md:flex w-64 ${glass} border-y-0 border-l-0 flex-col shadow-2xl shrink-0`}>
          <div className="p-5 border-b border-white/10 flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center text-white font-bold text-xl shadow-lg">
              M
            </div>
            <div>
              <h1 className="font-bold text-white text-sm tracking-wide">Marium Computer</h1>
              <p className="text-xs text-gray-300">POS & Inventory System</p>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto py-4 px-2">
            <nav className="space-y-1">
              <Link href="/dashboard" className={menuItem}>
                <span className="text-lg">🏠</span> Dashboard
              </Link>
              <Link href="/sales" className={menuItem}>
                <span className="text-lg">🧾</span> Sales History
              </Link>
              <Link
                href="/items"
                className="flex items-center gap-3 px-4 py-3 bg-blue-600/30 text-blue-300 font-medium rounded-lg border border-blue-500/40"
              >
                <span className="text-lg">📋</span> Total Items
              </Link>
              <Link href="/stock" className={menuItem}>
                <span className="text-lg">📦</span> Stock & Inventory
              </Link>
              <Link href="/customers" className={menuItem}>
                <span className="text-lg">👥</span> Customer Ledger
              </Link>
              <Link href="/profit" className={menuItem}>
                <span className="text-lg">📊</span> Profit
              </Link>
            </nav>
          </div>
        </aside>

        <div className="flex-1 flex flex-col min-w-0 h-full md:overflow-hidden">
          <header className={`${glass} border-x-0 border-t-0 p-3 sm:p-4 flex justify-between items-center gap-2`}>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-white">
                {product ? product.name : 'Product Details'}
              </h2>
              <p className="text-xs sm:text-sm text-gray-300">
                সাপ্লায়ার: <span className="text-cyan-300 font-semibold">{supplierName}</span> | স্টক:{' '}
                {product ? `${product.stock_qty ?? 0} টি` : '...'} | সিরিয়াল: {serials.length} টি
              </p>
            </div>
            <button
              type="button"
              onClick={() => router.push('/items')}
              className="bg-white/10 hover:bg-white/20 border border-white/15 text-white px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition"
            >
              ← Total Items-এ ফিরুন
            </button>
          </header>

          <main className="flex-1 overflow-y-auto p-3 sm:p-6 space-y-6">
            {statusMsg && (
              <div className="max-w-5xl px-4 py-2.5 rounded-lg bg-blue-500/20 border border-blue-400/30 text-blue-200 text-sm">
                {statusMsg}
              </div>
            )}

            {loading ? (
              <div className={`${glass} rounded-xl p-6 max-w-5xl text-gray-200`}>লোড হচ্ছে...</div>
            ) : !product ? (
              <div className={`${glass} rounded-xl p-6 max-w-5xl text-red-300`}>পণ্য পাওয়া যায়নি।</div>
            ) : (
              <>
                {/* পণ্যের সামারি কার্ড */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 max-w-5xl">
                  <div className={`${glass} rounded-xl p-3.5`}>
                    <p className="text-xs text-gray-300">সাপ্লায়ার</p>
                    <p className="text-sm sm:text-base font-bold text-cyan-300 mt-1 truncate">
                      {supplierName}
                    </p>
                  </div>

                  <div className={`${glass} rounded-xl p-3.5`}>
                    <p className="text-xs text-gray-300">বর্তমান স্টক</p>
                    <p
                      className={`text-sm sm:text-base font-bold mt-1 ${
                        (product.stock_qty || 0) <= 0 ? 'text-red-400' : 'text-white'
                      }`}
                    >
                      {(product.stock_qty || 0) <= 0 ? 'স্টক আউট' : `${product.stock_qty} টি`}
                    </p>
                  </div>

                  <div className={`${glass} rounded-xl p-3.5`}>
                    <p className="text-xs text-gray-300">ক্রয় মূল্য</p>
                    <p className="text-sm sm:text-base font-bold text-white mt-1">
                      ৳ {purchasePrice.toLocaleString()}
                    </p>
                  </div>

                  <div className={`${glass} rounded-xl p-3.5`}>
                    <p className="text-xs text-gray-300">বিক্রয় মূল্য</p>
                    <p className="text-sm sm:text-base font-bold text-blue-300 mt-1">
                      ৳ {sellPrice.toLocaleString()}
                    </p>
                  </div>

                  <div className={`${glass} rounded-xl p-3.5 col-span-2 sm:col-span-1`}>
                    <p className="text-xs text-gray-300">প্রতি পিসে প্রফিট</p>
                    <p
                      className={`text-sm sm:text-base font-bold mt-1 ${
                        unitProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {unitProfit >= 0 ? '+' : ''}৳ {unitProfit.toLocaleString()}
                    </p>
                  </div>
                </div>

                {/* সিরিয়াল নম্বর তালিকা ও Edit/Delete */}
                <div className={`${glass} rounded-xl shadow-xl p-4 sm:p-5 max-w-5xl`}>
                  <h3 className="text-base sm:text-lg font-bold text-white mb-3">
                    সিরিয়াল নম্বর তালিকা ({serials.length} টি)
                  </h3>

                  {serials.length === 0 ? (
                    <p className="text-xs sm:text-sm text-gray-300">
                      এই পণ্যের কোনো সিরিয়াল নম্বর পাওয়া যায়নি।
                    </p>
                  ) : (
                    <div className="divide-y divide-white/10">
                      {serials.map((row, idx) => {
                        const isEditing = editingId === row.id;
                        const isBusy = busyId === row.id;

                        return (
                          <div
                            key={row.id}
                            className="py-3 px-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/5 rounded-lg"
                          >
                            <div className="flex items-center gap-3 flex-1">
                              <span className="text-xs text-gray-400 font-mono w-6">{idx + 1}.</span>

                              {isEditing ? (
                                <input
                                  type="text"
                                  value={editValue}
                                  onChange={(e) => setEditValue(e.target.value)}
                                  className="flex-1 max-w-sm bg-black/50 border border-blue-400 rounded px-3 py-1.5 text-sm text-white focus:outline-none"
                                />
                              ) : (
                                <span className="font-mono font-semibold text-white">
                                  {row.serial_no}
                                </span>
                              )}

                              {row.status && (
                                <span className="text-xs px-2 py-0.5 rounded bg-white/10 text-gray-200">
                                  {row.status}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2">
                              {isEditing ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleSaveEdit(row.id)}
                                    className="px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-semibold"
                                  >
                                    Save
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={handleEditCancel}
                                    className="px-3 py-1.5 rounded bg-gray-600 hover:bg-gray-500 disabled:opacity-50 text-xs font-semibold"
                                  >
                                    Cancel
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleEditStart(row)}
                                    className="px-3 py-1.5 rounded bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-xs font-semibold"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleDelete(row.id)}
                                    className="px-3 py-1.5 rounded bg-red-600 hover:bg-red-500 disabled:opacity-50 text-xs font-semibold"
                                  >
                                    {isBusy ? 'Deleting...' : 'Delete'}
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* এই পণ্যের বিক্রির হিস্ট্রি */}
                <div className={`${glass} rounded-xl shadow-xl p-4 sm:p-5 max-w-5xl`}>
                  <h3 className="text-base sm:text-lg font-bold text-white mb-3">
                    বিক্রির হিস্ট্রি ({salesHistory.length} টি রেকর্ড)
                  </h3>

                  {salesHistory.length === 0 ? (
                    <p className="text-xs sm:text-sm text-gray-300">
                      এই পণ্যটি এখনো বিক্রি হয়নি।
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[620px] text-left text-xs sm:text-sm text-white">
                        <thead>
                          <tr className="bg-black/40 text-gray-200">
                            <th className="p-3 rounded-l-lg">তারিখ</th>
                            <th className="p-3">ইনভয়েস</th>
                            <th className="p-3">কাস্টমার</th>
                            <th className="p-3">সাপ্লায়ার</th>
                            <th className="p-3">সিরিয়াল</th>
                            <th className="p-3">পরিমাণ</th>
                            <th className="p-3 rounded-r-lg text-right">মোট বিক্রি</th>
                          </tr>
                        </thead>
                        <tbody>
                          {salesHistory.map((item) => (
                            <tr key={item.id} className="border-b border-white/10 hover:bg-white/5">
                              <td className="p-3 whitespace-nowrap">{item.saleDate}</td>
                              <td className="p-3 text-blue-300 font-semibold whitespace-nowrap">
                                <Link href={`/sales/${item.sale_id}`} className="hover:underline">
                                  #INV-{item.sale_id}
                                </Link>
                              </td>
                              <td className="p-3">
                                {item.customerName}
                                {item.customerPhone && (
                                  <span className="block text-xs text-gray-400">
                                    {item.customerPhone}
                                  </span>
                                )}
                              </td>
                              <td className="p-3 text-cyan-300 whitespace-nowrap">{supplierName}</td>
                              <td className="p-3 font-mono text-xs">{item.serialNo || 'N/A'}</td>
                              <td className="p-3">{item.qty} টি</td>
                              <td className="p-3 text-right font-semibold text-blue-300">
                                ৳ {Number(item.total_price || 0).toLocaleString()}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </>
            )}
                  {product && (
          <div className={`${glass} rounded-xl p-4 mb-5 flex flex-wrap items-center justify-between gap-3`}>
            <div className="text-sm text-gray-200">
              পণ্য ম্যানেজমেন্ট: <span className="font-semibold text-white">{product.name}</span>
              {salesHistory.length > 0 && (
                <span className="ml-2 text-xs text-amber-300">(বিক্রির হিস্ট্রি আছে — ডিলিট লকড)</span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={openProductEditModal} className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium">
                Edit Item
              </button>
              <button
                type="button"
                onClick={handleDeleteProductItem}
                disabled={deletingProductItem || salesHistory.length > 0}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-medium"
              >
                {deletingProductItem ? 'Deleting...' : 'Delete Item'}
              </button>
            </div>
          </div>
        )}

        {prodEditOpen && product && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
            <form onSubmit={handleUpdateProductItem} className="w-full max-w-md rounded-2xl bg-slate-900 border border-white/20 p-5 text-white space-y-3">
              <h3 className="text-lg font-semibold">পণ্য এডিট করুন</h3>
              <div>
                <label className="block text-xs text-gray-300 mb-1">পণ্যের নাম</label>
                <input type="text" value={prodEditName} onChange={(e) => setProdEditName(e.target.value)} className="w-full rounded-lg bg-black/40 border border-white/20 px-3 py-2 text-sm" required />
              </div>
              <div>
                <label className="block text-xs text-gray-300 mb-1">সাপ্লায়ার</label>
                <input type="text" value={prodEditSupplier} onChange={(e) => setProdEditSupplier(e.target.value)} className="w-full rounded-lg bg-black/40 border border-white/20 px-3 py-2 text-sm" />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs text-gray-300 mb-1">স্টক</label>
                  <input type="number" min="0" value={prodEditStock} onChange={(e) => setProdEditStock(e.target.value)} className="w-full rounded-lg bg-black/40 border border-white/20 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs text-gray-300 mb-1">ক্রয় মূল্য</label>
                  <input type="number" min="0" value={prodEditPurchasePrice} onChange={(e) => setProdEditPurchasePrice(e.target.value)} className="w-full rounded-lg bg-black/40 border border-white/20 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs text-gray-300 mb-1">বিক্রয় মূল্য</label>
                  <input type="number" min="0" value={prodEditSellPrice} onChange={(e) => setProdEditSellPrice(e.target.value)} className="w-full rounded-lg bg-black/40 border border-white/20 px-3 py-2 text-sm" />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setProdEditOpen(false)} className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-sm">বাতিল</button>
                <button type="submit" disabled={savingProductEdit} className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-sm font-medium">
                  {savingProductEdit ? 'সেভ হচ্ছে...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        )}
      </main>
        </div>
      </div>

              {product && (
          <div className="flex flex-wrap items-center gap-3 my-4">
            <button
              type="button"
              onClick={openEditProduct}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors"
            >
              Edit Item
            </button>
            <button
              type="button"
              onClick={handleDeleteProduct}
              disabled={deletingProduct}
              className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-sm font-medium transition-colors"
            >
              {deletingProduct ? 'Deleting...' : 'Delete Item'}
            </button>
          </div>
        )}

        {isEditingProduct && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
            <div className="w-full max-w-md rounded-xl bg-gray-900 border border-white/20 p-5 text-white space-y-3">
              <h3 className="text-lg font-semibold">পণ্য এডিট করুন</h3>
              <div>
                <label className="block text-xs text-gray-300 mb-1">পণ্যের নাম</label>
                <input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full rounded-lg bg-black/40 border border-white/20 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-300 mb-1">সাপ্লায়ার</label>
                <input
                  value={editSupplier}
                  onChange={(e) => setEditSupplier(e.target.value)}
                  className="w-full rounded-lg bg-black/40 border border-white/20 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs text-gray-300 mb-1">স্টক</label>
                  <input
                    type="number"
                    min="0"
                    value={editStock}
                    onChange={(e) => setEditStock(e.target.value)}
                    className="w-full rounded-lg bg-black/40 border border-white/20 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-300 mb-1">ক্রয়মূল্য</label>
                  <input
                    type="number"
                    min="0"
                    value={editPurchasePrice}
                    onChange={(e) => setEditPurchasePrice(e.target.value)}
                    className="w-full rounded-lg bg-black/40 border border-white/20 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-300 mb-1">বিক্রয়মূল্য</label>
                  <input
                    type="number"
                    min="0"
                    value={editSellPrice}
                    onChange={(e) => setEditSellPrice(e.target.value)}
                    className="w-full rounded-lg bg-black/40 border border-white/20 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditingProduct(false)}
                  className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-sm"
                >
                  বাতিল
                </button>
                <button
                  type="button"
                  onClick={handleSaveProduct}
                  disabled={savingProduct}
                  className="px-4 py-2 rounded-lg bg-green-600 hover:bg-green-700 disabled:opacity-50 text-sm font-medium"
                >
                  {savingProduct ? 'সেভ হচ্ছে...' : 'Save Changes'}
                </button>
              </div>
            </div>
          </div>
        )}
<Footer />
    </div>
  );
}

export default function ItemDetailsPage() {
  return (
    <Suspense
      fallback={
        <div className="h-screen flex items-center justify-center bg-[#0f172a] text-white">
          লোড হচ্ছে...
        </div>
      }
    >
      <ItemDetailsContent />
    </Suspense>
  );
}

