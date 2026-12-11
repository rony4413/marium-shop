'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { supabase } from '../supabase';
import Footer from '../components/Footer'; // ফুটার ইমপোর্ট

const glass = 'bg-black/30 backdrop-blur-[3px] border border-white/15';
const menuItem = 'flex items-center gap-3 px-4 py-3 text-gray-200 hover:bg-white/10 hover:text-white rounded-lg transition-colors';

export default function CustomerLedger() {
  const [customers, setCustomers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchCustomers();
  }, []);

  const fetchCustomers = async () => {
    // কাস্টমার এবং তাদের সেলস ডাটা একসাথে আনা
    const { data, error } = await supabase
      .from('customers')
      .select(`
        id, name, phone,
        sales ( due_amount )
      `)
      .order('name', { ascending: true });

    if (data) {
      // প্রতিটি কাস্টমারের মোট বাকি হিসাব করা
      const formattedData = data.map((customer: any) => {
        const totalDue = customer.sales.reduce((sum: number, sale: any) => sum + (sale.due_amount || 0), 0);
        return { ...customer, totalDue };
      });
      
      // শুধু যাদের বাকি আছে বা সবাইকে দেখাতে পারেন। এখানে সবাইকে দেখানো হচ্ছে।
      setCustomers(formattedData);
    }
    setLoading(false);
  };

  const sendSMS = (phone: string, name: string, due: number) => {
    const message = `প্রিয় ${name}, আপনার কাছে ${due} টাকা বাকি আছে। অনুগ্রহ করে দ্রুত পরিশোধ করুন। - Marium Computer`;
    // মোবাইলে মেসেজ অ্যাপ ওপেন করার জন্য sms: প্রোটোকল
    window.location.href = `sms:${phone}?body=${encodeURIComponent(message)}`;
  };

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-[#0f172a] text-white relative font-sans">
      {/* ব্যাকগ্রাউন্ড ছবি */}
      <div
        className="absolute inset-0 z-0"
        style={{ backgroundImage: "url('/bg-banner.jpg')", backgroundSize: 'cover', backgroundPosition: 'center', opacity: 0.6 }}
      ></div>
      <div
        className="absolute inset-0 z-0"
        style={{ background: 'linear-gradient(to bottom, rgba(15,23,42,0.30), rgba(15,23,42,0.05) 50%, rgba(15,23,42,0.50))' }}
      ></div>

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
              <Link href="/items" className={menuItem}>
                <span className="text-lg">📋</span> Total Items
              </Link>
              <Link href="/stock" className={menuItem}>
                <span className="text-lg">📦</span> Stock & Inventory
              </Link>
              <Link href="/customers" className="flex items-center gap-3 px-4 py-3 bg-blue-600/30 text-blue-300 font-medium rounded-lg border border-blue-500/40">
                <span className="text-lg">👥</span> Customer Ledger
              </Link>
            </nav>
          </div>
        </aside>

        {/* মেইন কন্টেন্ট */}
        <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
          <header className={`${glass} border-x-0 border-t-0 p-4 flex justify-between items-center`}>
            <div>
              <h2 className="text-xl font-bold text-white">Customer Ledger</h2>
              <p className="text-sm text-gray-300">কাস্টমারদের বাকির হিসাব</p>
            </div>
          </header>

          <main className="flex-1 overflow-y-auto p-6">
            <div className={`${glass} rounded-xl shadow-xl p-5`}>
              <h2 className="text-2xl font-bold text-white mb-4">সব কাস্টমার</h2>
              
              {loading ? (
                <p className="text-gray-300">লোড হচ্ছে...</p>
              ) : customers.length === 0 ? (
                <p className="text-gray-300">কোনো কাস্টমার পাওয়া যায়নি।</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-white">
                    <thead>
                      <tr className="bg-black/40 text-gray-200 text-sm">
                        <th className="p-3 rounded-l-lg">নাম</th>
                        <th className="p-3">মোবাইল</th>
                        <th className="p-3">মোট বাকি</th>
                        <th className="p-3 rounded-r-lg text-center">অ্যাকশন</th>
                      </tr>
                    </thead>
                    <tbody>
                      {customers.map((customer) => (
                        <tr key={customer.id} className="border-b border-white/10 hover:bg-white/5 transition">
                          <td className="p-3 font-semibold">{customer.name}</td>
                          <td className="p-3 text-gray-300">{customer.phone || 'N/A'}</td>
                          <td className={`p-3 font-bold ${customer.totalDue > 0 ? 'text-red-400' : 'text-green-400'}`}>
                            ৳ {customer.totalDue}
                          </td>
                          <td className="p-3 text-center">
                            {customer.totalDue > 0 && customer.phone && (
                              <button 
                                onClick={() => sendSMS(customer.phone, customer.name, customer.totalDue)}
                                className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg text-sm font-semibold transition"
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