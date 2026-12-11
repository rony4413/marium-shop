'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { supabase } from '../supabase';
import Footer from '../../components/Footer'; // ফুটার কম্পোনেন্ট ইমপোর্ট করা হলো

export default function SalesHistory() {
  const [sales, setSales] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSales();
  }, []);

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

  return (
    <div className="min-h-screen p-4 relative text-white flex flex-col">
      {/* ব্যাকগ্রাউন্ড ছবি */}
      <div 
        className="fixed inset-0 z-[-1]" 
        style={{
          backgroundImage: "url('/bg-banner.jpg')",
          backgroundSize: "cover",
          backgroundPosition: "center",
          opacity: 0.15
        }}
      ></div>
      
      <div className="max-w-6xl mx-auto relative z-10 w-full flex-grow">
        <div className="flex justify-between items-center mb-6 bg-white/5 backdrop-blur-md p-4 rounded-lg border border-white/10 shadow-lg">
          <div>
            <h1 className="text-2xl font-bold">পণ্য বিক্রয় (Sales History)</h1>
            <p className="text-sm text-gray-400">বিগত সব বিক্রয়ের তালিকা</p>
          </div>
          <Link href="/dashboard" className="bg-gray-600 text-white px-4 py-2 rounded hover:bg-gray-700 transition">
            ড্যাশবোর্ডে ফিরুন
          </Link>
        </div>

        <div className="bg-white/5 backdrop-blur-md rounded-lg shadow-lg border border-white/10 overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-white/10 border-b border-white/10">
                <th className="p-4 font-semibold">তারিখ</th>
                <th className="p-4 font-semibold">ইনভয়েস নং</th>
                <th className="p-4 font-semibold">কাস্টমার</th>
                <th className="p-4 font-semibold">মোট বিল</th>
                <th className="p-4 font-semibold">বাকি</th>
                <th className="p-4 font-semibold text-center">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-4 text-center text-gray-400">লোড হচ্ছে...</td>
                </tr>
              ) : sales.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-4 text-center text-gray-400">কোনো বিক্রয় পাওয়া যায়নি</td>
                </tr>
              ) : (
                sales.map((sale) => (
                  <tr key={sale.id} className="border-b border-white/10 hover:bg-white/5">
                    <td className="p-4 text-gray-300">{new Date(sale.sale_date).toLocaleDateString('bn-BD')}</td>
                    <td className="p-4 font-mono text-blue-300">#INV-{sale.id}</td>
                    <td className="p-4">
                      <p className="font-semibold text-white">{sale.customers?.name || 'সাধারণ কাস্টমার'}</p>
                      <p className="text-xs text-gray-400">{sale.customers?.phone || 'N/A'}</p>
                    </td>
                    <td className="p-4 text-gray-300">৳ {sale.total_amount}</td>
                    <td className={`p-4 font-bold ${sale.due_amount > 0 ? 'text-red-400' : 'text-green-400'}`}>
                      ৳ {sale.due_amount}
                    </td>
                    <td className="p-4 text-center">
                      <Link 
                        href={`/receipt?id=${sale.id}`}
                        className="text-blue-400 hover:text-blue-300 font-semibold text-sm hover:underline"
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