'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { supabase } from '../supabase';

// প্রতি পাতায় সর্বোচ্চ কয়টা আইটেম থাকবে
const ITEMS_PER_PAGE = 10;

// আইটেম কম থাকলে মেমো সর্বোচ্চ কতগুণ বড় হতে পারবে (1.5 = ১৫০%)
const MAX_SCALE = 1.5;

export default function Receipt() {
  const [saleData, setSaleData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [warranty, setWarranty] = useState('');
  const [overflowing, setOverflowing] = useState(false);
  const [scalePercent, setScalePercent] = useState(100);

  useEffect(() => {
    const savedWarranty = localStorage.getItem('warranty');
    if (savedWarranty) setWarranty(savedWarranty);
    fetchLatestSale();
  }, []);

  // মেমোর সাইজ নিজে নিজে ঠিক করা: আইটেম কম থাকলে বড়, বেশি থাকলে স্বাভাবিক
  useEffect(() => {
    if (!saleData) return;

    const fit = () => {
      const pageEls = Array.from(document.querySelectorAll<HTMLElement>('.memo-page'));
      let over = false;
      let common = MAX_SCALE;

      pageEls.forEach((page) => {
        const inner = page.querySelector<HTMLElement>('.memo-inner');
        if (!inner) return;

        const cs = window.getComputedStyle(page);
        const avail =
          page.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - 14;

        // স্বাভাবিক সাইজে মাপা
        inner.style.width = '100%';
        inner.style.transform = 'none';

        if (inner.offsetHeight > avail) {
          over = true;
          common = 1;
          return;
        }

        // সবচেয়ে বড় কতটা করা যায় সেটা খুঁজে বের করা
        let lo = 1;
        let hi = MAX_SCALE;
        for (let i = 0; i < 10; i += 1) {
          const mid = (lo + hi) / 2;
          inner.style.width = `${100 / mid}%`;
          inner.style.transform = `scale(${mid})`;
          const fitsHeight = inner.offsetHeight * mid <= avail;
          // পাশে লেখা কেটে যাচ্ছে কিনা (যেমন ঠিকানার বক্স) সেটাও দেখা
          const fitsWidth = inner.scrollWidth <= inner.clientWidth + 1;
          if (fitsHeight && fitsWidth) lo = mid;
          else hi = mid;
        }
        common = Math.min(common, lo);
      });

      // সব পাতায় একই সাইজ বসানো, যাতে দেখতে এক রকম লাগে
      pageEls.forEach((page) => {
        const inner = page.querySelector<HTMLElement>('.memo-inner');
        if (!inner) return;
        inner.style.width = `${100 / common}%`;
        inner.style.transform = common === 1 ? 'none' : `scale(${common})`;
      });

      setOverflowing(over);
      setScalePercent(Math.round(common * 100));
    };

    const timer = setTimeout(fit, 150);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => fit());
    }
    window.addEventListener('beforeprint', fit);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('beforeprint', fit);
    };
  }, [saleData]);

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
  if (!saleData) return <div className="p-10 text-center text-red-500 bg-white">মেমো পাওয়া যায়নি!</div>;

  const customer = saleData.customers;
  const items = saleData.sale_items || [];

  const saleDate = new Date(saleData.sale_date).toLocaleDateString('en-GB');

  // হিসাব: total_amount হলো ডিসকাউন্টের পরের মোট, তাই সাব-টোটাল = মোট + ডিসকাউন্ট
  const discount = Number(saleData.discount_amount) || 0;
  const grandTotal = Number(saleData.total_amount) || 0;
  const subTotal = grandTotal + discount;
  const paidAmount = Number(saleData.paid_amount) || 0;
  const dueAmount = Number(saleData.due_amount) || 0;

  // আইটেমগুলো ১০টা করে পাতায় ভাগ করা
  const pages: any[][] = [];
  for (let i = 0; i < items.length; i += ITEMS_PER_PAGE) {
    pages.push(items.slice(i, i + ITEMS_PER_PAGE));
  }
  if (pages.length === 0) pages.push([]);
  const totalPages = pages.length;

  return (
    <div
      lang="bn"
      translate="no"
      className="notranslate min-h-screen bg-gray-100 py-6 flex flex-col items-center print:bg-white print:py-0 receipt-wrapper"
    >
      {/* A4 মাপ পরীক্ষার বার্তা (প্রিন্টে আসবে না) */}
      <div
        className={`print:hidden mb-4 px-4 py-2 rounded-lg text-sm font-semibold border ${
          overflowing
            ? 'bg-red-50 border-red-300 text-red-700'
            : 'bg-green-50 border-green-300 text-green-700'
        }`}
      >
        {overflowing
          ? '⚠️ কোনো পাতার লেখা A4 এর বাইরে চলে যাচ্ছে। আমাকে জানান, ছোট করে দেব।'
          : `✅ সব লেখা A4 পাতার ভেতরে ধরেছে। মোট পাতা: ${totalPages}, মোট আইটেম: ${items.length}, মেমোর সাইজ: ${scalePercent}%`}
      </div>

      <div className="max-w-full overflow-x-auto print:overflow-visible">
        {pages.map((pageItems, pageIndex) => {
          const isLastPage = pageIndex === totalPages - 1;
          const startIndex = pageIndex * ITEMS_PER_PAGE;

          return (
            <div
              key={pageIndex}
              className={`memo-page bg-white shadow-lg mb-6 print:mb-0 print:shadow-none ${
                isLastPage ? 'last-page' : ''
              }`}
            >
              <div className="memo-inner">
                {/* হেডার (নিচে নীল বর্ডার লাইন, ফাঁকা জায়গা নেই) */}
                <div className="flex justify-between items-center pb-1.5 mb-2 border-b-[3px] border-[#0b3b60]">
                  <div className="flex items-center gap-2">
                    <div className="w-10 h-10 relative shrink-0">
                      <Image src="/logo.png" alt="Logo" fill className="object-contain" />
                    </div>
                    <div>
                      <h1 className="text-base font-bold text-[#0b3b60] leading-tight whitespace-nowrap">
                        Marium Computer & Technology
                      </h1>
                      <p className="text-[10px] text-blue-600 font-semibold leading-tight whitespace-nowrap">
                        Computer sell and service
                      </p>
                    </div>
                  </div>
                  <div className="text-right text-[10px] bg-gray-50 px-2 py-1 rounded border border-gray-300 leading-tight shrink-0">
                    <p className="font-bold text-gray-800 whitespace-nowrap">
                      📍 Joypurhat Pour Market, 2nd Floor, Joypurhat
                    </p>
                    <p className="font-bold text-gray-800 whitespace-nowrap">📞 Mobile: 01873885519</p>
                  </div>
                </div>

                {/* ইনভয়েস ও কাস্টমার তথ্য (প্রতি পাতায় থাকবে) */}
                <div className="flex justify-between mb-2">
                  <div className="bg-gray-50 px-2.5 py-1.5 rounded w-[49%] border border-gray-200 text-[11px] leading-snug">
                    <p className="text-gray-800">
                      📄 <strong>Invoice No:</strong> #INV-{saleData.id}
                    </p>
                    <p className="text-gray-800">
                      📅 <strong>Date:</strong> {saleDate}
                    </p>
                  </div>
                  <div className="bg-gray-50 px-2.5 py-1.5 rounded w-[49%] border border-gray-200 text-[11px] leading-snug">
                    <p className="text-gray-800">
                      👤 <strong>Customer Name:</strong> {customer?.name || 'General Customer'}
                    </p>
                    <p className="text-gray-800">
                      📱 <strong>Mobile:</strong> {customer?.phone || 'N/A'}
                    </p>
                    <p className="text-gray-800">
                      💳 <strong>Payment Method:</strong> <strong className="pay-badge">CASH</strong>
                    </p>
                  </div>
                </div>

                {/* প্রোডাক্ট টেবিল */}
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead>
                    <tr className="bg-[#0b3b60] text-white">
                      <th className="py-1 px-2 border border-[#0b3b60]">Sl.</th>
                      <th className="py-1 px-2 border border-[#0b3b60]">Product Name</th>
                      <th className="py-1 px-2 border border-[#0b3b60] text-center">Serial No.</th>
                      <th className="py-1 px-2 border border-[#0b3b60] text-center">Warranty</th>
                      <th className="py-1 px-2 border border-[#0b3b60] text-center">Qty</th>
                      <th className="py-1 px-2 border border-[#0b3b60] text-right">Rate</th>
                      <th className="py-1 px-2 border border-[#0b3b60] text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageItems.map((item: any, index: number) => (
                      <tr key={index} className="border-b border-gray-200">
                        <td className="py-1 px-2">{String(startIndex + index + 1).padStart(2, '0')}</td>
                        <td className="py-1 px-2 font-semibold">{item.products?.name}</td>
                        <td className="py-1 px-2 text-center">{item.product_serials?.serial_no || 'N/A'}</td>
                        <td className="py-1 px-2 text-center">{warranty || 'N/A'}</td>
                        <td className="py-1 px-2 text-center">{item.qty}</td>
                        <td className="py-1 px-2 text-right">৳ {Number(item.unit_price).toLocaleString()}</td>
                        <td className="py-1 px-2 text-right">৳ {Number(item.total_price).toLocaleString()}</td>
                      </tr>
                    ))}
                    {isLastPage &&
                      [...Array(Math.max(0, 3 - pageItems.length))].map((_, i) => (
                        <tr key={`empty-${i}`} className="border-b border-gray-200">
                          <td className="py-1 px-2">&nbsp;</td>
                          <td className="py-1 px-2"></td>
                          <td className="py-1 px-2"></td>
                          <td className="py-1 px-2"></td>
                          <td className="py-1 px-2"></td>
                          <td className="py-1 px-2"></td>
                          <td className="py-1 px-2"></td>
                        </tr>
                      ))}
                  </tbody>
                </table>

                {/* শেষ পাতায় হিসাব, শর্তাবলী (বামে) ও সাইন (ডানে) */}
                {isLastPage ? (
                  <>
                    <div className="flex justify-end mt-2 mb-2">
                      <div className="w-[48%] text-[11px] border border-gray-300 rounded overflow-hidden">
                        <div className="flex justify-between py-0.5 px-2.5 border-b border-gray-300 bg-gray-50">
                          <span>Sub-Total:</span>
                          <span className="font-semibold">৳ {subTotal.toLocaleString()}</span>
                        </div>

                        {discount > 0 && (
                          <div className="flex justify-between py-0.5 px-2.5 border-b border-gray-300">
                            <span>Discount:</span>
                            <span className="font-semibold">- ৳ {discount.toLocaleString()}</span>
                          </div>
                        )}

                        <div className="flex justify-between py-0.5 px-2.5 border-b border-gray-300 bg-gray-100 font-bold">
                          <span>Total Amount:</span>
                          <span>৳ {grandTotal.toLocaleString()}</span>
                        </div>

                        <div className="flex justify-between py-0.5 px-2.5 border-b border-gray-300">
                          <span>Paid Amount:</span>
                          <span className="font-semibold">৳ {paidAmount.toLocaleString()}</span>
                        </div>
                        <div
                          className={`flex justify-between py-0.5 px-2.5 font-bold ${
                            dueAmount > 0 ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'
                          }`}
                        >
                          <span>{dueAmount > 0 ? '⚠️' : '✅'} Due Amount:</span>
                          <span>৳ {dueAmount.toLocaleString()}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-between items-end mt-1">
                      {/* শর্তাবলী: বাম পাশে (সংখ্যা ইংরেজিতে, বাকি লেখা বাংলায়) */}
                      <div className="w-[64%] bg-gray-50 px-2.5 py-1.5 rounded border border-gray-200 text-[10px] leading-snug">
                        <p className="font-bold mb-0.5">📜 শর্তাবলী:</p>
                        <p className="text-gray-700">
                          1. ওয়ারেন্টি ক্লেইম যাচাই করতে 7-15 দিন সময় লাগতে পারে। পণ্য রিপ্লেস না হলে 50% পেমেন্ট
                          ফেরত দেওয়া হবে।
                        </p>
                        <p className="text-gray-700">2. ওয়ারেন্টি শুধুমাত্র এই মেমোর ভিত্তিতে প্রযোজ্য।</p>
                        <p className="text-gray-700">
                          3. বিক্রিত পণ্য ফেরত নেওয়া হয় না। বিশেষ ক্ষেত্রে পণ্যের মূল্য 50% ফেরতযোগ্য।
                        </p>
                      </div>

                      {/* সিগনেচার: ডান পাশে */}
                      <div className="text-center w-40 border-t border-gray-400 pt-1 text-[11px] font-semibold text-gray-700">
                        Seller Signature
                      </div>
                    </div>
                  </>
                ) : (
                  <p className="text-right text-[10px] text-gray-500 mt-2">পরের পাতায় চলবে...</p>
                )}

                {/* ফুটার (এখন লেখার ঠিক নিচেই থাকবে, পাতার একদম নিচে নয়) */}
                <div className="text-center text-[9px] text-gray-500 mt-4">
                  <p className="font-bold text-gray-700 text-[11px]">ধন্যবাদ! আবার আসবেন।</p>
                  <p>
                    Marium Computer & Technology • Joypurhat • Computer sell and service
                    {totalPages > 1 && ` • Page ${pageIndex + 1} of ${totalPages}`}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* প্রিন্ট বাটন (প্রিন্টের সময় দেখা যাবে না) */}
      <div className="mt-2 flex gap-4 print:hidden">
        <button
          onClick={handlePrint}
          className="bg-[#0b3b60] text-white px-8 py-3 rounded-lg font-bold hover:bg-blue-800 shadow-lg"
        >
          মেমো প্রিন্ট করুন
        </button>
        <Link
          href="/dashboard"
          className="bg-gray-600 text-white px-8 py-3 rounded-lg font-bold hover:bg-gray-700 shadow-lg"
        >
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

        /* পেমেন্ট মেথডের মান (CASH): লেবেলের সমান সাইজ, নীল রঙের বোল্ড লেখা */
        .receipt-wrapper .pay-badge {
          color: #0b3b60 !important;
          font-size: inherit;
          font-weight: 700;
          letter-spacing: 0.3px;
        }

        /* A4 পাতা: ব্যাকগ্রাউন্ড গ্রাফিক্স অপশন বন্ধ থাকলেও রং প্রিন্ট হবে */
        .memo-page,
        .memo-page * {
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }

        .memo-page {
          width: 210mm;
          height: 297mm;
          padding: 8mm 14mm;
          box-sizing: border-box;
          overflow: hidden;
        }

        /* ভেতরের লেখা: সাইজ বাড়ানো-কমানো এখানে হয় */
        .memo-inner {
          width: 100%;
          transform-origin: top left;
        }

        @media print {
          @page {
            size: A4;
            margin: 0;
          }
          body {
            background: white !important;
          }
          .print\\:hidden {
            display: none !important;
          }
          .receipt-wrapper {
            background: white !important;
            padding: 0 !important;
          }
          .receipt-wrapper .bg-white {
            background: white !important;
          }
          .memo-page {
            height: 296mm;
            margin: 0 !important;
            box-shadow: none !important;
            break-after: page;
            page-break-after: always;
          }
          .memo-page.last-page {
            break-after: auto;
            page-break-after: auto;
          }
        }
      `}</style>
    </div>
  );
}