'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { supabase } from '../supabase';

// গ্লাস ডিজাইনের কমন স্টাইল (ড্যাশবোর্ডের মতোই)
const glass = 'bg-black/30 backdrop-blur-[3px] border border-white/15';
const menuItem = 'flex items-center gap-3 px-4 py-3 text-gray-200 hover:bg-white/10 hover:text-white rounded-lg transition-colors';

export default function Items() {
  const [products, setProducts] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState('লোড হচ্ছে...');
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const load = async () => {
      const { data, error } = await supabase
        .from('products')
        .select(`id, name, sell_price, purchase_price, stock_qty, track_serial, product_serials ( serial_no, status )`)
        .order('name');

      if (error) return setMessage(error.message);
      setProducts(data || []);
      setMessage('');
    };
    load();
  }, []);

  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  const total = products.reduce((sum, p) => sum + (p.stock_qty || 0), 0);
  const shown = products.filter((p) => (p.name || '').toLowerCase().includes(search.toLowerCase()));

  const dateText = now
    ? `${now.toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Dhaka' })} | ${now.toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'Asia/Dhaka' })}`
    : '';

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-[#0f172a] text-white relative font-sans">
      {/* ফুটারের এনিমেশন (এক লাইন, ডান থেকে বামে ৫ সেকেন্ডে, RGB রং) */}
      <style>{`
        .mc-footer {
          height: 30px;
          overflow: hidden;
          display: flex;
          align-items: center;
          background: rgba(0, 0, 0, 0.55);
          border-top: 1px solid rgba(255, 255, 255, 0.1);
        }
        .mc-footer-track {
          width: 100%;
          overflow: hidden;
          white-space: nowrap;
        }
        .mc-footer-text {
          display: inline-block;
          white-space: nowrap;
          padding-left: 100%;
          font-size: 15px;
          font-weight: 700;
          line-height: 30px;
          animation: mc-marquee 5s linear infinite, mc-rgb 5s linear infinite;
        }
        @keyframes mc-marquee {
          0% { transform: translateX(0); }
          100% { transform: translateX(-100%); }
        }
        @keyframes mc-rgb {
          0% { color: #ff0000; }
          17% { color: #ffff00; }
          33% { color: #00ff00; }
          50% { color: #00ffff; }
          67% { color: #3b82f6; }
          83% { color: #ff00ff; }
          100% { color: #ff0000; }
        }
      `}</style>

      {/* ব্যাকগ্রাউন্ড ছবি: ছবি আরো পরিষ্কার করতে opacity বাড়ান (০ থেকে ১), ঝাপসা করতে কমান */}
      <div
        className="absolute inset-0 z-0"
        style={{ backgroundImage: "url('/bg-banner.jpg')", backgroundSize: 'cover', backgroundPosition: 'center', opacity: 0.6 }}
      ></div>
      <div
        className="absolute inset-0 z-0"
        style={{ background: 'linear-gradient(to bottom, rgba(15,23,42,0.30), rgba(15,23,42,0.05) 50%, rgba(15,23,42,0.50))' }}
      ></div>

      {/* সাইডবার + মেইন কন্টেন্ট */}
      <div className="relative z-10 flex flex-1 min-h-0">
        {/* সাইডবার */}
        <aside className={`w-64 ${glass} border-y-0 border-l-0 flex flex-col shadow-2xl`}>
          <div className="p-5 border-b border-white/10 flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center text-white font-bold text-xl shadow-lg">M</div>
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
              <Link href="/items" className="flex items-center gap-3 px-4 py-3 bg-blue-600/30 text-blue-300 font-medium rounded-lg border border-blue-500/40">
                <span className="text-lg">📋</span> Total Items
              </Link>
              <Link href="/stock" className={menuItem}>
                <span className="text-lg">📦</span> Stock & Inventory
              </Link>
              <Link href="/customers" className={menuItem}>
                <span className="text-lg">👥</span> Customer Ledger
              </Link>
            </nav>
          </div>
        </aside>

        {/* মেইন কন্টেন্ট */}
        <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
          {/* টপ বার */}
          <header className={`${glass} border-x-0 border-t-0 p-4 flex justify-between items-center`}>
            <div>
              <h2 className="text-xl font-bold text-white">Total Items</h2>
              <p className="text-sm text-gray-300">স্টকে থাকা সব পণ্যের তালিকা</p>
            </div>
            <div className="text-sm text-gray-100">{dateText}</div>
          </header>

          {/* মেইন বডি */}
          <main className="flex-1 overflow-y-auto p-6">
            <div className={`${glass} rounded-xl shadow-xl p-5`}>
              <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
                <h2 className="text-2xl font-bold text-white">মোট আইটেম: {total} টি</h2>
                <div className="relative w-full max-w-md">
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="পণ্যের নাম লিখুন..."
                    className="w-full bg-black/30 border border-white/15 rounded-lg py-2.5 px-4 pl-10 text-white placeholder-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <span className="absolute left-3 top-3 text-gray-300">🔍</span>
                </div>
              </div>

              {message && <p className="text-lg text-gray-100 mb-3">{message}</p>}

              <div className="overflow-x-auto">
                <table className="w-full text-left text-white">
                  <thead>
                    <tr className="bg-black/40 text-gray-200 text-sm">
                      <th className="p-3 rounded-l-lg">পণ্যের নাম</th>
                      <th className="p-3">স্টক</th>
                      <th className="p-3">স্টকে থাকা সিরিয়াল</th>
                      <th className="p-3">ক্রয় মূল্য</th>
                      <th className="p-3 rounded-r-lg">বিক্রয় মূল্য</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((p) => {
                      const serials = (p.product_serials || []).filter((s: any) => s.status === 'in_stock');
                      const mismatch = p.track_serial && serials.length !== (p.stock_qty || 0);
                      const out = (p.stock_qty || 0) <= 0;
                      return (
                        <tr
                          key={p.id}
                          className={`border-b border-white/10 ${
                            mismatch ? 'bg-yellow-500/25' : out ? 'bg-red-500/25' : 'bg-black/20 hover:bg-black/30'
                          }`}
                        >
                          <td className="p-3 font-bold">{p.name}</td>
                          <td className="p-3">
                            {out ? <span className="font-bold text-red-300">স্টক আউট</span> : `${p.stock_qty} টি`}
                          </td>
                          <td className="p-3">
                            {p.track_serial ? serials.map((s: any) => s.serial_no).join(', ') || 'নেই' : 'প্রযোজ্য নয়'}
                            {mismatch && (
                              <p className="text-sm font-bold text-yellow-300">⚠️ হিসাব মিলছে না (সিরিয়াল {serials.length} টি)</p>
                            )}
                          </td>
                          <td className="p-3">৳ {p.purchase_price}</td>
                          <td className="p-3 text-blue-300 font-semibold">৳ {p.sell_price}</td>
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

      {/* ফুটার: পুরো প্রস্থে, এক লাইন, RGB */}
      <footer className="mc-footer relative z-10">
        <div className="mc-footer-track">
          <span className="mc-footer-text">Marium Computer hamar dokan 🥺</span>
        </div>
      </footer>
    </div>
  );
}