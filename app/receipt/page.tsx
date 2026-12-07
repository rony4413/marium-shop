'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { supabase } from '../supabase';

export default function Receipt() {
  const [saleData, setSaleData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchLatestSale();
  }, []);

  const fetchLatestSale = async () => {
    const { data } = await supabase
      .from('sales')
      .select(`
        id, sale_date, total_amount, paid_amount, due_amount, due_date,
        customers ( name, phone ),
        sale_items (
          unit_price,
          products ( name ),
          product_serials ( serial_no )
        )
      `)
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    if (data) {
      setSaleData({ ...data, warranty: localStorage.getItem('warranty') });
    }
    setLoading(false);
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading) return <div className="p-10 text-center">লোড হচ্ছে...</div>;
  if (!saleData) return <div className="p-10 text-center text-red-500">মেমো পাওয়া যায়নি!</div>;

  const item = saleData.sale_items[0];
  const customer = saleData.customers;

  return (
    <div className="min-h-screen bg-gray-100 py-8 flex flex-col items-center print:bg-white print:py-0">
      
      {/* A4 সাইজের মেমো কার্ড */}
      <div 
        className="bg-white p-8 shadow-lg w-full max-w-[210mm] min-h-[297mm] print:shadow-none print:m-0 print:p-10" 
        id="memo-section"
      >
        {/* হেডার */}
        <div className="flex items-center justify-between border-b-2 border-gray-800 pb-4 mb-6">
          <div className="flex items-center gap-4">
            <div className="w-20 h-20 relative">
              <Image src="/logo.png" alt="Marium Computer Shop Logo" fill className="object-contain" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-800">মারিয়াম কম্পিউটার</h1>
              <p className="text-sm text-gray-600">এবং সাউন্ড সিস্টেম</p>
            </div>
          </div>
          <div className="text-right text-sm text-gray-700">
            <p>জয়পুরহাট পৌর মার্কেট, ২য় তলা</p>
            <p>মোবাইল: ০১৭xxxxxxxx</p>
          </div>
        </div>

        {/* কাস্টমার ও ইনভয়েস তথ্য */}
        <div className="mb-6 text-sm text-gray-800 flex justify-between">
          <div>
            <p><strong>ইনভয়েস নং:</strong> #INV-{saleData.id}</p>
            <p><strong>তারিখ:</strong> {new Date(saleData.sale_date).toLocaleDateString('bn-BD')}</p>
          </div>
          <div className="text-right">
            <p><strong>কাস্টমার:</strong> {customer?.name || 'সাধারণ কাস্টমার'}</p>
            <p><strong>মোবাইল:</strong> {customer?.phone || 'N/A'}</p>
          </div>
        </div>

        {/* প্রোডাক্ট টেবিল */}
        <table className="w-full text-left border-collapse mb-6 text-sm">
          <thead>
            <tr className="bg-gray-100 border-b-2 border-gray-800">
              <th className="py-2 px-2">বিবরণ</th>
              <th className="py-2 px-2 text-center">সিরিয়াল</th>
              <th className="py-2 px-2 text-center">ওয়ারেন্টি</th>
              <th className="py-2 px-2 text-right">মূল্য</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b">
              <td className="py-2 px-2 font-semibold">{item?.products?.name}</td>
              <td className="py-2 px-2 text-center">{item?.product_serials?.serial_no}</td>
              <td className="py-2 px-2 text-center">{saleData.warranty || 'N/A'}</td>
              <td className="py-2 px-2 text-right">৳ {saleData.total_amount}</td>
            </tr>
          </tbody>
        </table>

        {/* হিসাব */}
        <div className="flex justify-end mb-8">
          <div className="w-1/2 text-sm">
            <div className="flex justify-between py-1">
              <span>মোট মূল্য:</span>
              <span className="font-semibold">৳ {saleData.total_amount}</span>
            </div>
            <div className="flex justify-between py-1 text-green-700">
              <span>জমা:</span>
              <span className="font-semibold">৳ {saleData.paid_amount}</span>
            </div>
            <div className="flex justify-between py-1 text-red-600 border-t border-gray-300 font-bold">
              <span>বাকি:</span>
              <span>৳ {saleData.due_amount}</span>
            </div>
            {saleData.due_amount > 0 && saleData.due_date && (
              <p className="text-xs text-gray-600 mt-1 text-right">বাকি পরিশোধের তারিখ: {saleData.due_date}</p>
            )}
          </div>
        </div>

        {/* শর্তাবলী */}
        <div className="text-xs text-gray-600 border-t border-gray-300 pt-4 mt-8">
          <p className="font-bold mb-1">শর্তাবলী:</p>
          <p>১. মালামাল বিক্রির ৭ দিনের মধ্যে কোনো সমস্যা হলে আমাদের জানাবেন।</p>
          <p>২. ওয়ারেন্টি ক্লেইমের ক্ষেত্রে সর্বনিম্ন ৭-১৫ দিন সময় লাগতে পারে অথবা পণ্যের ৫০% পেমেন্ট রিটার্ন করা হবে।</p>
          <p>৩. ওয়ারেন্টি শুধুমাত্র এই মেমোর ভিত্তিতে প্রযোজ্য।</p>
        </div>

        <div className="text-center mt-12 text-xs text-gray-500">
          <p>ধন্যবাদ! আবার আসবেন।</p>
        </div>
      </div>

      {/* প্রিন্ট বাটন */}
      <div className="mt-6 flex gap-4 print:hidden">
        <button onClick={handlePrint} className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700">
          মেমো প্রিন্ট করুন
        </button>
        <Link href="/dashboard" className="bg-gray-600 text-white px-6 py-2 rounded hover:bg-gray-700">
          ড্যাশবোর্ডে ফিরুন
        </Link>
      </div>

      {/* প্রিন্ট স্টাইল */}
      <style jsx global>{`
        @media print {
          @page { size: A4; margin: 0; }
          body { background: white; }
          .print\\:hidden { display: none !important; }
        }
      `}</style>
    </div>
  );
}