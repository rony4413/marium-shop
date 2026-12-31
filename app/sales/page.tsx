'use client';
import { fetchReturnAdjustmentsBySaleIds } from '../../lib/returnAdjustments';

import SalesModeToolbar from '../../components/SalesModeToolbar';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { supabase } from '../supabase';
import Footer from '../components/Footer';

const PASS_KEY = 'marium_pos_pass';
const AUTH_KEY = 'marium_pos_auth';

function getDiscountAmount(sale: any, rawItemsSellSum: number, bill: number): number {
  const explicitDiscount = Number(
    sale?.discount ?? sale?.discount_amount ?? sale?.discount_tk ?? sale?.less_amount ?? 0
  );

  if (explicitDiscount > 0) {
    return explicitDiscount;
  }

  if (rawItemsSellSum > bill && bill >= 0) {
    return rawItemsSellSum - bill;
  }

  return 0;
}

export default function SalesHistory() {
  const [authChecked, setAuthChecked] = useState(false);
  const [unlocked, setUnlocked] = useState(false);

  const [sales, setSales] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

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
    setLoading(true);

    const { data: salesData } = await supabase
      .from('sales')
      .select(`
        *,
        customers ( name, phone )
      `)
      .order('created_at', { ascending: false });

    if (!salesData || salesData.length === 0) {
      setSales([]);
      setLoading(false);
      return;
    }

    const saleIds = salesData.map((s: any) => s.id).filter(Boolean);
    let itemsBySale: Record<string, any[]> = {};
    let productsMap: Record<string, any> = {};

    if (saleIds.length > 0) {
      const { data: saleItems } = await supabase
        .from('sale_items')
        .select('*')
        .in('sale_id', saleIds);

      (saleItems || []).forEach((it: any) => {
        if (!itemsBySale[it.sale_id]) itemsBySale[it.sale_id] = [];
        itemsBySale[it.sale_id].push(it);
      });

      const productIds = Array.from(
        new Set((saleItems || []).map((it: any) => it.product_id).filter(Boolean))
      );

      if (productIds.length > 0) {
        const { data: prods } = await supabase
          .from('products')
          .select('id, name, purchase_price')
          .in('id', productIds);

        (prods || []).forEach((p: any) => {
          productsMap[p.id] = p;
        });
      }
    }

    const enrichedSales = salesData.map((sale: any) => {
      const sItems = itemsBySale[sale.id] || [];
      const bill = Number(sale.total_amount || 0);
      let profit = 0;

      const productNames = Array.from(
        new Set(
          sItems
            .map((it: any) => {
              const prod = productsMap[it.product_id] || null;
              return it.product_name || prod?.name || '';
            })
            .map((n: string) => String(n || '').trim())
            .filter(Boolean)
        )
      );

      if (sItems.length > 0) {
        let rawItemsSellSum = 0;
        let totalCostSum = 0;

        for (const it of sItems) {
          const prod = productsMap[it.product_id] || null;
          const qty = Number(it.qty || 1);
          const unitSell = Number(it.unit_price || 0);
          const totalSell =
            it.total_price !== undefined && it.total_price !== null
              ? Number(it.total_price)
              : unitSell * qty;
          const unitCost = Number(it.unit_cost ?? prod?.purchase_price ?? 0);

          rawItemsSellSum += totalSell;
          totalCostSum += unitCost * qty;
        }

        const saleDiscount = getDiscountAmount(sale, rawItemsSellSum, bill);
        const effectiveSell = Math.max(0, rawItemsSellSum - saleDiscount);
        profit = effectiveSell - totalCostSum;
      } else {
        const fallbackDiscount = Number(
          sale?.discount ?? sale?.discount_amount ?? sale?.discount_tk ?? sale?.less_amount ?? 0
        );
        const netBill = Math.max(0, bill - fallbackDiscount);
        profit = netBill - Number(sale.total_cost || 0);
      }

      return {
        ...sale,
        profit,
        productNames,
      };
    });
    const retMap = await fetchReturnAdjustmentsBySaleIds(salesData.map((x: any) => x.id));
    const adjustedSales = enrichedSales.map((row: any) => { const adj = retMap[String(row.id)]; if (!adj) return row; const netProfit = Number(row.profit || 0) - (adj.returnedSellTotal - adj.returnedCostTotal) + adj.extraAmountTotal; return { ...row, profit: netProfit, returnAdjustment: adj }; });
    setSales(adjustedSales);
    setLoading(false);
  };

  const filteredSales = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sales;

    return sales.filter((sale: any) => {
      const invoiceText = `inv-${sale.id ?? ''} #inv-${sale.id ?? ''} ${sale.id ?? ''}`.toLowerCase();
      const phoneText = String(sale.customers?.phone || '').toLowerCase();
      const customerNameText = String(sale.customers?.name || '').toLowerCase();
      const productsText = Array.isArray(sale.productNames)
        ? sale.productNames.join(' ').toLowerCase()
        : '';

      return (
        invoiceText.includes(q) ||
        phoneText.includes(q) ||
        customerNameText.includes(q) ||
        productsText.includes(q)
      );
    });
  }, [sales, searchQuery]);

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

  const totalSalesProfit = filteredSales.reduce((sum, s) => sum + Number(s.profit || 0), 0);

  return (
    <div className="min-h-screen bg-[#0f172a] p-3 sm:p-4 relative text-white flex flex-col font-sans">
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
            <p className="text-xs sm:text-sm text-gray-400">
              বিগত সব বিক্রয়ের তালিকা | মোট প্রফিট:{' '}
              <span
                className={`font-bold ${
                  totalSalesProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {totalSalesProfit >= 0 ? '+' : ''}৳ {totalSalesProfit.toLocaleString()}
              </span>
            </p>
          </div>
          <Link
            href="/dashboard"
            className="bg-gray-600 text-white px-4 py-2 rounded hover:bg-gray-700 transition text-center text-sm font-medium"
          >
            ড্যাশবোর্ডে ফিরুন
          </Link>
        </div>

        <div className="mb-4 bg-white/5 backdrop-blur-md p-3.5 rounded-lg border border-white/10 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative flex-1">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="প্রোডাক্টের নাম, কাস্টমারের মোবাইল নম্বর বা ইনভয়েস নম্বর দিয়ে খুঁজুন..."
              className="w-full bg-black/30 border border-white/15 rounded-lg py-2.5 px-4 pl-10 text-sm text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <span className="absolute left-3 top-2.5 text-gray-400">🔍</span>
          </div>
          {searchQuery.trim() !== '' && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-gray-200 whitespace-nowrap"
            >
              ক্লিয়ার
            </button>
          )}
        </div>

        <div className="bg-white/5 backdrop-blur-md rounded-lg shadow-lg border border-white/10 overflow-x-auto">
          <div className="max-w-7xl mx-auto px-4"><SalesModeToolbar sales={sales} onCompleted={fetchSales} /></div>
      <table className="w-full min-w-[780px] text-left border-collapse">
            <thead>
              <tr className="bg-white/10 border-b border-white/10 text-xs sm:text-sm">
                <th className="p-3 sm:p-4 font-semibold">তারিখ</th>
                <th className="p-3 sm:p-4 font-semibold">ইনভয়েস নং</th>
                <th className="p-3 sm:p-4 font-semibold">কাস্টমার ও নম্বর</th>
                <th className="p-3 sm:p-4 font-semibold">বিক্রিত প্রোডাক্ট</th>
                <th className="p-3 sm:p-4 font-semibold">মোট বিল</th>
                <th className="p-3 sm:p-4 font-semibold">বাকি</th>
                <th className="p-3 sm:p-4 font-semibold">প্রফিট</th>
                <th className="p-3 sm:p-4 font-semibold text-center">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="text-xs sm:text-sm">
              {loading ? (
                <tr>
                  <td colSpan={8} className="p-4 text-center text-gray-400">
                    লোড হচ্ছে...
                  </td>
                </tr>
              ) : filteredSales.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-4 text-center text-gray-400">
                    {searchQuery.trim() !== ''
                      ? 'সার্চের সাথে মিলে এমন কোনো বিক্রয় পাওয়া যায়নি'
                      : 'কোনো বিক্রয় পাওয়া যায়নি'}
                  </td>
                </tr>
              ) : (
                filteredSales.map((sale) => {
                  const pVal = Number(sale.profit || 0);
                  const prodText =
                    Array.isArray(sale.productNames) && sale.productNames.length > 0
                      ? sale.productNames.join(', ')
                      : 'N/A';

                  return (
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
                        <p className="text-xs text-blue-200 font-mono">
                          {sale.customers?.phone || 'N/A'}
                        </p>
                      </td>
                      <td className="p-3 sm:p-4 text-gray-200 max-w-[220px]">
                        <p className="line-clamp-2">{prodText}</p>
                      </td>
                      <td className="p-3 sm:p-4 text-gray-300 whitespace-nowrap">
                        ৳ {Number(sale.total_amount || 0).toLocaleString()}
                      </td>
                      <td
                        className={`p-3 sm:p-4 font-bold whitespace-nowrap ${
                          sale.due_amount > 0 ? 'text-red-400' : 'text-green-400'
                        }`}
                      >
                        ৳ {Number(sale.due_amount || 0).toLocaleString()}
                      </td>
                      <td
                        className={`p-3 sm:p-4 font-bold whitespace-nowrap ${
                          pVal >= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {pVal >= 0 ? '+' : ''}৳ {pVal.toLocaleString()}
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
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
<Footer />
    </div>
  );
}






