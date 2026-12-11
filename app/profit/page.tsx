'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { supabase } from '../supabase';
import Footer from '../components/Footer';

const glass = 'bg-black/30 backdrop-blur-[3px] border border-white/15';
const menuItem =
  'flex items-center gap-3 px-4 py-3 text-gray-200 hover:bg-white/10 hover:text-white rounded-lg transition-colors';

const PASS_KEY = 'marium_pos_pass';
const AUTH_KEY = 'marium_pos_auth';

type PeriodFilter = 'ALL' | 'TODAY' | 'WEEK' | 'MONTH';

const parseSaleDate = (rawDate?: string | null) => {
  if (!rawDate) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
    const [y, m, d] = rawDate.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  const dt = new Date(rawDate);
  if (Number.isNaN(dt.getTime())) return null;
  return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
};

const getSupplierLabel = (product: any) => {
  if (!product) return 'উল্লেখ নেই';
  return (
    product.supplier ||
    product.supplier_name ||
    product.vendor ||
    product.vendor_name ||
    product.source ||
    'উল্লেখ নেই'
  );
};

export default function ProfitPage() {
  const [authChecked, setAuthChecked] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [rows, setRows] = useState<any[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<string>('ALL');
  const [searchCustomer, setSearchCustomer] = useState<string>('');
  const [period, setPeriod] = useState<PeriodFilter>('ALL');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const savedPass = localStorage.getItem(PASS_KEY);
    const isLoggedIn = localStorage.getItem(AUTH_KEY) === 'yes';
    setUnlocked(Boolean(savedPass && isLoggedIn));
    setAuthChecked(true);
  }, []);

  useEffect(() => {
    if (unlocked) {
      fetchProfitData();
    }
  }, [unlocked]);

  const fetchProfitData = async () => {
    setLoading(true);
    setErrorMsg('');

    const { data, error } = await supabase
      .from('sale_items')
      .select(`
        id,
        qty,
        unit_price,
        total_price,
        unit_cost,
        products ( * ),
        product_serials ( serial_no ),
        sales (
          id,
          sale_date,
          created_at,
          customers ( name, phone )
        )
      `)
      .order('id', { ascending: false });

    if (error) {
      setErrorMsg(`প্রফিট ডেটা লোড করতে সমস্যা হয়েছে: ${error.message}`);
      setLoading(false);
      return;
    }

    setRows(data || []);
    setLoading(false);
  };

  const itemsList = useMemo(() => {
    return rows.map((item) => {
      const customerName = item.sales?.customers?.name || 'সাধারণ কাস্টমার';
      const productName = item.products?.name || 'Unnamed Product';
      const supplierName = getSupplierLabel(item.products);
      const qty = Number(item.qty || 1);
      const unitCost = Number(item.unit_cost ?? item.products?.purchase_price ?? 0);
      const unitSell = Number(item.unit_price ?? 0);
      const productCost = unitCost * qty;
      const productSell =
        item.total_price !== undefined && item.total_price !== null
          ? Number(item.total_price)
          : unitSell * qty;
      const itemProfit = productSell - productCost;
      const saleDateObj = parseSaleDate(item.sales?.sale_date || item.sales?.created_at);

      return {
        id: item.id,
        customerName,
        productName,
        supplierName,
        qty,
        productCost,
        productSell,
        itemProfit,
        saleDateObj,
        saleDateText: item.sales?.sale_date || '',
      };
    });
  }, [rows]);

  const periodFilteredItems = useMemo(() => {
    if (period === 'ALL') return itemsList;

    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const dayMs = 24 * 60 * 60 * 1000;

    return itemsList.filter((r) => {
      if (!r.saleDateObj) return false;
      const itemTime = r.saleDateObj.getTime();

      if (period === 'TODAY') {
        return itemTime === todayStart;
      }
      if (period === 'WEEK') {
        return itemTime >= todayStart - 6 * dayMs && itemTime <= todayStart;
      }
      if (period === 'MONTH') {
        return itemTime >= todayStart - 29 * dayMs && itemTime <= todayStart;
      }
      return true;
    });
  }, [itemsList, period]);

  const customerNames = useMemo(() => {
    const set = new Set<string>();
    for (const r of periodFilteredItems) {
      set.add(r.customerName);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [periodFilteredItems]);

  useEffect(() => {
    if (selectedCustomer !== 'ALL' && !customerNames.includes(selectedCustomer)) {
      setSelectedCustomer('ALL');
    }
  }, [customerNames, selectedCustomer]);

  const filteredCustomers = useMemo(() => {
    const q = searchCustomer.trim().toLowerCase();
    if (!q) return customerNames;
    return customerNames.filter((n) => n.toLowerCase().includes(q));
  }, [customerNames, searchCustomer]);

  const visibleItems = useMemo(() => {
    if (selectedCustomer === 'ALL') return periodFilteredItems;
    return periodFilteredItems.filter((r) => r.customerName === selectedCustomer);
  }, [periodFilteredItems, selectedCustomer]);

  const totals = useMemo(() => {
    const totalCost = visibleItems.reduce((sum, r) => sum + r.productCost, 0);
    const totalSell = visibleItems.reduce((sum, r) => sum + r.productSell, 0);
    const totalProfit = totalSell - totalCost;
    return { totalCost, totalSell, totalProfit };
  }, [visibleItems]);

  const periodLabel =
    period === 'TODAY'
      ? 'আজকের'
      : period === 'WEEK'
      ? 'গত ৭ দিনের (সপ্তাহ)'
      : period === 'MONTH'
      ? 'গত ৩০ দিনের (মাস)'
      : 'সব সময়ের';

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#0f172a] text-white flex items-center justify-center">
        লোড হচ্ছে...
      </div>
    );
  }

  if (!unlocked) {
    return (
      <div className="min-h-screen bg-[#0f172a] text-white flex items-center justify-center p-4">
        <div className="max-w-sm w-full bg-black/50 border border-white/15 rounded-2xl p-6 text-center space-y-4">
          <h2 className="text-lg font-bold text-white">আগে লগইন করুন</h2>
          <p className="text-xs text-gray-300">
            Profit দেখতে ড্যাশবোর্ড থেকে একবার পাসওয়ার্ড দিয়ে লগইন করুন।
          </p>
          <Link
            href="/dashboard"
            className="inline-block w-full bg-blue-600 hover:bg-blue-700 py-2.5 rounded-lg font-bold text-sm"
          >
            Login পেজে যান
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#0f172a] text-white relative font-sans">
      <div
        className="fixed inset-0 z-0"
        style={{
          backgroundImage: "url('/bg-banner.jpg')",
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          opacity: 0.25,
        }}
      ></div>
      <div
        className="fixed inset-0 z-0"
        style={{
          background:
            'linear-gradient(to bottom, rgba(15,23,42,0.55), rgba(15,23,42,0.35) 50%, rgba(15,23,42,0.75))',
        }}
      ></div>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 md:hidden flex">
          <div className="fixed inset-0 bg-black/60" onClick={() => setMobileMenuOpen(false)}></div>
          <aside className={`relative z-50 w-64 ${glass} h-full flex flex-col p-3`}>
            <div className="p-3 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 bg-blue-600 rounded-lg flex items-center justify-center font-bold text-lg">
                  M
                </div>
                <div>
                  <h1 className="font-bold text-sm">Marium Computer</h1>
                  <p className="text-[11px] text-gray-300">POS & Inventory</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="text-gray-300 hover:text-white px-2 py-1 rounded bg-white/10 text-xs"
              >
                ✕
              </button>
            </div>
            <nav className="mt-4 space-y-1">
              <Link href="/dashboard" className={menuItem} onClick={() => setMobileMenuOpen(false)}>
                <span>🏠</span> Dashboard
              </Link>
              <Link href="/sales" className={menuItem} onClick={() => setMobileMenuOpen(false)}>
                <span>🧾</span> Sales History
              </Link>
              <Link href="/items" className={menuItem} onClick={() => setMobileMenuOpen(false)}>
                <span>📋</span> Total Items
              </Link>
              <Link href="/stock" className={menuItem} onClick={() => setMobileMenuOpen(false)}>
                <span>📦</span> Stock & Inventory
              </Link>
              <Link href="/customers" className={menuItem} onClick={() => setMobileMenuOpen(false)}>
                <span>👥</span> Customer Ledger
              </Link>
              <Link
                href="/profit"
                className="flex items-center gap-3 px-4 py-3 bg-blue-600/30 text-blue-300 font-medium rounded-lg border border-blue-500/40"
                onClick={() => setMobileMenuOpen(false)}
              >
                <span>📊</span> Profit
              </Link>
            </nav>
          </aside>
        </div>
      )}

      <div className="relative z-10 flex flex-1 min-h-0">
        <aside className={`hidden md:flex w-64 ${glass} border-y-0 border-l-0 flex-col shrink-0`}>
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
              <Link href="/items" className={menuItem}>
                <span className="text-lg">📋</span> Total Items
              </Link>
              <Link href="/stock" className={menuItem}>
                <span className="text-lg">📦</span> Stock & Inventory
              </Link>
              <Link href="/customers" className={menuItem}>
                <span className="text-lg">👥</span> Customer Ledger
              </Link>
              <Link
                href="/profit"
                className="flex items-center gap-3 px-4 py-3 bg-blue-600/30 text-blue-300 font-medium rounded-lg border border-blue-500/40"
              >
                <span className="text-lg">📊</span> Profit
              </Link>
            </nav>
          </div>
        </aside>

        <div className="flex-1 flex flex-col min-w-0">
          <header className={`${glass} border-x-0 border-t-0 p-4 flex flex-wrap justify-between items-center gap-3`}>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="md:hidden bg-white/10 hover:bg-white/20 border border-white/15 px-3 py-2 rounded-lg text-sm font-bold"
              >
                ☰
              </button>
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-white">Profit</h2>
                <p className="text-xs sm:text-sm text-gray-300">
                  কাস্টমারভিত্তিক ও সময়ভিত্তিক বিক্রয়, ক্রয় মূল্য ও লাভের হিসাব
                </p>
              </div>
            </div>

            <Link
              href="/dashboard"
              className="bg-gray-700/80 hover:bg-gray-600 text-white px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition"
            >
              ড্যাশবোর্ডে ফিরুন
            </Link>
          </header>

          <main className="flex-1 p-4 sm:p-6">
            <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className={`lg:col-span-4 ${glass} rounded-xl p-4 flex flex-col max-h-[72vh]`}>
                <h3 className="text-base font-bold text-white mb-3">
                  কাস্টমার তালিকা ({customerNames.length})
                </h3>

                <input
                  type="text"
                  value={searchCustomer}
                  onChange={(e) => setSearchCustomer(e.target.value)}
                  placeholder="কাস্টমারের নাম খুঁজুন..."
                  className="w-full bg-black/35 border border-white/15 rounded-lg py-2 px-3 text-sm text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 mb-3"
                />

                <div className="overflow-y-auto space-y-1.5 pr-1">
                  <button
                    type="button"
                    onClick={() => setSelectedCustomer('ALL')}
                    className={`w-full text-left px-3.5 py-2.5 rounded-lg text-sm font-semibold transition ${
                      selectedCustomer === 'ALL'
                        ? 'bg-blue-600/40 text-blue-200 border border-blue-400/50'
                        : 'bg-black/20 text-gray-200 hover:bg-white/10'
                    }`}
                  >
                    সব কাস্টমার (All Customers)
                  </button>

                  {filteredCustomers.map((name) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => setSelectedCustomer(name)}
                      className={`w-full text-left px-3.5 py-2.5 rounded-lg text-sm font-medium transition ${
                        selectedCustomer === name
                          ? 'bg-blue-600/40 text-blue-200 border border-blue-400/50'
                          : 'bg-black/20 text-gray-200 hover:bg-white/10'
                      }`}
                    >
                      {name}
                    </button>
                  ))}
                </div>
              </div>

              <div className={`lg:col-span-8 ${glass} rounded-xl p-4 sm:p-5 flex flex-col justify-between`}>
                <div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 mb-4 border-b border-white/10">
                    <div>
                      <h3 className="text-base sm:text-lg font-bold text-white">
                        {selectedCustomer === 'ALL'
                          ? `${periodLabel} সব কাস্টমারের বিক্রয় ও লাভের বিবরণ`
                          : `${periodLabel} ${selectedCustomer}-এর বিক্রয় ও লাভের বিবরণ`}
                      </h3>
                      <p className="text-xs text-gray-300">
                        মোট বিক্রিত আইটেম: {visibleItems.length} টি
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 bg-black/35 p-1 rounded-lg border border-white/10">
                      {(
                        [
                          { key: 'TODAY', label: 'আজ' },
                          { key: 'WEEK', label: 'সপ্তাহ (৭ দিন)' },
                          { key: 'MONTH', label: 'মাস (৩০ দিন)' },
                          { key: 'ALL', label: 'সব সময়' },
                        ] as { key: PeriodFilter; label: string }[]
                      ).map((tab) => (
                        <button
                          key={tab.key}
                          type="button"
                          onClick={() => setPeriod(tab.key)}
                          className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition ${
                            period === tab.key
                              ? 'bg-blue-600 text-white shadow'
                              : 'text-gray-300 hover:text-white hover:bg-white/10'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {errorMsg && (
                    <div className="mb-4 px-4 py-2.5 rounded-lg bg-red-500/20 border border-red-400/30 text-red-200 text-sm">
                      {errorMsg}
                    </div>
                  )}

                  {loading ? (
                    <p className="text-gray-200 py-8 text-center">লোড হচ্ছে...</p>
                  ) : visibleItems.length === 0 ? (
                    <p className="text-gray-300 py-8 text-center">
                      এই সময় বা কাস্টমারের কোনো বিক্রয় তথ্য পাওয়া যায়নি।
                    </p>
                  ) : (
                    <div className="space-y-3 max-h-[48vh] overflow-y-auto pr-1">
                      {visibleItems.map((item) => (
                        <div
                          key={item.id}
                          className="bg-black/25 border border-white/10 rounded-lg p-3.5 sm:p-4"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                            <div className="space-y-1 text-sm">
                              <p className="font-bold text-sky-300">
                                Product Name :{' '}
                                <span className="text-white">{item.productName}</span>{' '}
                                <span className="text-xs text-gray-300">({item.qty} pcs)</span>
                              </p>
                              <p className="text-violet-300">
                                Supplier :{' '}
                                <strong className="text-white">{item.supplierName}</strong>
                              </p>
                              <p className="text-amber-300">
                                Product Cost :{' '}
                                <strong className="text-white">
                                  ৳ {item.productCost.toLocaleString()}
                                </strong>
                              </p>
                              <p className="text-blue-300">
                                Product Sell :{' '}
                                <strong className="text-white">
                                  ৳ {item.productSell.toLocaleString()}
                                </strong>
                              </p>
                            </div>

                            <div className="sm:text-right pt-2 sm:pt-0 border-t sm:border-t-0 border-white/10">
                              <span className="text-xs text-gray-300 block">
                                {item.saleDateText ? `তারিখ: ${item.saleDateText}` : 'এই আইটেমে লাভ'}
                              </span>
                              <span
                                className={`text-base font-bold ${
                                  item.itemProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                                }`}
                              >
                                {item.itemProfit >= 0 ? '+' : ''}৳ {item.itemProfit.toLocaleString()}
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-5 pt-4 border-t border-white/20 bg-black/40 rounded-xl p-4 space-y-2">
                  <div className="flex justify-between items-center text-sm sm:text-base">
                    <span className="text-amber-300 font-semibold">Total Cost ({periodLabel})</span>
                    <span className="font-bold text-white">
                      ৳ {totals.totalCost.toLocaleString()}
                    </span>
                  </div>

                  <div className="flex justify-between items-center text-sm sm:text-base">
                    <span className="text-blue-300 font-semibold">Total Sell ({periodLabel})</span>
                    <span className="font-bold text-white">
                      ৳ {totals.totalSell.toLocaleString()}
                    </span>
                  </div>

                  <div className="flex justify-between items-center text-base sm:text-lg pt-2 border-t border-white/15">
                    <span className="text-emerald-300 font-bold">Total Profit ({periodLabel})</span>
                    <span
                      className={`font-extrabold ${
                        totals.totalProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      ৳ {totals.totalProfit.toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </main>
        </div>
      </div>

      <Footer />
    </div>
  );
}