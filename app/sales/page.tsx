'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { supabase } from '../supabase';

export default function SalesHistory() {
  const [sales, setSales] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSales();
  }, []);

  const fetchSales = async () => {
    // সেল এবং কাস্টমারের তথ্য একসাথে আনা
    const { data, error } = await supabase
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
    <div className="min-h-screen bg-gray-100 p-4">
      <div className="max-w-6xl mx-auto">
        <div className="flex justify-between items-center mb-6 bg-white p-4 rounded-lg shadow">
          <h1 className="text-2xl font-bold text-gray-800">পণ্য বিক্রয় (Sales History)</h1>
          <Link href="/dashboard" className="bg-gray-800 text-white px-4 py-2 rounded hover:bg-gray-700">
            ড্যাশবোর্ডে ফিরুন
          </Link>
        </div>

        <div className="bg-white rounded-lg shadow overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b">
                <th className="p-4 font-semibold text-gray-700">তারিখ</th>
                <th className="p-4 font-semibold text-gray-700">ইনভয়েস নং</th>
                <th className="p-4 font-semibold text-gray-700">কাস্টমার</th>
                <th className="p-4 font-semibold text-gray-700">মোট বিল</th>
                <th className="p-4 font-semibold text-gray-700">বাকি</th>
                <th className="p-4 font-semibold text-gray-700">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-4 text-center text-gray-500">লোড হচ্ছে...</td>
                </tr>
              ) : sales.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-4 text-center text-gray-500">কোনো বিক্রয় পাওয়া যায়নি</td>
                </tr>
              ) : (
                sales.map((sale) => (
                  <tr key={sale.id} className="border-b hover:bg-gray-50">
                    <td className="p-4 text-gray-800">{new Date(sale.sale_date).toLocaleDateString('bn-BD')}</td>
                    <td className="p-4 text-gray-800">#INV-{sale.id}</td>
                    <td className="p-4 text-gray-800">
                      {sale.customers?.name || 'সাধারণ কাস্টমার'}
                      <br/>
                      <span className="text-xs text-gray-500">{sale.customers?.phone || 'N/A'}</span>
                    </td>
                    <td className="p-4 text-gray-800">৳ {sale.total_amount}</td>
                    <td className={`p-4 font-bold ${sale.due_amount > 0 ? 'text-red-600' : 'text-green-600'}`}>
                      ৳ {sale.due_amount}
                    </td>
                    <td className="p-4">
                      <Link 
                        href={`/receipt?id=${sale.id}`}
                        className="text-blue-600 hover:underline font-semibold text-sm"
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
    </div>
  );
}