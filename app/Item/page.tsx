'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { supabase } from '../supabase';

const glass = "bg-white/70 backdrop-blur-[2px] border border-white/90 rounded-xl shadow-sm";
const menu = "flex items-center gap-2 px-3 py-3 rounded-lg text-xl text-gray-900 hover:bg-white/60";

export default function Items() {
  const [products, setProducts] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState('লোড হচ্ছে...');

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

  const total = products.reduce((sum, p) => sum + (p.stock_qty || 0), 0);
  const shown = products.filter(p => (p.name || '').toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="flex flex-col h-screen overflow-hidden relative bg-[#a9dbe0] text-lg">
      <div
        className="absolute inset-0 z-0"
        style={{ backgroundImage: "url('/bg-banner.jpg')", backgroundSize: "cover", backgroundPosition: "center" }}
      ></div>

      <div className="relative z-10 flex flex-col h-full p-2 gap-2">
        <header className={`${glass} p-3 flex items-center gap-3`}>
          <div className="w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center text-white font-bold text-2xl">M</div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Marium Computer - POS</h1>
            <p className="text-base text-gray-800">Marium Computer hamar dokan 🥺</p>
          </div>
        </header>

        <div className="flex flex-1 gap-2 min-h-0">
          <aside className="w-52 shrink-0 bg-white/45 backdrop-blur-[2px] border border-white/90 rounded-xl p-2 overflow-y-auto">
            <nav className="space-y-2">
              <Link href="/dashboard" className={menu}>🏠 ড্যাশবোর্ড</Link>
              <Link href="#" className={menu}>🛒 পণ্য বিক্রয়</Link>
              <Link href="/stock" className={menu}>📦 নতুন স্টক</Link>
              <Link href="#" className={menu}>👥 কাস্টমার</Link>
              <Link href="/items" className="flex items-center gap-2 px-3 py-3 rounded-lg text-xl bg-blue-100/90 text-blue-800 font-bold">📋 মোট আইটেম</Link>
            </nav>
          </aside>

          <main className={`${glass} flex-1 overflow-y-auto min-w-0 p-4`}>
            <h2 className="text-3xl font-bold text-gray-900 mb-3">মোট আইটেম: {total} টি</h2>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="🔍 পণ্যের নাম লিখুন..."
              className="w-full bg-white/80 border-2 border-slate-300 rounded-lg px-3 py-2.5 mb-3 text-xl text-gray-900"
            />

            {message && <p className="text-xl text-gray-900">{message}</p>}

            <table className="w-full text-left text-gray-900">
              <thead>
                <tr className="bg-white/80 text-xl">
                  <th className="p-3">পণ্যের নাম</th>
                  <th className="p-3">স্টক</th>
                  <th className="p-3">স্টকে থাকা সিরিয়াল</th>
                  <th className="p-3">ক্রয় মূল্য</th>
                  <th className="p-3">বিক্রয় মূল্য</th>
                </tr>
              </thead>
              <tbody>
                {shown.map(p => {
                  const serials = (p.product_serials || []).filter((s: any) => s.status === 'in_stock');
                  const mismatch = p.track_serial && serials.length !== (p.stock_qty || 0);
                  const out = (p.stock_qty || 0) <= 0;
                  return (
                    <tr key={p.id} className={`border-b border-white ${mismatch ? 'bg-yellow-200/90' : out ? 'bg-red-100/90' : 'bg-white/50'}`}>
                      <td className="p-3 font-bold">{p.name}</td>
                      <td className="p-3">
                        {out ? <span className="font-bold text-red-700">স্টক আউট</span> : `${p.stock_qty} টি`}
                      </td>
                      <td className="p-3">
                        {p.track_serial ? serials.map((s: any) => s.serial_no).join(', ') || 'নেই' : 'প্রযোজ্য নয়'}
                        {mismatch && <p className="font-bold text-red-700">⚠️ হিসাব মিলছে না (সিরিয়াল {serials.length} টি)</p>}
                      </td>
                      <td className="p-3">৳ {p.purchase_price}</td>
                      <td className="p-3">৳ {p.sell_price}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </main>
        </div>

        <footer className={`${glass} overflow-hidden py-1`}>
          <p className="footer-marquee">
            <span className="footer-rgb-text">Marium Computer hamar dokan 🥺</span>
          </p>
        </footer>
      </div>
    </div>
  );
}