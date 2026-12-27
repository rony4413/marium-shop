'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { supabase } from '../supabase';

// প্রতি পাতায় সর্বোচ্চ কয়টা আইটেম থাকবে
const ITEMS_PER_PAGE = 10;

// আইটেম কম থাকলে মেমো সর্বোচ্চ কতগুণ বড় হতে পারবে (1.5 = ১৫০%)
const MAX_SCALE = 1.55;

function toTitleCase(v?: string | null) { if (!v) return ""; return v.replace(/\b\p{L}/gu, (c) => c.toUpperCase()); }

export default function Receipt() {
  const [saleData, setSaleData] = useState<any>(null);
  const [comboMap, setComboMap] = useState<Record<string, any[]>>({});
  const [showComboLines, setShowComboLines] = useState(true);
  const [loading, setLoading] = useState(true);
  const [warranty, setWarranty] = useState('');
  const [itemWarrantyMap, setItemWarrantyMap] = useState<Record<string, string>>({});
  const [overflowing, setOverflowing] = useState(false);
  const [scalePercent, setScalePercent] = useState(100);
  const [extraChargesRaw, setExtraChargesRaw] = useState<any[] | null>(null);

  useEffect(() => {
    const savedWarranty = localStorage.getItem('warranty');
    if (savedWarranty) setWarranty(savedWarranty);
    fetchLatestSale();
  }, []);

  // মেমোর সাইজ নিজে নিজে ঠিক করা: আইটেম কম থাকলে বড়, বেশি থাকলে স্বাভাবিক
    // [auto-fit-v2] proportional A4 auto-scaling (fits 1 page, never clips horizontally)
      // [auto-fit-v4] proportional A4 auto-scaling (height-fit + header text shrink)
  // - fills A4: 1-3 items up to ~140%, many items shrink below 100%
  // - never clips right edge: any text sticking past page width is slightly shrunk
    // [auto-fit-v4] proportional A4 auto-scaling (height-fit + header text shrink)
  // - fills A4: 1-3 items up to ~140%, many items shrink below 100%
  // - never clips right edge: any text sticking past page width is slightly shrunk
  useEffect(() => {
    if (!saleData) return;

    const fit = () => {
      const pageEls = Array.from(document.querySelectorAll<HTMLElement>('.memo-page'));
      if (pageEls.length === 0) return;

      const HARD_MAX = Math.min(MAX_SCALE, 1.4);
      const HARD_MIN = 0.2;
      let over = false;
      let common = HARD_MAX;

      const shrinkToFitWidth = (root: HTMLElement) => {
        for (let pass = 0; pass < 14; pass += 1) {
          const limitRight = root.getBoundingClientRect().right + 0.5;
          const offenders: HTMLElement[] = [];

          root.querySelectorAll<HTMLElement>('*').forEach((el) => {
            let hasText = false;
            el.childNodes.forEach((n) => {
              if (n.nodeType === 3 && (n.textContent || '').trim().length > 0) {
                hasText = true;
              }
            });
            if (!hasText) return;
            const r = el.getBoundingClientRect();
            if (r.width <= 0) return;
            if (r.right > limitRight) offenders.push(el);
          });

          if (offenders.length === 0) return;

          offenders.forEach((el) => {
            const cs = window.getComputedStyle(el);
            const fs = parseFloat(cs.fontSize);
            if (!Number.isFinite(fs) || fs <= 0) return;
            const origAttr = el.getAttribute('data-fit-orig-fs');
            const orig = origAttr ? parseFloat(origAttr) : fs;
            if (!origAttr) el.setAttribute('data-fit-orig-fs', String(fs));
            const next = Math.max(orig * 0.65, fs * 0.95);
            if (next < fs - 0.01) el.style.fontSize = `${next}px`;
          });
        }
      };

      pageEls.forEach((page) => {
        const inner = page.querySelector<HTMLElement>('.memo-inner');
        if (!inner) return;

        inner.querySelectorAll<HTMLElement>('*').forEach((el) => {
          const origAttr = el.getAttribute('data-fit-orig-fs');
          if (origAttr) {
            el.style.fontSize = `${origAttr}px`;
            el.removeAttribute('data-fit-orig-fs');
          }
        });

        const pageCs = window.getComputedStyle(page);
        const availW =
          page.clientWidth -
          parseFloat(pageCs.paddingLeft) -
          parseFloat(pageCs.paddingRight);
        const availH =
          page.clientHeight -
          parseFloat(pageCs.paddingTop) -
          parseFloat(pageCs.paddingBottom);
        if (availW <= 0 || availH <= 0) return;

        inner.style.transform = 'none';
        inner.style.transformOrigin = 'top left';
        inner.style.marginLeft = '0';
        inner.style.marginRight = '0';
        inner.style.width = '100%';

        const innerCs = window.getComputedStyle(inner);
        const isBorderBox = innerCs.boxSizing === 'border-box';
        const padX = isBorderBox
          ? 0
          : parseFloat(innerCs.paddingLeft) +
            parseFloat(innerCs.paddingRight) +
            parseFloat(innerCs.borderLeftWidth) +
            parseFloat(innerCs.borderRightWidth);
        const borderY =
          parseFloat(innerCs.borderTopWidth) +
          parseFloat(innerCs.borderBottomWidth);

        const layoutWFor = (s: number) => Math.max(1, availW / s - padX);

        const visualHeightAt = (s: number) => {
          inner.style.width = `${layoutWFor(s)}px`;
          return (inner.scrollHeight + borderY) * s;
        };

        let scale: number;
        if (visualHeightAt(HARD_MAX) <= availH) {
          scale = HARD_MAX;
        } else if (visualHeightAt(HARD_MIN) > availH) {
          scale = HARD_MIN;
        } else {
          let lo = HARD_MIN;
          let hi = HARD_MAX;
          for (let i = 0; i < 10; i += 1) {
            const mid = (lo + hi) / 2;
            if (visualHeightAt(mid) <= availH) lo = mid;
            else hi = mid;
          }
          scale = lo;
        }

        inner.style.width = `${layoutWFor(scale)}px`;
        inner.style.transform = `scale(${scale})`;

        shrinkToFitWidth(inner);

        const rect = inner.getBoundingClientRect();
        if (rect.height > availH + 0.5) {
          scale *= availH / rect.height;
          inner.style.width = `${layoutWFor(scale)}px`;
          inner.style.transform = `scale(${scale})`;
          shrinkToFitWidth(inner);
          over = true;
        }

        common = Math.min(common, scale);
      });

      setOverflowing(over);
      setScalePercent(Math.round(common * 100));
    };

    fit();
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(fit);
    });
    const timer = window.setTimeout(fit, 150);
    window.addEventListener('resize', fit);

    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      window.clearTimeout(timer);
      window.removeEventListener('resize', fit);
    };
  }, [saleData, showComboLines, extraChargesRaw]);

  const fetchLatestSale = async () => {
    const { data } = await supabase
      .from('sales')
      .select(`
        id, sale_date, total_amount, paid_amount, due_amount, due_date, discount_amount, payment_method, extra_charge_label, extra_charge_amount,
        customers ( name, phone, address ),
        sale_items (
          qty, unit_price, total_price, product_id, serial_id,
          products ( id, name, entry_type ),
          product_serials ( serial_no )
        )
      `)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (data) {
      setSaleData(data);
      // fetch extra service charge lines (graceful if extra_charges column is missing)
      try {
        const { data: ecRow, error: ecErr } = await supabase
          .from('sales')
          .select('extra_charges')
          .eq('id', data.id)
          .maybeSingle();
        if (!ecErr && ecRow && Array.isArray((ecRow as any).extra_charges)) {
          setExtraChargesRaw((ecRow as any).extra_charges);
        } else {
          setExtraChargesRaw(null);
        }
      } catch {
        setExtraChargesRaw(null);
      }
    try {
      const raw = localStorage.getItem('item_warranties_' + String(data.id));
      if (raw) setItemWarrantyMap(JSON.parse(raw));
    } catch {}

      const comboProductIds = Array.from(
        new Set(
          (data.sale_items || [])
            .filter((si: any) => si.products?.entry_type === 'combo' && si.product_id)
            .map((si: any) => si.product_id)
        )
      );

      if (comboProductIds.length > 0) {
        const { data: comboRows } = await supabase
          .from('combo_items')
          .select('*')
          .in('parent_product_id', comboProductIds)
          .order('sort_order', { ascending: true });

        const grouped: Record<string, any[]> = {};
        (comboRows || []).forEach((row: any) => {
          const key = String(row.parent_product_id);
          if (!grouped[key]) grouped[key] = [];
          grouped[key].push(row);
        });
        setComboMap(grouped);
      }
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

  const discount = Number(saleData.discount_amount) || 0;
  const grandTotal = Number(saleData.total_amount) || 0;
  const subTotal = grandTotal + discount;
  const extraChargeAmount = Number(saleData?.extra_charge_amount ?? saleData?.extraChargeAmount ?? 0) || 0;
  const extraChargeLabel = (saleData?.extra_charge_label ?? saleData?.extraChargeLabel ?? 'Service Charge').toString().trim() || 'Service Charge';
  const extraLines: Array<{ label: string; amount: number }> = (() => {
    const raw = extraChargesRaw ?? (saleData as any)?.extra_charges ?? (saleData as any)?.extraCharges;
    if (Array.isArray(raw)) {
      const cleaned = raw
        .map((l: any) => ({
          label: String(l?.label ?? '').trim() || 'Service Charge',
          amount: Number(l?.amount ?? 0) || 0,
        }))
        .filter((l: any) => l.amount > 0);
      if (cleaned.length > 0) return cleaned;
    }
    if (extraChargeAmount > 0) return [{ label: extraChargeLabel, amount: extraChargeAmount }];
    return [];
  })();
  const paidAmount = Number(saleData.paid_amount) || 0;
  const dueAmount = Number(saleData.due_amount) || 0;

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
      {/* A4 মাপ পরীক্ষার বার্তা ও কম্বো ভিউ টগল (প্রিন্টে আসবে না) */}
      <div className="print:hidden mb-4 flex flex-wrap items-center justify-center gap-3">
        <div
          className={`px-4 py-2 rounded-lg text-sm font-semibold border ${
            overflowing
              ? 'bg-red-50 border-red-300 text-red-700'
              : 'bg-green-50 border-green-300 text-green-700'
          }`}
        >
          {overflowing
            ? '⚠️ কোনো পাতার লেখা A4 এর বাইরে চলে যাচ্ছে। আমাকে জানান, ছোট করে দেব।'
            : `✅ সব লেখা A4 পাতার ভেতরে ধরেছে। মোট পাতা: ${totalPages}, মোট আইটেম: ${(items.length + extraLines.length)}, মেমোর সাইজ: ${scalePercent}%`}
        </div>

        <button
          type="button"
          onClick={() => setShowComboLines((prev) => !prev)}
          className="px-4 py-2 rounded-lg text-sm font-semibold border border-[#0b3b60] bg-white text-[#0b3b60] hover:bg-blue-50"
        >
          {showComboLines ? '📦 বক্স হিসেবে দেখুন' : '📋 লাইন বাই লাইন পার্টস দেখুন'}
        </button>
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
                {/* হেডার */}
                <div className="flex items-center gap-3 pb-1.5 mb-2 border-b-[3px] border-[#0b3b60]">
                  <div className="w-10 h-10 relative shrink-0">
                    <Image src="/logo.png" alt="Logo" fill className="object-contain" />
                  </div>
                  <div className="flex-1 min-w-0 space-y-0.5">
                    <div className="flex items-baseline justify-between gap-8">
                      <h1 className="text-sm font-bold text-[#0b3b60] leading-tight whitespace-nowrap">
                        Marium Computer &amp; Technology
                      </h1>
                      <p className="text-xs font-bold text-gray-800 leading-tight whitespace-nowrap text-right shrink-0">
                        Joypurhat Pouro Market, 2nd Floor, Joypurhat
                      </p>
                    </div>
                    <div className="flex items-baseline justify-between gap-8">
                      <p className="text-xs font-semibold text-blue-600 leading-tight whitespace-nowrap">
                        Computer sell and service
                      </p>
                      <p className="text-xs font-bold text-gray-800 leading-tight whitespace-nowrap text-right shrink-0">
                        📞 Mobile: 01873885519
                      </p>
                    </div>
                  </div>
                </div>

                {/* ইনভয়েস ও কাস্টমার তথ্য */}
                <div className="flex justify-between mb-2">
                  <div className="bg-gray-50 px-2.5 py-1.5 rounded w-[49%] border border-gray-200 text-[13px] leading-snug">
  <p className="text-gray-800">
    👤 <strong>Customer Name:</strong> {toTitleCase(customer?.name || saleData.customer_name || 'General Customer')}
  </p>
  <p className="text-gray-800">
    📱 <strong>Mobile:</strong> {customer?.phone || saleData.customer_phone || 'N/A'}
  </p>
  <p className="text-gray-800">
    <strong>Address:</strong> {toTitleCase(saleData.customer_address || saleData.address || customer?.address || 'N/A')}
  </p>
  <p className="text-gray-800">
    💳 <strong>Payment Method:</strong> <strong className="pay-badge">{String(saleData.payment_method || saleData.paymentMethod || saleData.payment_type || saleData.method || 'CASH').toUpperCase()}</strong>
  </p>
</div>
<div className="bg-gray-50 px-2.5 py-1.5 rounded w-[49%] border border-gray-200 text-[13px] leading-snug">
  <p className="text-gray-800">
    📄 <strong>Invoice No:</strong> #INV-{saleData.id}
  </p>
  <p className="text-gray-800">
    📅 <strong>Date:</strong> {saleDate}
  </p>
</div>
                </div>

                {/* প্রোডাক্ট টেবিল */}
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead>
                    <tr className="bg-[#0b3b60] text-white">
                      <th className="py-1.5 px-2.5 border border-[#0b3b60]">Sl.</th>
                      <th className="py-1.5 px-2.5 border border-[#0b3b60]">Product Name</th>
                      <th className="py-1.5 px-2.5 border border-[#0b3b60] text-center">Serial No.</th>
                      <th className="py-1.5 px-2.5 border border-[#0b3b60] text-center">Warranty</th>
                      <th className="py-1.5 px-2.5 border border-[#0b3b60] text-center">Qty</th>
                      <th className="py-1.5 px-2.5 border border-[#0b3b60] text-right">Rate</th>
                      <th className="py-1.5 px-2.5 border border-[#0b3b60] text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageItems.map((item: any, index: number) => {
                      const prodId = item.product_id || item.products?.id;
                      const isCombo = item.products?.entry_type === 'combo';
                      const subLines = isCombo ? comboMap[String(prodId)] || [] : [];

                      return (
                        <>
                          <tr key={`item-${index}`} className="border-b border-gray-200">
                            <td className="py-1.5 px-2.5">
                              {String(startIndex + index + 1).padStart(2, '0')}
                            </td>
                            <td className="py-1.5 px-2.5 font-semibold">
                              {toTitleCase(item.products?.name)}
                              {isCombo && (
                                <span className="ml-1.5 text-[9px] px-1.5 py-0.5 rounded bg-gray-100 border border-gray-300 font-normal">
                                  Combo / PC Box
                                </span>
                              )}
                            </td>
                            <td className="py-1.5 px-2.5 text-center">
                              {(Array.isArray(item.product_serials) ? item.product_serials[0]?.serial_no : item.product_serials?.serial_no) || item.serial_no || item.serial || 'N/A'}
                            </td>
                            <td className="py-1.5 px-2.5 text-center">{(() => { const sNo = (Array.isArray(item.product_serials) ? item.product_serials[0]?.serial_no : item.product_serials?.serial_no) || item.serial_no || ''; return (item.serial_id ? itemWarrantyMap[String(item.serial_id)] : '') || (sNo ? itemWarrantyMap[String(sNo)] : '') || (item.product_id ? itemWarrantyMap[String(item.product_id)] : '') || item.warranty || item.products?.warranty || 'N/A'; })()}</td>
                            <td className="py-1.5 px-2.5 text-center">{item.qty}</td>
                            <td className="py-1.5 px-2.5 text-right">
                              ৳ {Number(item.unit_price).toLocaleString()}
                            </td>
                            <td className="py-1.5 px-2.5 text-right">
                              ৳ {Number(item.total_price).toLocaleString()}
                            </td>
                          </tr>

                          {showComboLines &&
                            subLines.map((sub: any, subIdx: number) => (
                              <tr
                                key={`sub-${index}-${subIdx}`}
                                className="border-b border-dashed border-gray-200 bg-gray-50 text-[10px]"
                              >
                                <td className="py-0.5 px-2 text-gray-400">↳</td>
                                <td className="py-0.5 pl-5 pr-2 text-gray-700">
                                  • {toTitleCase(sub?.item_name)}
                                </td>
                                <td className="py-0.5 px-2 text-center text-gray-600">
                                  {sub.serial_no || '-'}
                                </td>
                                <td className="py-0.5 px-2 text-center text-gray-600">
                                  {sub.warranty || '-'}
                                </td>
                                <td className="py-0.5 px-2 text-center text-gray-700">
                                  {sub.qty}
                                </td>
                                <td className="py-0.5 px-2 text-right text-gray-600">
                                  {Number(sub.unit_price) > 0
                                    ? `৳ ${Number(sub.unit_price).toLocaleString()}`
                                    : '-'}
                                </td>
                                <td className="py-0.5 px-2 text-right text-gray-600">-</td>
                              </tr>
                            ))}
                        </>
                      );
                    })}

                    {isLastPage && extraLines.map((ln, li) => (
                      <tr key={`svc-${li}`} className="border-b border-gray-200">
                        <td className="py-1.5 px-2.5 text-center">
                          {String(startIndex + pageItems.length + li + 1).padStart(2, '0')}
                        </td>
                        <td className="py-1.5 px-2.5 font-semibold">{ln.label}</td>
                        <td className="py-1.5 px-2.5 text-center">-</td>
                        <td className="py-1.5 px-2.5 text-center">-</td>
                        <td className="py-1.5 px-2.5 text-center">1</td>
                        <td className="py-1.5 px-2.5 text-right">৳ {ln.amount.toLocaleString()}</td>
                        <td className="py-1.5 px-2.5 text-right font-semibold">৳ {ln.amount.toLocaleString()}</td>
                      </tr>
                    ))}

                    {isLastPage && items.length > 0 &&
                      [...Array(Math.max(0, 3 - pageItems.length - extraLines.length))].map((_, i) => (
                        <tr key={`empty-${i}`} className="border-b border-gray-200">
                          <td className="py-1.5 px-2.5">&nbsp;</td>
                          <td className="py-1.5 px-2.5"></td>
                          <td className="py-1.5 px-2.5"></td>
                          <td className="py-1.5 px-2.5"></td>
                          <td className="py-1.5 px-2.5"></td>
                          <td className="py-1.5 px-2.5"></td>
                          <td className="py-1.5 px-2.5"></td>
                        </tr>
                      ))}
            </tbody>
                </table>

                {/* শেষ পাতায় হিসাব, শর্তাবলী ও সাইন */}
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

                      <div className="text-center w-40 border-t border-gray-400 pt-1 text-[11px] font-semibold text-gray-700">
                        Seller Signature
                      </div>
                    </div>
                  </>
                ) : (
                  <p className="text-right text-[10px] text-gray-500 mt-2">পরের পাতায় চলবে...</p>
                )}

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

      {/* প্রিন্ট বাটন */}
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

        .receipt-wrapper .pay-badge {
          color: #0b3b60 !important;
          font-size: inherit;
          font-weight: 700;
          letter-spacing: 0.3px;
        }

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















