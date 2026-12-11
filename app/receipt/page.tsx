'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { supabase } from '../../supabase';

export default function Receipt() {
  const [saleData, setSaleData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [warranty, setWarranty] = useState('');

  useEffect(() => {
    const savedWarranty = localStorage.getItem('warranty');
    if (savedWarranty) setWarranty(savedWarranty);
    fetchLatestSale();
  }, []);

  const fetchLatestSale = async () => {
    const { data } = await supabase
      .from('sales')
      .select(`
        id, sale_date, total_amount, paid_amount, due_amount, due_date, discount_amount,
        customers ( name, phone ),
        sale_items (
          qty, unit_price, total_price,
          products ( name ),
          product_serials ( serial_no )
        )
      `)
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    if (data) {
      setSaleData(data);
    }
    setLoading(false);
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading) return <div className="p-10 text-center text-black bg-white">লোড হচ্ছে...</div>;
  if (!saleData) return <div className="p-10 text-center text-red-500 bg-white">মেমো পাওয়া যায়নি!</div>;

  const customer = saleData.customers;
  const items = saleData.sale_items || [];
  
  const saleDate = new Date(saleData.sale_date).toLocaleDateString('en-GB');
  const currentTime = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

  return (
    <div className="min-h-screen bg-gray-100 py-8 flex flex-col items-center print:bg-white print:py-0 receipt-wrapper">
      
      {/* A4 সাইজের মেমো কার্ড */}
      <div 
        className="bg-white p-8 shadow-lg w-full max-w-[210mm] min-h-[297mm] print:shadow-none print:m-0 print:p-8" 
        id="memo-section"
      >
        {/* হেডার */}
        <div className="flex justify-between items-start mb-6">
          <div className="flex items-center gap-4">
            <div className="w-24 h-24 relative">
              <Image src="/logo.png" alt="Logo" fill className="object-contain" />
            </div>
            <div>
              {/* নাম এক লাইনে করা হলো */}
              <h1 className="text-2xl font-bold text-[#0b3b60]">Marium Computer & Technology</h1>
              <p className="text-sm text-blue-600 font-semibold mt-1">Computer sell and service</p>
            </div>
          </div>
          {/* লোকেশন stylish করা হলো */}
          <div className="text-right text-sm bg-gray-50 p-4 rounded-lg border border-gray-300 shadow-sm">
            <div className="flex items-start gap-2 justify-end mb-2">
              <span className="text-lg mt-0.5">📍</span>
              <p className="font-bold text-gray-800 leading-tight">Joypurhat Pourashava Market,<br/>2nd Floor, Joypurhat</p>
            </div>
            <div className="flex items-center gap-2 justify-end mt-2">
              <span className="text-lg">📞</span>
              <p className="font-bold text-gray-800">Mobile: 017xxxxxxxx</p>
            </div>
          </div>
        </div>

        {/* নীল ডেকোরেটিভ লাইন */}
        <div className="flex items-center mb-6">
          <div className="w-1/2 h-2 bg-[#0b3b60] rounded-l-full"></div>
          <div className="w-1/2 h-2 bg-blue-400 rounded-r-full"></div>
        </div>

        {/* ইনভয়েস ও কাস্টমার তথ্য */}
        <div className="flex justify-between mb-6">
          <div className="bg-gray-50 p-4 rounded-lg w-[48%] border border-gray-200">
            <p className="flex items-center gap-2 mb-2 text-gray-800"><span className="text-xl">📄</span> <strong>Invoice No:</strong> #INV-{saleData.id}</p>
            <p className="flex items-center gap-2 mb-2 text-gray-800"><span className="text-xl">📅</span> <strong>Date:</strong> {saleDate}</p>
            <p className="flex items-center gap-2 text-gray-800"><span className="text-xl">🕒</span> <strong>Time:</strong> {currentTime}</p>
          </div>
          <div className="bg-gray-50 p-4 rounded-lg w-[48%] border border-gray-200">
            <p className="flex items-center gap-2 mb-2 text-gray-800"><span className="text-xl">👤</span> <strong>Customer Name:</strong> {customer?.name || 'General Customer'}</p>
            <p className="flex items-center gap-2 mb-2 text-gray-800"><span className="text-xl">📱</span> <strong>Mobile:</strong> {customer?.phone || 'N/A'}</p>
            {/* পেমেন্ট মেথড রঙ ঠিক করা হলো */}
            <p className="flex items-center gap-2 text-gray-800">
              <span className="text-xl">💳</span> 
              <strong>Payment Method:</strong> 
              <span className="bg-[#0b3b60] text-white px-3 py-1 rounded-md text-xs font-bold">CASH</span>
            </p>
          </div>
        </div>

        {/* প্রোডাক্ট টেবিল */}
        <table className="w-full text-left border-collapse mb-6 text-sm">
          <thead>
            <tr className="bg-[#0b3b60] text-white">
              <th className="py-2 px-3 border border-[#0b3b60]">Sl.</th>
              <th className="py-2 px-3 border border-[#0b3b60]">Product Name</th>
              <th className="py-2 px-3 border border-[#0b3b60] text-center">Serial No.</th>
              <th className="py-2 px-3 border border-[#0b3b60] text-center">Warranty</th>
              <th className="py-2 px-3 border border-[#0b3b60] text-center">Qty</th>
              <th className="py-2 px-3 border border-[#0b3b60] text-right">Rate</th>
              <th className="py-2 px-3 border border-[#0b3b60] text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item: any, index: number) => (
              <tr key={index} className="border-b border-gray-200">
                <td className="py-2 px-3">{String(index + 1).padStart(2, '0')}</td>
                <td className="py-2 px-3 font-semibold">{item.products?.name}</td>
                <td className="py-2 px-3 text-center">{item.product_serials?.serial_no || 'N/A'}</td>
                <td className="py-2 px-3 text-center">{warranty || 'N/A'}</td>
                <td className="py-2 px-3 text-center">{item.qty}</td>
                <td className="py-2 px-3 text-right">৳ {item.unit_price.toLocaleString()}</td>
                <td className="py-2 px-3 text-right">৳ {item.total_price.toLocaleString()}</td>
              </tr>
            ))}
            {[...Array(Math.max(0, 3 - items.length))].map((_, i) => (
              <tr key={`empty-${i}`} className="border-b border-gray-200">
                <td className="py-2 px-3 text-gray-400">&nbsp;</td>
                <td className="py-2 px-3"></td>
                <td className="py-2 px-3"></td>
                <td className="py-2 px-3"></td>
                <td className="py-2 px-3"></td>
                <td className="py-2 px-3"></td>
                <td className="py-2 px-3"></td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* হিসাব */}
        <div className="flex justify-end mb-8">
          <div className="w-[50%] text-sm border border-gray-300 rounded-lg overflow-hidden">
            <div className="flex justify-between py-2 px-4 border-b border-gray-300 bg-gray-50">
              <span>Sub-Total:</span>
              <span className="font-semibold">৳ {saleData.total_amount.toLocaleString()}</span>
            </div>
            
            {/* ডিসকাউন্ট থাকলেই শুধু দেখাবে */}
            {saleData.discount_amount > 0 && (
              <div className="flex justify-between py-2 px-4 border-b border-gray-300">
                <span>Discount:</span>
                <span className="font-semibold">৳ {saleData.discount_amount.toLocaleString()}</span>
              </div>
            )}
            
            {/* Total Amount */}
            <div className="flex justify-between py-2 px-4 border-b border-gray-300 bg-gray-100 font-bold">
              <span>Total Amount:</span>
              <span>৳ {saleData.total_amount.toLocaleString()}</span>
            </div>
            
            <div className="flex justify-between py-2 px-4 border-b border-gray-300">
              <span>Paid Amount:</span>
              <span className="font-semibold">৳ {saleData.paid_amount.toLocaleString()}</span>
            </div>
            <div className={`flex justify-between py-2 px-4 font-bold ${saleData.due_amount > 0 ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'}`}>
              <span className="flex items-center gap-2">
                {saleData.due_amount > 0 ? '⚠️' : '✅'} Due Amount:
              </span>
              <span>৳ {saleData.due_amount.toLocaleString()}</span>
            </div>
            {/* In words বাদ দেওয়া হলো */}
          </div>
        </div>

        {/* শর্তাবলী */}
        <div className="bg-gray-50 p-4 rounded-lg border border-gray-200 text-sm mb-12">
          <p className="font-bold mb-2 flex items-center gap-2"><span className="text-lg">📜</span> শর্তাবলী (Terms & Conditions):</p>
          <ol className="list-decimal pl-5 space-y-1 text-gray-700">
            <li>মালামাল বিক্রির ৭ দিনের মধ্যে কোনো সমস্যা হলে আমাদের জানাবেন।</li>
            <li>ওয়ারেন্টি ক্লেইমের ক্ষেত্রে সর্বনিম্ন ৭-১৫ দিন সময় লাগতে পারে অথবা পণ্যের ৫০% পেমেন্ট রিটার্ন করা হবে।</li>
            <li>ওয়ারেন্টি শুধুমাত্র এই মেমোর ভিত্তিতে প্রযোজ্য এবং বাসা/স্টিকারের হাতে ওয়ারেন্টি কার্ড যাবে না।</li>
          </ol>
        </div>

        {/* সাইন (শুধু সেলারের সাইন থাকবে) */}
        <div className="flex justify-end items-end mt-16 pb-4">
          <div className="text-center w-48 border-t border-gray-400 pt-2 text-sm font-semibold text-gray-700">
            Seller Signature
          </div>
        </div>

        {/* ফুটার */}
        <div className="text-center text-xs text-gray-500 mt-4">
          <p className="font-bold text-gray-700 text-sm">ধন্যবাদ! আবার আসবেন।</p>
          <p>Marium Computer & Technology • Joypurhat • Computer sell and service</p>
        </div>
      </div>

      {/* প্রিন্ট বাটন (প্রিন্টের সময় দেখা যাবে না) */}
      <div className="mt-6 flex gap-4 print:hidden">
        <button onClick={handlePrint} className="bg-[#0b3b60] text-white px-8 py-3 rounded-lg font-bold hover:bg-blue-800 shadow-lg">
          মেমো প্রিন্ট করুন
        </button>
        <Link href="/dashboard" className="bg-gray-600 text-white px-8 py-3 rounded-lg font-bold hover:bg-gray-700 shadow-lg">
          ড্যাশবোর্ডে ফিরুন
        </Link>
      </div>

      {/* মেমোর নিজস্ব স্টাইল */}
      <style jsx global>{`
        .receipt-wrapper {
          color: #171717 !important;
          background-color: #f3f4f6 !important;
        }
        
        .receipt-wrapper h1, 
        .receipt-wrapper h2, 
        .receipt-wrapper p, 
        .receipt-wrapper span, 
        .receipt-wrapper td, 
        .receipt-wrapper th, 
        .receipt-wrapper li,
        .receipt-wrapper strong,
        .receipt-wrapper div {
          color: #1f2937 !important;
        }

        .receipt-wrapper thead th {
          color: #ffffff !important;
        }

        .receipt-wrapper .bg-white,
        .receipt-wrapper .bg-gray-50,
        .receipt-wrapper .bg-gray-100 {
          background-color: #ffffff !important;
          color: #1f2937 !important;
        }

        @media print {
          @page { size: A4; margin: 0; }
          body { background: white !important; }
          .print\\:hidden { display: none !important; }
          .receipt-wrapper {
            background: white !important;
            padding: 0 !important;
          }
          .receipt-wrapper .bg-white { background: white !important; }
        }
      `}</style>
    </div>
  );
}