'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { supabase } from '../supabase';
import Footer from '../components/Footer';

const PASS_KEY = 'marium_pos_pass';
const AUTH_KEY = 'marium_pos_auth';

export default function SalesHistory() {
  const [authChecked, setAuthChecked] = useState(false);
  const [unlocked, setUnlocked] = useState(false);

  const [sales, setSales] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const savedPass = localStorage.getItem(PASS_KEY);
    const isLoggedIn = localStorage.getItem(AUTH_KEY) === 'yes';
    setUnlocked(Boolean(savedPass && isLoggedIn));
    setAuthChecked(true);
  }, []);

  useEffect(() => {
    if (unlocked) {
      fetchSales();
    }
  }, [unlocked]);

  const fetchSales = async () => {
    const { data } = await supabase
      .from('sales')
      .select(`
        id, sale_date, total_amount, paid_amount, due_amount,
        customers ( name, phone )
      `)
      .order('created_at', { ascending: false });

    if (data) setSales(data);
    setLoading(false);
  };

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
            Sales History দেখতে ড্যাশবোর্ড থেকে একবার পাসওয়ার্ড দিয়ে লগইন করুন।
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
    <div className="min-h-screen bg-[#0f172a] p-3 sm:p-4 relative text-white flex flex-col font-sans">
      {/* ব্যাকগ্রাউন্ড ছবি */}
      <div
        className="fixed inset-0 z-[-1]"
        style={{
          backgroundImage: "url('/bg-banner.jpg')",
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          opacity: 0.15,
        }}
      ></div>

      <div className="max-w-6xl mx-auto relative z-10 w-full flex-grow">
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 mb-5 sm:mb-6 bg-white/5 backdrop-blur-md p-4 rounded-lg border border-white/10 shadow-lg">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold">পণ্য বিক্রয় (Sales History)</h1>
            <p className="text-xs sm:text-sm text-gray-400">বিগত সব বিক্রয়ের তালিকা</p>
          </div>
          <Link
            href="/dashboard"
            className="bg-gray-600 text-white px-4 py-2 rounded hover:bg-gray-700 transition text-center text-sm font-medium"
          >
            ড্যাশবোর্ডে ফিরুন
          </Link>
        </div>

        <div className="bg-white/5 backdrop-blur-md rounded-lg shadow-lg border border-white/10 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left border-collapse">
            <thead>
              <tr className="bg-white/10 border-b border-white/10 text-xs sm:text-sm">
                <th className="p-3 sm:p-4 font-semibold">তারিখ</th>
                <th className="p-3 sm:p-4 font-semibold">ইনভয়েস নং</th>
                <th className="p-3 sm:p-4 font-semibold">কাস্টমার</th>
                <th className="p-3 sm:p-4 font-semibold">মোট বিল</th>
                <th className="p-3 sm:p-4 font-semibold">বাকি</th>
                <th className="p-3 sm:p-4 font-semibold text-center">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="text-xs sm:text-sm">
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-4 text-center text-gray-400">
                    লোড হচ্ছে...
                  </td>
                </tr>
              ) : sales.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-4 text-center text-gray-400">
                    কোনো বিক্রয় পাওয়া যায়নি
                  </td>
                </tr>
              ) : (
                sales.map((sale) => (
                  <tr key={sale.id} className="border-b border-white/10 hover:bg-white/5">
                    <td className="p-3 sm:p-4 text-gray-300 whitespace-nowrap">
                      {new Date(sale.sale_date).toLocaleDateString('bn-BD')}
                    </td>
                    <td className="p-3 sm:p-4 font-mono text-blue-300 whitespace-nowrap">
                      <Link href={`/sales/${sale.id}`} className="hover:underline">
                        #INV-{sale.id}
                      </Link>
                    </td>
                    <td className="p-3 sm:p-4">
                      <p className="font-semibold text-white">
                        {sale.customers?.name || 'সাধারণ কাস্টমার'}
                      </p>
                      <p className="text-xs text-gray-400">{sale.customers?.phone || 'N/A'}</p>
                    </td>
                    <td className="p-3 sm:p-4 text-gray-300 whitespace-nowrap">
                      ৳ {sale.total_amount}
                    </td>
                    <td
                      className={`p-3 sm:p-4 font-bold whitespace-nowrap ${
                        sale.due_amount > 0 ? 'text-red-400' : 'text-green-400'
                      }`}
                    >
                      ৳ {sale.due_amount}
                    </td>
                    <td className="p-3 sm:p-4 text-center whitespace-nowrap">
                      <Link
                        href={`/sales/${sale.id}`}
                        className="text-blue-400 hover:text-blue-300 font-semibold hover:underline"
                      >
                        বিস্তারিত দেখুন
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ফুটার কম্পোনেন্ট */}
      <Footer />
    </div>
  );
}