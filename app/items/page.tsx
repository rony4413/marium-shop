'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { supabase } from '../supabase';
import Footer from '../components/Footer';

const glass = 'bg-black/30 backdrop-blur-[3px] border border-white/15';
const menuItem =
  'flex items-center gap-3 px-4 py-3 text-gray-200 hover:bg-white/10 hover:text-white rounded-lg transition-colors';

const PASS_KEY = 'marium_pos_pass';
const AUTH_KEY = 'marium_pos_auth';

const getSupplierName = (product: any) => {
  if (!product) return 'N/A';
  return product.supplier || product.supplier_name || 'N/A';
};

export default function Items() {
  const [authChecked, setAuthChecked] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [products, setProducts] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState('লোড হচ্ছে...');
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const savedPass = localStorage.getItem(PASS_KEY);
    const isLoggedIn = localStorage.getItem(AUTH_KEY) === 'yes';
    setUnlocked(Boolean(savedPass && isLoggedIn));
    setAuthChecked(true);
  }, []);

  useEffect(() => {
    if (!unlocked) return;
    const load = async () => {
      const { data, error } = await supabase
        .from('products')
        .select(`*, product_serials ( id, serial_no, status )`)
        .order('name');

      if (error) return setMessage(error.message);
      setProducts(data || []);
      setMessage('');
    };
    load();
  }, [unlocked]);

  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  const activeProducts = products.filter((p) => (p.stock_qty || 0) > 0);
  const total = activeProducts.length;
  const shown = activeProducts.filter((p) => {
    const q = search.toLowerCase();
    const nameMatch = (p.name || '').toLowerCase().includes(q);
    const supplierMatch = getSupplierName(p).toLowerCase().includes(q);
    return nameMatch || supplierMatch;
  });

  const dateText = now
    ? `${now.toLocaleDateString('bn-BD', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'Asia/Dhaka',
      })} | ${now.toLocaleTimeString('bn-BD', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
        timeZone: 'Asia/Dhaka',
      })}`
    : '';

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
            Total Items দেখতে ড্যাশবোর্ড থেকে একবার পাসওয়ার্ড দিয়ে লগইন করুন।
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
            'linear-gradient(to bottom, rgba(15,23,42,0.30), rgba(15,23,42,0.05) 50%, rgba(15,23,42,0.50))',
        }}
      ></div>

      {/* মোবাইল মেনু ড্রয়ার */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 md:hidden flex">
          <div className="fixed inset-0 bg-black/60" onClick={() => setMobileMenuOpen(false)}></div>
          <aside className={`relative z-50 w-64 ${glass} h-full flex flex-col shadow-2xl`}>
            <div className="p-4 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 bg-blue-600 rounded-lg flex items-center justify-center text-white font-bold text-lg">
                  M
                </div>
                <div>
                  <h1 className="font-bold text-white text-sm">Marium Computer</h1>
                  <p className="text-xs text-gray-300">POS & Inventory</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="px-2 py-1 rounded bg-white/10 text-xs"
              >
                ✕
              </button>
            </div>
            <div className="flex-1 overflow-y-auto py-4 px-2">
              <nav className="space-y-1">
                <Link href="/dashboard" onClick={() => setMobileMenuOpen(false)} className={menuItem}>
                  <span className="text-lg">🏠</span> Dashboard
                </Link>
                <Link href="/sales" onClick={() => setMobileMenuOpen(false)} className={menuItem}>
                  <span className="text-lg">🧾</span> Sales History
                </Link>
                <Link
                  href="/items"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 px-4 py-3 bg-blue-600/30 text-blue-300 font-medium rounded-lg border border-blue-500/40"
                >
                  <span className="text-lg">📋</span> Total Items
                </Link>
                <Link href="/stock" onClick={() => setMobileMenuOpen(false)} className={menuItem}>
                  <span className="text-lg">📦</span> Stock & Inventory
                </Link>
                <Link href="/customers" onClick={() => setMobileMenuOpen(false)} className={menuItem}>
                  <span className="text-lg">👥</span> All Customers
                </Link>
                <Link href="/profit" onClick={() => setMobileMenuOpen(false)} className={menuItem}>
                  <span className="text-lg">📊</span> Profit
                </Link>
              </nav>
            </div>
          </aside>
        </div>
      )}

      <div className="relative z-10 flex flex-1 min-h-0">
        {/* ডেস্কটপ সাইডবার */}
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
                <span className="text-lg">👥</span> All Customers
              </Link>
              <Link href="/profit" className={menuItem}>
                <span className="text-lg">📊</span> Profit
              </Link>
            </nav>
          </div>
        </aside>

        <div className="flex-1 flex flex-col min-w-0 h-full md:overflow-hidden">
          <header className={`${glass} border-x-0 border-t-0 p-3 sm:p-4 flex justify-between items-center gap-2`}>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="md:hidden bg-white/10 hover:bg-white/20 border border-white/15 px-3 py-2 rounded-lg text-sm font-bold"
              >
                ☰
              </button>
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-white">Total Items</h2>
                <p className="text-xs sm:text-sm text-gray-300">
                  পণ্যের নামে ক্লিক করলে সাপ্লায়ার, সিরিয়াল ও বিক্রির বিস্তারিত দেখা যাবে
                </p>
              </div>
            </div>
            <div className="hidden sm:block text-sm text-gray-100">{dateText}</div>
          </header>

          <main className="flex-1 md:overflow-y-auto p-3 sm:p-6">
            <div className={`${glass} rounded-xl shadow-xl p-4 sm:p-5`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 mb-4">
                <h2 className="text-xl sm:text-2xl font-bold text-white">মোট আইটেম: {total} টি</h2>
                <div className="relative w-full sm:max-w-md">
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="পণ্যের নাম বা সাপ্লায়ার লিখুন..."
                    className="w-full bg-black/30 border border-white/15 rounded-lg py-2.5 px-4 pl-10 text-sm sm:text-base text-white placeholder-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <span className="absolute left-3 top-3 text-gray-300">🔍</span>
                </div>
              </div>

              {message && <p className="text-base sm:text-lg text-gray-100 mb-3">{message}</p>}

              <div className="overflow-x-auto">
                <table className="w-full min-w-[740px] text-left text-white text-xs sm:text-sm">
                  <thead>
                    <tr className="bg-black/40 text-gray-200">
                      <th className="p-3 rounded-l-lg">পণ্যের নাম</th>
                      <th className="p-3">সাপ্লায়ার</th>
                      <th className="p-3">স্টক</th>
                      <th className="p-3">স্টকে থাকা সিরিয়াল</th>
                      <th className="p-3">ক্রয় মূল্য</th>
                      <th className="p-3 rounded-r-lg">বিক্রয় মূল্য</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((p) => {
                      const serials = (p.product_serials || []).filter((s: any) => s.status === 'in_stock');
                      const mismatch = p.track_serial && serials.length > 0 && serials.length !== (p.stock_qty || 0);
                      const out = (p.stock_qty || 0) <= 0;
                      const supplierName = getSupplierName(p);

                      return (
                        <tr
                          key={p.id}
                          className={`border-b border-white/10 ${
                            mismatch ? 'bg-yellow-500/25' : out ? 'bg-red-500/25' : 'bg-black/20 hover:bg-black/30'
                          }`}
                        >
                          <td className="p-3 font-bold">
                            <Link
                              href={`/items/${p.id}`}
                              className="text-blue-300 hover:text-blue-200 hover:underline transition-colors"
                            >
                              {p.name}
                            </Link>
                          </td>
                          <td className="p-3 text-cyan-300 whitespace-nowrap">{supplierName}</td>
                          <td className="p-3 whitespace-nowrap">
                            {out ? <span className="font-bold text-red-300">স্টক আউট</span> : `${p.stock_qty} টি`}
                          </td>
                          <td className="p-3">
                            {p.track_serial
                              ? serials.map((s: any) => s.serial_no).join(', ') || 'নেই'
                              : 'প্রযোজ্য নয়'}
                            {mismatch && (
                              <p className="text-xs sm:text-sm font-bold text-yellow-300">
                                ⚠️ হিসাব মিলছে না (সিরিয়াল {serials.length} টি)
                              </p>
                            )}
                          </td>
                          <td className="p-3 whitespace-nowrap">৳ {p.purchase_price}</td>
                          <td className="p-3 text-blue-300 font-semibold whitespace-nowrap">৳ {p.sell_price}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </main>
        </div>
      </div>

      <Footer />
    </div>
  );
}