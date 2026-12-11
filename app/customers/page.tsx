'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { supabase } from '../supabase';
import Footer from '../components/Footer';

const glass = 'bg-black/30 backdrop-blur-[3px] border border-white/15';
const menuItem =
  'flex items-center gap-3 px-4 py-3 text-gray-200 hover:bg-white/10 hover:text-white rounded-lg transition-colors';

const PASS_KEY = 'marium_pos_pass';
const AUTH_KEY = 'marium_pos_auth';

const getSupplierName = (product: any) => {
  if (!product) return 'N/A';
  return product.supplier || product.supplier_name || 'N/A';
};

export default function CustomerLedger() {
  const [authChecked, setAuthChecked] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [customers, setCustomers] = useState<any[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | number | null>(null);
  const [customerSales, setCustomerSales] = useState<any[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);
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
    setLoading(true);
    const { data, error } = await supabase
      .from('customers')
      .select(`
        id, name, phone,
        sales ( due_amount )
      `)
      .order('name', { ascending: true });

    if (!error && data) {
      const formattedData = data.map((customer: any) => {
        const totalDue = (customer.sales || []).reduce(
          (sum: number, sale: any) => sum + Number(sale.due_amount || 0),
          0
        );
        return { ...customer, totalDue };
      });

      setCustomers(formattedData);
    }
    setLoading(false);
  };

  const handleOpenCustomerDetails = async (customer: any) => {
    const customerId = customer?.id;
    setSelectedCustomerId(customerId);
    setDetailLoading(true);
    setCustomerSales([]);

    try {
      let { data: salesRows, error: salesErr } = await supabase
        .from('sales')
        .select('*')
        .eq('customer_id', customerId)
        .order('id', { ascending: false });

      if ((!salesRows || salesRows.length === 0) && (customer?.phone || customer?.name)) {
        const { data: allCustomers } = await supabase.from('customers').select('id, name, phone');
        const matchingIds = (allCustomers || [])
          .filter((c: any) => {
            const samePhone =
              customer?.phone && c.phone && String(c.phone).trim() === String(customer.phone).trim();
            const sameName =
              customer?.name &&
              c.name &&
              String(c.name).trim().toLowerCase() === String(customer.name).trim().toLowerCase();
            return samePhone || sameName;
          })
          .map((c: any) => c.id);

        if (matchingIds.length > 0) {
          const fallbackRes = await supabase
            .from('sales')
            .select('*')
            .in('customer_id', matchingIds)
            .order('id', { ascending: false });
          salesRows = fallbackRes.data || [];
          salesErr = fallbackRes.error;
        }
      }

      if (salesErr || !salesRows || salesRows.length === 0) {
        setCustomerSales([]);
        return;
      }

      const saleIds = salesRows.map((s: any) => s.id);
      const { data: saleItemsRows } = await supabase
        .from('sale_items')
        .select('*')
        .in('sale_id', saleIds);

      const productIds = Array.from(
        new Set((saleItemsRows || []).map((it: any) => it.product_id).filter(Boolean))
      );
      const serialIds = Array.from(
        new Set((saleItemsRows || []).map((it: any) => it.serial_id).filter(Boolean))
      );

      let productsMap: Record<string, any> = {};
      if (productIds.length > 0) {
        const { data: prods } = await supabase.from('products').select('*').in('id', productIds);
        (prods || []).forEach((p: any) => {
          productsMap[p.id] = p;
        });
      }

      let serialsMap: Record<string, any> = {};
      if (serialIds.length > 0) {
        const { data: sers } = await supabase
          .from('product_serials')
          .select('id, serial_no')
          .in('id', serialIds);
        (sers || []).forEach((s: any) => {
          serialsMap[s.id] = s;
        });
      }

      const enrichedSales = salesRows.map((sale: any) => {
        const items = (saleItemsRows || [])
          .filter((it: any) => it.sale_id === sale.id)
          .map((it: any) => ({
            ...it,
            products: productsMap[it.product_id] || null,
            product_serials: serialsMap[it.serial_id] || null,
          }));
        return { ...sale, sale_items: items };
      });

      setCustomerSales(enrichedSales);
    } finally {
      setDetailLoading(false);
    }
  };

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) || null,
    [customers, selectedCustomerId]
  );

  const summary = useMemo(() => {
    let totalBill = 0;
    let totalPaid = 0;
    let totalDue = 0;
    let totalProfit = 0;
    const soldItems: any[] = [];
    const methods = new Set<string>();

    for (const sale of customerSales) {
      const bill = Number(sale.total_amount || 0);
      const paid = Number(sale.paid_amount || 0);
      const due = Number(sale.due_amount || 0);

      totalBill += bill;
      totalPaid += paid;
      totalDue += due;

      if (sale.payment_method) {
        methods.add(String(sale.payment_method));
      } else if (paid > 0 && due === 0) {
        methods.add('ক্যাশ / পরিশোধিত');
      } else if (due > 0) {
        methods.add('বাকি / আংশিক পেমেন্ট');
      }

      const items = sale.sale_items || [];
      if (items.length > 0) {
        for (const it of items) {
          const qty = Number(it.qty || 1);
          const itemSell =
            it.total_price !== undefined && it.total_price !== null
              ? Number(it.total_price)
              : Number(it.unit_price || 0) * qty;
          const unitCost = Number(it.unit_cost ?? it.products?.purchase_price ?? 0);
          const itemCost = unitCost * qty;
          const itemProfit = itemSell - itemCost;
          const supplierName = getSupplierName(it.products);

          totalProfit += itemProfit;
          soldItems.push({
            id: `${sale.id}-${it.id}`,
            saleId: sale.id,
            saleDate: sale.sale_date,
            productName: it.products?.name || 'Unnamed Product',
            supplierName,
            serialNo: it.product_serials?.serial_no || '',
            qty,
            itemSell,
            itemCost,
            itemProfit,
            paymentMethod: sale.payment_method || (due > 0 ? 'বাকি / আংশিক' : 'ক্যাশ'),
            paidAmount: paid,
          });
        }
      } else {
        const fallbackCost = Number(sale.total_cost || 0);
        totalProfit += bill - fallbackCost;
      }
    }

    return {
      totalBill,
      totalPaid,
      totalDue,
      totalProfit,
      soldItems,
      paymentMethodsText: methods.size > 0 ? Array.from(methods).join(', ') : 'N/A',
    };
  }, [customerSales]);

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
            Customer Ledger দেখতে ড্যাশবোর্ড থেকে একবার পাসওয়ার্ড দিয়ে লগইন করুন।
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

      {/* মোবাইল মেনু ড্রয়ার */}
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
                <Link href="/profit" onClick={() => setMobileMenuOpen(false)} className={menuItem}>
                  <span className="text-lg">📊</span> Profit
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
              <Link href="/profit" className={menuItem}>
                <span className="text-lg">📊</span> Profit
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
                <p className="text-xs sm:text-sm text-gray-300">
                  কাস্টমারের নামের ওপর ক্লিক করলে বিস্তারিত ও প্রফিট দেখা যাবে
                </p>
              </div>
            </div>
            <Link
              href="/profit"
              className="bg-blue-600/30 hover:bg-blue-600/50 border border-blue-400/40 text-blue-200 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold"
            >
              📊 Profit
            </Link>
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
                          <td className="p-3 font-semibold">
                            <button
                              type="button"
                              onClick={() => handleOpenCustomerDetails(customer)}
                              className="text-sky-300 hover:text-sky-200 hover:underline font-bold text-left cursor-pointer"
                            >
                              {customer.name}
                            </button>
                          </td>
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

      {/* কাস্টমারের নামের ওপর ক্লিক করলে ডিটেইলস প্যানেল */}
      {selectedCustomer && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="w-full max-w-2xl bg-[#0f172a] border border-white/15 rounded-2xl shadow-2xl p-4 sm:p-6 max-h-[90vh] overflow-y-auto text-white">
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-white/10">
              <div>
                <h3 className="text-lg sm:text-xl font-bold text-sky-300">
                  {selectedCustomer.name}
                </h3>
                <p className="text-xs sm:text-sm text-gray-300">
                  মোবাইল: {selectedCustomer.phone || 'N/A'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCustomerId(null)}
                className="bg-white/10 hover:bg-white/20 text-white px-3 py-1.5 rounded-lg text-xs font-bold"
              >
                ✕ বন্ধ করুন
              </button>
            </div>

            {detailLoading ? (
              <p className="py-8 text-center text-gray-300">কাস্টমারের তথ্য লোড হচ্ছে...</p>
            ) : (
              <div className="space-y-5 mt-4">
                {/* সামারি কার্ড */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-black/35 border border-white/10 rounded-xl p-3">
                    <p className="text-xs text-gray-400">মোট বিল</p>
                    <p className="text-base font-bold text-white mt-0.5">
                      ৳ {summary.totalBill.toLocaleString()}
                    </p>
                  </div>
                  <div className="bg-black/35 border border-white/10 rounded-xl p-3">
                    <p className="text-xs text-gray-400">মোট পে করেছে</p>
                    <p className="text-base font-bold text-blue-300 mt-0.5">
                      ৳ {summary.totalPaid.toLocaleString()}
                    </p>
                  </div>
                  <div className="bg-black/35 border border-white/10 rounded-xl p-3">
                    <p className="text-xs text-gray-400">বাকি আছে</p>
                    <p
                      className={`text-base font-bold mt-0.5 ${
                        summary.totalDue > 0 ? 'text-red-400' : 'text-green-400'
                      }`}
                    >
                      ৳ {summary.totalDue.toLocaleString()}
                    </p>
                  </div>
                  <div className="bg-black/35 border border-white/10 rounded-xl p-3">
                    <p className="text-xs text-gray-400">টোটাল প্রফিট</p>
                    <p
                      className={`text-base font-bold mt-0.5 ${
                        summary.totalProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      ৳ {summary.totalProfit.toLocaleString()}
                    </p>
                  </div>
                </div>

                {/* কিসে পে করেছে */}
                <div className="bg-black/30 border border-white/10 rounded-xl p-3.5 text-xs sm:text-sm">
                  <span className="text-gray-300 font-semibold">পেমেন্ট মাধ্যম: </span>
                  <span className="text-amber-300 font-bold">{summary.paymentMethodsText}</span>
                </div>

                {/* কী কী মাল সেল করা হয়েছে */}
                <div>
                  <h4 className="text-sm sm:text-base font-bold text-white mb-2.5">
                    বিক্রিত পণ্যের তালিকা ({summary.soldItems.length} টি আইটেম)
                  </h4>

                  {summary.soldItems.length === 0 ? (
                    <p className="text-xs sm:text-sm text-gray-400 bg-black/25 p-4 rounded-xl">
                      এই কাস্টমারের কোনো বিক্রিত আইটেমের বিস্তারিত পাওয়া যায়নি।
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {summary.soldItems.map((it) => (
                        <div
                          key={it.id}
                          className="bg-black/30 border border-white/10 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm"
                        >
                          <div className="space-y-1">
                            <p className="font-bold text-white">
                              {it.productName}{' '}
                              <span className="text-gray-400 font-normal">({it.qty} pcs)</span>
                            </p>
                            <p className="text-xs text-cyan-300">
                              সাপ্লায়ার: {it.supplierName}
                            </p>
                            {it.serialNo && (
                              <p className="text-xs text-gray-400">সিরিয়াল: {it.serialNo}</p>
                            )}
                            <p className="text-xs text-amber-300">
                              পেমেন্ট মাধ্যম: {it.paymentMethod} | পেড: ৳{' '}
                              {it.paidAmount.toLocaleString()}
                            </p>
                          </div>

                          <div className="sm:text-right space-y-0.5">
                            <p className="text-blue-300 font-semibold">
                              সেল: ৳ {it.itemSell.toLocaleString()}
                            </p>
                            <p
                              className={`font-bold ${
                                it.itemProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                              }`}
                            >
                              প্রফিট: {it.itemProfit >= 0 ? '+' : ''}৳{' '}
                              {it.itemProfit.toLocaleString()}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}