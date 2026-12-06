'use client';

export const dynamic = 'force-dynamic';

import { useEffect, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '../../supabase';

function ReceiptContent() {
  const searchParams = useSearchParams();
  const saleId = searchParams.get('id');
  const warranty = searchParams.get('warranty');
  
  const [saleData, setSaleData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (saleId) {
      fetchSaleData();
    }
  }, [saleId]);

  const fetchSaleData = async () => {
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
      .eq('id', saleId)
      .single();

    if (data) setSaleData(data);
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
    <div className="min-h-screen bg-gray-100 p-4 flex flex-col items-center">
      
      {/* মেমো কার্ড */}
      <div className="bg-white p-8 rounded-lg shadow-md w-full max-w-md" id="memo-section">
        <div className="text-center mb-6 border-b pb-4">
          <h1 className="text-2xl font-bold text-gray-800">Marium Computer Shop</h1>
          <p className="text-sm text-gray-500">আপনার বিশ্বস্ত কম্পিউটার পার্টস</p>
        </div>

        <div className="mb-4 text-sm text-gray-700 flex justify-between">
          <div>
            <p><strong>ইনভয়েস নং:</strong> #INV-{saleData.id}</p>
            <p><strong>তারিখ:</strong> {new Date(saleData.sale_date).toLocaleDateString('bn-BD')}</p>
          </div>
          <div className="text-right">
            <p><strong>কাস্টমার:</strong> {customer?.name || 'সাধারণ কাস্টমার'}</p>
            <p><strong>মোবাইল:</strong> {customer?.phone || 'N/A'}</p>
          </div>
        </div>

        <table className="w-full text-left border-collapse mb-4 text-sm">
          <thead>
            <tr className="border-b">
              <th className="py-2">বিবরণ</th>
              <th className="py-2 text-right">মূল্য</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="py-2">
                <p className="font-semibold">{item?.products?.name}</p>
                <p className="text-xs text-gray-500">সিরিয়াল: {item?.product_serials?.serial_no}</p>
                {warranty && <p className="text-xs text-blue-600">ওয়ারেন্টি: {warranty}</p>}
              </td>
              <td className="py-2 text-right">৳ {saleData.total_amount}</td>
            </tr>
          </tbody>
        </table>

        <div className="border-t pt-4 text-sm">
          <div className="flex justify-between mb-1">
            <span>মোট মূল্য:</span>
            <span>৳ {saleData.total_amount}</span>
          </div>
          <div className="flex justify-between mb-1 text-green-600">
            <span>জমা:</span>
            <span>৳ {saleData.paid_amount}</span>
          </div>
          <div className="flex justify-between font-bold text-red-600">
            <span>বাকি:</span>
            <span>৳ {saleData.due_amount}</span>
          </div>
          {saleData.due_amount > 0 && (
            <p className="text-xs text-gray-500 mt-1 text-right">বাকি পরিশোধের তারিখ: {saleData.due_date}</p>
          )}
        </div>

        <div className="text-center mt-8 text-xs text-gray-500 border-t pt-4">
          <p>ধন্যবাদ! আবার আসবেন।</p>
          <p>মালামাল বিক্রির পর ওয়ারেন্টি কেবল এই মেমোর ভিত্তিতে প্রযোজ্য।</p>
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

      {/* প্রিন্ট করার জন্য সিএসএস */}
      <style jsx global>{`
        @media print {
          body { background: white; }
          .print\\:hidden { display: none !important; }
          #memo-section { box-shadow: none; border: 1px solid #ccc; margin: 0; padding: 20px; }
        }
      `}</style>
    </div>
  );
}

export default function Receipt() {
  return (
    <Suspense fallback={<div className="p-10 text-center">লোড হচ্ছে...</div>}>
      <ReceiptContent />
    </Suspense>
  );
}