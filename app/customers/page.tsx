'use client';
import { fetchReturnAdjustmentsBySaleIds } from '../../lib/returnAdjustments';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { supabase } from '../supabase';
import Footer from '../components/Footer';

const glass = 'bg-black/30 backdrop-blur-[3px] border border-white/15';
const menuItem =
  'flex items-center gap-3 px-4 py-3 text-gray-200 hover:bg-white/10 hover:text-white rounded-lg transition-colors';
const noSpinnerClass =
  '[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none';

const getSupplierName = (product: any) => {
  if (!product) return 'N/A';
  if (typeof product.supplier === 'string' && product.supplier.trim()) {
    return product.supplier.trim();
  }
  if (typeof product.supplier_name === 'string' && product.supplier_name.trim()) {
    return product.supplier_name.trim();
  }
  if (product.suppliers?.name) {
    return String(product.suppliers.name).trim();
  }
  return 'N/A';
};

export default function CustomersPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [customers, setCustomers] = useState<any[]>([]);
  const [dueByCustomer, setDueByCustomer] = useState<Record<string, number>>({});
  const [dueFilter, setDueFilter] = useState<'all' | 'due'>('all');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState('');
  const [customerSales, setCustomerSales] = useState<any[]>([]);
  const [custReturnAdjMap, setCustReturnAdjMap] = useState<Record<string, any>>({});
  const [loadingCustomers, setLoadingCustomers] = useState(true);
  const [loadingSales, setLoadingSales] = useState(false);
  const [collectSaleId, setCollectSaleId] = useState<string | null>(null);
  const [collectAmount, setCollectAmount] = useState('');
  const [savingPayment, setSavingPayment] = useState(false);
  const [deletingCustomer, setDeletingCustomer] = useState(false);

  const fetchDueMap = async () => {
    const { data, error } = await supabase
      .from('sales')
      .select('customer_id, due_amount');

    if (!error && data) {
      const map: Record<string, number> = {};
      for (const row of data) {
        const cid = String(row?.customer_id ?? '');
        if (!cid) continue;
        const due = Number(row?.due_amount || 0);
        if (due > 0) {
          map[cid] = (map[cid] || 0) + due;
        }
      }
      setDueByCustomer(map);
    }
  };

  const fetchCustomers = async (preferredId?: string) => {
    setLoadingCustomers(true);
    try {
      const [{ data, error }] = await Promise.all([
        supabase.from('customers').select('*').order('id', { ascending: false }),
        fetchDueMap(),
      ]);

      if (!error && data) {
        setCustomers(data);
        if (preferredId && data.some((c: any) => String(c.id) === String(preferredId))) {
          setSelectedCustomerId(String(preferredId));
        } else if (data.length > 0) {
          setSelectedCustomerId((prev) =>
            prev && data.some((c: any) => String(c.id) === String(prev))
              ? prev
              : String(data[0].id)
          );
        } else {
          setSelectedCustomerId('');
        }
      }
    } finally {
      setLoadingCustomers(false);
    }
  };

  const fetchCustomerSales = async (customerId: string) => {
    if (!customerId) {
      setCustomerSales([]);
      return;
    }

    setLoadingSales(true);
    try {
      const { data, error } = await supabase
        .from('sales')
        .select(
          `
          *,
          sale_items (
            *,
            products ( * ),
            product_serials ( serial_no, status )
          )
        `
        )
        .eq('customer_id', customerId)
        .order('id', { ascending: false });

      if (!error && data) {
        setCustomerSales(data);
        const ids = data.map((s: any) => s.id).filter(Boolean);
        const rm = await fetchReturnAdjustmentsBySaleIds(ids);
        setCustReturnAdjMap(rm);
      } else {
        setCustomerSales([]);
      }
    } finally {
      setLoadingSales(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  useEffect(() => {
    if (selectedCustomerId) {
      fetchCustomerSales(selectedCustomerId);
    } else {
      setCustomerSales([]);
    }
  }, [selectedCustomerId]);

  const dueCustomersCount = useMemo(
    () => customers.filter((c) => (dueByCustomer[String(c.id)] || 0) > 0).length,
    [customers, dueByCustomer]
  );

  const totalAllDue = useMemo(
    () => Object.values(dueByCustomer).reduce((sum, val) => sum + Number(val || 0), 0),
    [dueByCustomer]
  );

  const filteredCustomers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return customers.filter((c) => {
      const dueAmt = dueByCustomer[String(c.id)] || 0;
      if (dueFilter === 'due' && dueAmt <= 0) return false;
      if (!q) return true;
      const name = String(c?.name || '').toLowerCase();
      const phone = String(c?.phone || '').toLowerCase();
      return name.includes(q) || phone.includes(q);
    });
  }, [customers, searchTerm, dueFilter, dueByCustomer]);

  useEffect(() => {
    if (filteredCustomers.length === 0) return;
    const stillVisible = filteredCustomers.some(
      (c) => String(c.id) === String(selectedCustomerId)
    );
    if (!stillVisible) {
      setSelectedCustomerId(String(filteredCustomers[0].id));
    }
  }, [filteredCustomers, selectedCustomerId]);

  const selectedCustomer = useMemo(
    () => customers.find((c) => String(c.id) === String(selectedCustomerId)) || null,
    [customers, selectedCustomerId]
  );

  const summary = useMemo(() => {
    let totalBill = 0;
    let totalPaid = 0;
    let totalDue = 0;
    let totalProfit = 0;
    const soldItems: any[] = [];
    const methods = new Set<string>();

    const list = Array.isArray(customerSales) ? customerSales : [];

    for (const sale of list) {
      const bill = Number(sale?.total_amount || 0);
      const paid = Number(sale?.paid_amount || 0);
      const due = Number(sale?.due_amount || 0);

      totalBill += bill;
      totalPaid += paid;
      totalDue += due;

      const resolvedPaymentMethod =
        sale?.payment_method ||
        (paid > 0 && due === 0
          ? 'ক্যাশ / পরিশোধিত'
          : due > 0
            ? 'বাকি / আংশিক পেমেন্ট'
            : 'ক্যাশ');

      methods.add(String(resolvedPaymentMethod));

      const explicitDiscount = Number(
        sale?.discount ?? sale?.discount_amount ?? sale?.discount_tk ?? sale?.less_amount ?? 0
      );

      const items = Array.isArray(sale?.sale_items) ? sale.sale_items : [];

      if (items.length > 0) {
        const parsedItems = items.map((it: any) => {
          const qty = Number(it?.qty || 1);
          const itemSell =
            it?.total_price !== undefined && it?.total_price !== null
              ? Number(it.total_price)
              : Number(it?.unit_price || 0) * qty;
          const unitCost = Number(it?.unit_cost ?? it?.products?.purchase_price ?? 0);
          const itemCost = unitCost * qty;

          return {
            raw: it,
            qty,
            itemSell,
            itemCost,
          };
        });

        const rawItemsSellSum = parsedItems.reduce(
          (sum: number, item: any) => sum + item.itemSell,
          0
        );
        const rawItemsCostSum = parsedItems.reduce(
          (sum: number, item: any) => sum + item.itemCost,
          0
        );

        const inferredDiscount =
          rawItemsSellSum > bill && bill >= 0 ? rawItemsSellSum - bill : 0;
        const rawDiscount = explicitDiscount > 0 ? explicitDiscount : inferredDiscount;
        const saleDiscount = Math.min(
          Math.max(0, rawDiscount),
          Math.max(0, rawItemsSellSum)
        );

        const effectiveSaleSell = Math.max(0, rawItemsSellSum - saleDiscount);
        const saleProfit = effectiveSaleSell - rawItemsCostSum;
        totalProfit += saleProfit;

        for (const parsed of parsedItems) {
          const it = parsed.raw;
          const shareRatio = rawItemsSellSum > 0 ? parsed.itemSell / rawItemsSellSum : 0;
          const itemDiscount = saleDiscount * shareRatio;
          const netItemSell = Math.max(0, parsed.itemSell - itemDiscount);
          const itemProfit = netItemSell - parsed.itemCost;
          const supplierName = getSupplierName(it?.products);

          soldItems.push({
            id: `${sale?.id ?? 'sale'}-${it?.id ?? Math.random()}`,
            saleId: sale?.id,
            saleDate: sale?.sale_date,
            productName: it?.products?.name || 'Unnamed Product',
            supplierName,
            serialNo: it?.product_serials?.serial_no || '',
            qty: parsed.qty,
            itemSell: netItemSell,
            itemCost: parsed.itemCost,
            itemProfit,
            paymentMethod: resolvedPaymentMethod,
            paidAmount: paid,
          });
        }
      } else {
        const fallbackCost = Number(sale?.total_cost || 0);
        const fallbackDiscount = Math.max(0, explicitDiscount);
        const effectiveBill = Math.max(0, bill - fallbackDiscount);
        totalProfit += effectiveBill - fallbackCost;
      }
    }

    return {
      totalBill,
      totalPaid,
      totalDue,
      totalProfit: totalProfit + Object.keys(custReturnAdjMap).reduce((acc, sid) => { if (!customerSales.some((s: any) => String(s.id) === sid)) return acc; const a = custReturnAdjMap[sid]; return acc - (Number(a?.returnedSellTotal || 0) - Number(a?.returnedCostTotal || 0)) + Number(a?.extraAmountTotal || 0); }, 0),
      soldItems,
      paymentMethodsText: methods.size > 0 ? Array.from(methods).join(', ') : 'N/A',
    };
  }, [customerSales]);

  const handleCollectDue = async (sale: any) => {
    const amount = Number(collectAmount);
    const currentDue = Number(sale?.due_amount || 0);
    if (!amount || amount <= 0) {
      return alert('সঠিক জমার পরিমাণ লিখুন।');
    }
    if (amount > currentDue) {
      return alert('বাকি টাকার চেয়ে বেশি জমা নেওয়া যাবে না।');
    }

    setSavingPayment(true);
    try {
      const nextPaid = Number(sale?.paid_amount || 0) + amount;
      const nextDue = Math.max(0, currentDue - amount);

      const { error } = await supabase
        .from('sales')
        .update({
          paid_amount: nextPaid,
          due_amount: nextDue,
          due_date: nextDue === 0 ? null : sale?.due_date || null,
        })
        .eq('id', sale.id);

      if (error) throw error;

      setCollectSaleId(null);
      setCollectAmount('');
      await Promise.all([fetchCustomerSales(selectedCustomerId), fetchDueMap()]);
      alert('বাকি টাকা সফলভাবে জমা হয়েছে।');
    } catch (err: any) {
      alert(err?.message || 'বাকি আপডেট করা যায়নি।');
    } finally {
      setSavingPayment(false);
    }
  };

  const handleDeleteCustomerEverywhere = async (customer: any) => {
    if (!customer?.id) return;

    const ok = window.confirm(
      `"${customer.name || 'এই কাস্টমার'}"-কে ডিলিট করলে Sales History, ইনভয়েস, বাকি/পেমেন্ট এবং সব ডাটা চিরতরে মুছে যাবে। আপনি কি নিশ্চিত?`
    );
    if (!ok) return;

    setDeletingCustomer(true);
    try {
      const { data: salesRows, error: salesFetchErr } = await supabase
        .from('sales')
        .select('id')
        .eq('customer_id', customer.id);
      if (salesFetchErr) throw salesFetchErr;

      const saleIds = (salesRows || []).map((s: any) => s.id);

      if (saleIds.length > 0) {
        const { data: soldItems, error: soldFetchErr } = await supabase
          .from('sale_items')
          .select('product_id, serial_id, qty')
          .in('sale_id', saleIds);
        if (soldFetchErr) throw soldFetchErr;

        const serialIds = (soldItems || [])
          .map((x: any) => x.serial_id)
          .filter(Boolean);

        if (serialIds.length > 0) {
          const { error: serialRestoreErr } = await supabase
            .from('product_serials')
            .update({ status: 'in_stock', sale_id: null })
            .in('id', serialIds);
          if (serialRestoreErr) throw serialRestoreErr;
        }

        const serialProductIds = new Set<string>();
        const qtyRestoreByProduct = new Map<string, number>();

        (soldItems || []).forEach((it: any) => {
          if (!it.product_id) return;
          const pid = String(it.product_id);
          if (it.serial_id) {
            serialProductIds.add(pid);
          } else {
            qtyRestoreByProduct.set(pid, (qtyRestoreByProduct.get(pid) || 0) + Number(it.qty || 1));
          }
        });

        for (const pid of serialProductIds) {
          const { count, error: countErr } = await supabase
            .from('product_serials')
            .select('id', { count: 'exact', head: true })
            .eq('product_id', pid)
            .eq('status', 'in_stock');
          if (!countErr && count !== null) {
            await supabase
              .from('products')
              .update({ stock_qty: count })
              .eq('id', pid);
          }
        }

        for (const [pid, addQty] of qtyRestoreByProduct.entries()) {
          const { data: prod } = await supabase
            .from('products')
            .select('stock_qty')
            .eq('id', pid)
            .single();
          if (prod) {
            await supabase
              .from('products')
              .update({ stock_qty: Number(prod.stock_qty || 0) + addQty })
              .eq('id', pid);
          }
        }
        const { error: itemsDelErr } = await supabase
          .from('sale_items')
          .delete()
          .in('sale_id', saleIds);
        if (itemsDelErr) throw itemsDelErr;

        const { error: salesDelErr } = await supabase
          .from('sales')
          .delete()
          .in('id', saleIds);
        if (salesDelErr) throw salesDelErr;
      }

      const { error: custDelErr } = await supabase
        .from('customers')
        .delete()
        .eq('id', customer.id);
      if (custDelErr) throw custDelErr;

      const remaining = customers.filter((c) => String(c.id) !== String(customer.id));
      setCustomers(remaining);
      setDueByCustomer((prev) => {
        const copy = { ...prev };
        delete copy[String(customer.id)];
        return copy;
      });
      setCustomerSales([]);
      setCollectSaleId(null);
      setCollectAmount('');
      setSelectedCustomerId(remaining.length > 0 ? String(remaining[0].id) : '');

      alert('কাস্টমার ও তার সব ডাটা মুছে ফেলা হয়েছে।');
    } catch (err: any) {
      alert(err?.message || 'ডিলিট করতে সমস্যা হয়েছে।');
    } finally {
      setDeletingCustomer(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#0f172a] text-white relative font-sans">
      <div
        className="fixed inset-0 z-0"
        style={{
          backgroundImage: "url('/bg-banner.jpg')",
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          opacity: 0.5,
        }}
      ></div>
      <div
        className="fixed inset-0 z-0"
        style={{
          background:
            'linear-gradient(to bottom, rgba(15,23,42,0.45), rgba(15,23,42,0.25) 50%, rgba(15,23,42,0.65))',
        }}
      ></div>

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
                  <p className="text-xs text-gray-300">All Customers</p>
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
                  <span className="text-lg">👥</span> All Customers
                </Link>
                <Link href="/profit" onClick={() => setMobileMenuOpen(false)} className={menuItem}>
                  <span className="text-lg">📊</span> Profit
                </Link>
              </nav>
            </div>
          </aside>
        </div>
      )}

      <div className="relative z-10 flex flex-1">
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
                <span className="text-lg">👥</span> All Customers
              </Link>
              <Link href="/profit" className={menuItem}>
                <span className="text-lg">📊</span> Profit
              </Link>
            </nav>
          </div>
        </aside>

        <div className="flex-1 flex flex-col min-w-0">
          <header className={`${glass} border-x-0 border-t-0 p-3 sm:p-4 flex items-center justify-between gap-3`}>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="md:hidden bg-white/10 hover:bg-white/20 border border-white/15 px-3 py-2 rounded-lg text-sm font-bold"
              >
                ☰
              </button>
              <h2 className="font-bold text-base sm:text-xl text-white">All Customers</h2>
            </div>
            <Link
              href="/dashboard"
              className="px-3 py-1.5 rounded-lg bg-blue-600/30 border border-blue-500/40 text-blue-200 text-xs sm:text-sm font-semibold hover:bg-blue-600/50"
            >
              ← Dashboard
            </Link>
          </header>

          <main className="flex-1 p-3 sm:p-6 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className={`${glass} rounded-xl p-4`}>
                <p className="text-xs text-gray-300">মোট বিল</p>
                <p className="text-xl font-bold text-white mt-1">৳ {summary.totalBill}</p>
              </div>
              <div className={`${glass} rounded-xl p-4`}>
                <p className="text-xs text-gray-300">মোট জমা</p>
                <p className="text-xl font-bold text-green-300 mt-1">৳ {summary.totalPaid}</p>
              </div>
              <div className={`${glass} rounded-xl p-4`}>
                <p className="text-xs text-gray-300">মোট বাকি (এই কাস্টমার / সব)</p>
                <p className="text-xl font-bold text-orange-400 mt-1">
                  ৳ {summary.totalDue}{' '}
                  <span className="text-xs font-normal text-gray-300">(মোট ৳ {totalAllDue})</span>
                </p>
              </div>
              <div className={`${glass} rounded-xl p-4`}>
                <p className="text-xs text-gray-300">মোট প্রফিট (ডিসকাউন্ট বাদে)</p>
                <p className="text-xl font-bold text-blue-300 mt-1">৳ {summary.totalProfit}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-4">
                <div className={`${glass} rounded-xl p-4 space-y-3`}>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-base text-white">কাস্টমার তালিকা</h3>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setDueFilter('all')}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition ${
                          dueFilter === 'all'
                            ? 'bg-blue-600/40 border-blue-400/60 text-white'
                            : 'bg-black/25 border-white/10 text-gray-300 hover:bg-black/40'
                        }`}
                      >
                        সবাই ({customers.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setDueFilter('due')}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition ${
                          dueFilter === 'due'
                            ? 'bg-orange-600/50 border-orange-400/70 text-orange-100'
                            : 'bg-black/25 border-white/10 text-orange-300 hover:bg-orange-600/20'
                        }`}
                      >
                        বাকি ({dueCustomersCount})
                      </button>
                    </div>
                  </div>

                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="নাম বা মোবাইল দিয়ে খুঁজুন..."
                    className="w-full bg-black/30 border border-white/15 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-300 focus:outline-none focus:border-blue-500"
                  />

                  <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                    {loadingCustomers ? (
                      <p className="text-sm text-gray-300 py-4 text-center">লোড হচ্ছে...</p>
                    ) : filteredCustomers.length === 0 ? (
                      <p className="text-sm text-gray-300 py-4 text-center">
                        {dueFilter === 'due'
                          ? 'কারও বাকি টাকা নেই।'
                          : 'কোনো কাস্টমার পাওয়া যায়নি।'}
                      </p>
                    ) : (
                      filteredCustomers.map((customer) => {
                        const active = String(customer.id) === String(selectedCustomerId);
                        const dueAmt = dueByCustomer[String(customer.id)] || 0;
                        return (
                          <button
                            key={customer.id}
                            type="button"
                            onClick={() => setSelectedCustomerId(String(customer.id))}
                            className={`w-full text-left p-3 rounded-lg border transition flex items-center justify-between gap-2 ${
                              active
                                ? 'bg-blue-600/30 border-blue-400/50 text-white'
                                : 'bg-black/25 border-white/10 text-gray-200 hover:bg-black/40'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="font-bold text-sm truncate">
                                {customer.name || 'Unnamed Customer'}
                              </p>
                              <p className="text-xs text-gray-300">{customer.phone || 'N/A'}</p>
                            </div>
                            {dueAmt > 0 && (
                              <span className="shrink-0 px-2 py-0.5 rounded bg-orange-500/25 border border-orange-400/40 text-orange-300 text-xs font-bold">
                                বাকি ৳{dueAmt}
                              </span>
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-8 space-y-6">
                <div className={`${glass} rounded-xl p-4 sm:p-5`}>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <div>
                      <h3 className="font-bold text-base sm:text-lg text-white">
                        {selectedCustomer ? selectedCustomer.name : 'কাস্টমার নির্বাচন করুন'}
                      </h3>
                      <p className="text-xs text-gray-300">
                        মোবাইল: {selectedCustomer?.phone || 'N/A'} | পেমেন্ট মেথড: {summary.paymentMethodsText}
                      </p>
                    </div>

                    {selectedCustomer && (
                      <button
                        type="button"
                        disabled={deletingCustomer}
                        onClick={() => handleDeleteCustomerEverywhere(selectedCustomer)}
                        className="px-3 py-1.5 rounded-lg bg-red-600/80 hover:bg-red-600 disabled:opacity-50 border border-red-400/40 text-white text-xs font-semibold transition"
                      >
                        {deletingCustomer ? 'মুছছে...' : '🗑️ ডিলিট (সব ডাটা)'}
                      </button>
                    )}
                  </div>

                  {loadingSales ? (
                    <p className="text-sm text-gray-300 py-6 text-center">বিক্রয়ের তথ্য লোড হচ্ছে...</p>
                  ) : customerSales.length === 0 ? (
                    <p className="text-sm text-gray-300 py-6 text-center">এই কাস্টমারের কোনো সেলস রেকর্ড নেই।</p>
                  ) : (
                    <div className="space-y-3">
                      {customerSales.map((sale) => {
                        const dueVal = Number(sale?.due_amount || 0);
                        return (
                          <div
                            key={sale.id}
                            className="p-3.5 rounded-lg bg-black/30 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div>
                              <p className="font-bold text-sm text-white">
                                ইনভয়েস #{sale.id} — {sale.sale_date || 'N/A'}
                              </p>
                              <p className="text-xs text-gray-300">
                                মোট: ৳ {Number(sale.total_amount || 0)} | জমা: ৳ {Number(sale.paid_amount || 0)} | বাকি: ৳ {dueVal}
                              </p>
                              {sale.payment_method && (
                                <p className="text-xs text-blue-200">মেথড: {sale.payment_method}</p>
                              )}
                            </div>

                            {dueVal > 0 && (
                              <div className="flex flex-wrap items-center gap-2">
                                {collectSaleId === String(sale.id) ? (
                                  <>
                                    <input
                                      type="number"
                                      value={collectAmount}
                                      onChange={(e) => setCollectAmount(e.target.value)}
                                      placeholder="জমা টাকা"
                                      className={`w-28 bg-black/40 border border-white/20 rounded-lg px-2.5 py-1.5 text-xs text-white ${noSpinnerClass}`}
                                    />
                                    <button
                                      type="button"
                                      disabled={savingPayment}
                                      onClick={() => handleCollectDue(sale)}
                                      className="px-3 py-1.5 rounded-lg bg-green-600 hover:bg-green-700 text-xs font-semibold text-white"
                                    >
                                      {savingPayment ? '...' : 'সেভ'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setCollectSaleId(null);
                                        setCollectAmount('');
                                      }}
                                      className="px-2.5 py-1.5 rounded-lg bg-white/10 text-xs text-gray-200"
                                    >
                                      বাতিল
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setCollectSaleId(String(sale.id));
                                      setCollectAmount(String(dueVal));
                                    }}
                                    className="px-3 py-1.5 rounded-lg bg-orange-600/30 border border-orange-400/40 text-orange-200 text-xs font-semibold hover:bg-orange-600/50"
                                  >
                                    বাকি জমা নিন
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className={`${glass} rounded-xl p-4 sm:p-5`}>
                  <h3 className="font-bold text-base text-white mb-3">বিক্রিত আইটেমসমূহ</h3>
                  {summary.soldItems.length === 0 ? (
                    <p className="text-sm text-gray-300 py-4 text-center">কোনো বিক্রিত আইটেম নেই।</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs sm:text-sm">
                        <thead>
                          <tr className="border-b border-white/15 text-gray-300">
                            <th className="py-2 pr-3">পণ্য</th>
                            <th className="py-2 px-3">সাপ্লায়ার</th>
                            <th className="py-2 px-3">পরিমাণ</th>
                            <th className="py-2 px-3">নেট বিক্রয়</th>
                            <th className="py-2 pl-3 text-right">প্রফিট</th>
                          </tr>
                        </thead>
                        <tbody>
                          {summary.soldItems.map((item) => (
                            <tr key={item.id} className="border-b border-white/10">
                              <td className="py-2.5 pr-3 font-medium text-white">
                                {item.productName}
                                {item.serialNo ? ` (${item.serialNo})` : ''}
                              </td>
                              <td className="py-2.5 px-3 text-gray-300">{item.supplierName}</td>
                              <td className="py-2.5 px-3 text-gray-200">{item.qty}</td>
                              <td className="py-2.5 px-3 text-blue-200">৳ {Math.round(item.itemSell)}</td>
                              <td className="py-2.5 pl-3 text-right font-semibold text-green-300">
                                ৳ {Math.round(item.itemProfit)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </main>
        </div>
      </div>

      <Footer />
    </div>
  );
}



