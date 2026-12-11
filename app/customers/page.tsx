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

export default function CustomerLedger() {
  const [authChecked, setAuthChecked] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [customers, setCustomers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const savedPass = localStorage.getItem(PASS_KEY);
    const isLoggedIn = localStorage.getItem(AUTH_KEY) === 'yes';
    setUnlocked(Boolean(savedPass && isLoggedIn));
    setAuthChecked(true);
  }, []);

  useEffect(() => {
    if (unlocked) {
      fetchCustomers();
    }
  }, [unlocked]);

  const fetchCustomers = async () => {
    const { data, error } = await supabase
      .from('customers')
      .select(`
        id, name, phone,
        sales ( due_amount )
      `)
      .order('name', { ascending: true });

    if (error) {
      console.error(error);
    }

    if (data) {
      const formattedData = data.map((customer: any) => {
        const totalDue = (customer.sales || []).reduce(
          (sum: number, sale: any) => sum + (sale.due_amount || 0),
          0
        );
        return { ...customer, totalDue };
      });

      setCustomers(formattedData);
    }
    setLoading(false);
  };

  const sendSMS = (phone: string, name: string, due: number) => {
    const message = `প্রিয় ${name}, আপনার কাছে ${due} টাকা বাকি আছে। অনুগ্রহ করে দ্রুত পরিশোধ করুন। - Marium Computer`;
    window.location.href = `sms:${phone}?body=${encodeURIComponent(message)}`;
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
            Customer Ledger দেখতে ড্যাশবোর্ড থেকে একবার পাসওয়ার্ড দিয়ে লগইন করুন।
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
      {/* ব্যাকগ্রাউন্ড ছবি */}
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

      {/* মোবাইল মেনু ড্রয়ার */}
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
                <Link href="/items" onClick={() => setMobileMenuOpen(false)} className={menuItem}>
                  <span className="text-lg">📋</span> Total Items
                </Link>
                <Link href="/stock" onClick={() => setMobileMenuOpen(false)} className={menuItem}>
                  <span className="text-lg">📦</span> Stock & Inventory
                </Link>
                <Link
                  href="/customers"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 px-4 py-3 bg-blue-600/30 text-blue-300 font-medium rounded-lg border border-blue-500/40"
                >
                  <span className="text-lg">👥</span> Customer Ledger
                </Link>
                <Link href="/reports" onClick={() => setMobileMenuOpen(false)} className={menuItem}>
                  <span className="text-lg">📊</span> Profit Report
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
              <Link href="/items" className={menuItem}>
                <span className="text-lg">📋</span> Total Items
              </Link>
              <Link href="/stock" className={menuItem}>
                <span className="text-lg">📦</span> Stock & Inventory
              </Link>
              <Link
                href="/customers"
                className="flex items-center gap-3 px-4 py-3 bg-blue-600/30 text-blue-300 font-medium rounded-lg border border-blue-500/40"
              >
                <span className="text-lg">👥</span> Customer Ledger
              </Link>
              <Link href="/reports" className={menuItem}>
                <span className="text-lg">📊</span> Profit Report
              </Link>
            </nav>
          </div>
        </aside>

        {/* মেইন কন্টেন্ট */}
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
                <h2 className="text-lg sm:text-xl font-bold text-white">Customer Ledger</h2>
                <p className="text-xs sm:text-sm text-gray-300">কাস্টমারদের বাকির হিসাব</p>
              </div>
            </div>
          </header>

          <main className="flex-1 md:overflow-y-auto p-3 sm:p-6">
            <div className={`${glass} rounded-xl shadow-xl p-4 sm:p-5`}>
              <h2 className="text-xl sm:text-2xl font-bold text-white mb-4">সব কাস্টমার</h2>

              {loading ? (
                <p className="text-gray-300">লোড হচ্ছে...</p>
              ) : customers.length === 0 ? (
                <p className="text-gray-300">কোনো কাস্টমার পাওয়া যায়নি।</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[540px] text-left text-white text-xs sm:text-sm">
                    <thead>
                      <tr className="bg-black/40 text-gray-200">
                        <th className="p-3 rounded-l-lg">নাম</th>
                        <th className="p-3">মোবাইল</th>
                        <th className="p-3">মোট বাকি</th>
                        <th className="p-3 rounded-r-lg text-center">অ্যাকশন</th>
                      </tr>
                    </thead>
                    <tbody>
                      {customers.map((customer) => (
                        <tr
                          key={customer.id}
                          className="border-b border-white/10 hover:bg-white/5 transition"
                        >
                          <td className="p-3 font-semibold">{customer.name}</td>
                          <td className="p-3 text-gray-300 whitespace-nowrap">
                            {customer.phone || 'N/A'}
                          </td>
                          <td
                            className={`p-3 font-bold whitespace-nowrap ${
                              customer.totalDue > 0 ? 'text-red-400' : 'text-green-400'
                            }`}
                          >
                            ৳ {customer.totalDue}
                          </td>
                          <td className="p-3 text-center whitespace-nowrap">
                            {customer.totalDue > 0 && customer.phone && (
                              <button
                                type="button"
                                onClick={() => sendSMS(customer.phone, customer.name, customer.totalDue)}
                                className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition"
                              >
                                📩 SMS পাঠান
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </main>
        </div>
      </div>

      {/* ফুটার */}
      <Footer />
    </div>
  );
}