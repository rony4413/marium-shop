'use client';
import { fetchReturnAdjustmentsBySaleIds } from '../../lib/returnAdjustments';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { supabase } from '../supabase';
import Footer from '../components/Footer';

const glass = 'bg-black/30 backdrop-blur-[3px] border border-white/15';
const menuItem =
  'flex items-center gap-3 px-4 py-3 text-gray-200 hover:bg-white/10 hover:text-white rounded-lg transition-colors';

const PASS_KEY = 'marium_pos_pass';
const AUTH_KEY = 'marium_pos_auth';

export default function ProfitPage() {
  const [authChecked, setAuthChecked] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [rows, setRows] = useState<any[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<string>('ALL');
  const [searchCustomer, setSearchCustomer] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [returnAdjMap, setReturnAdjMap] = useState<Record<string, any>>({});

  useEffect(() => {
    const savedPass = localStorage.getItem(PASS_KEY);
    const isLoggedIn = localStorage.getItem(AUTH_KEY) === 'yes';
    setUnlocked(Boolean(savedPass && isLoggedIn));
    setAuthChecked(true);
  }, []);

  useEffect(() => {
    if (unlocked) {
      fetchProfitData();
    }
  }, [unlocked]);

  const fetchProfitData = async () => {
    setLoading(true);
    setErrorMsg('');

    const { data, error } = await supabase
      .from('sale_items')
      .select(`
        id,
        qty,
        unit_price,
        total_price,
        unit_cost,
        products ( name, purchase_price, supplier_name ),
        product_serials ( serial_no ),
        sales (
          id,
          sale_date,
          discount_amount,
          extra_charge_amount,
          customers ( name, phone )
        )
      `)
      .order('id', { ascending: false });

    if (error) {
      setErrorMsg(`à¦ªà§à¦°à¦«à¦¿à¦Ÿ à¦¡à§‡à¦Ÿà¦¾ à¦²à§‹à¦¡ à¦•à¦°à¦¤à§‡ à¦¸à¦®à¦¸à§à¦¯à¦¾ à¦¹à§Ÿà§‡à¦›à§‡: ${error.message}`);
      setLoading(false);
      return;
    }

    // service-only sales (extra charge, no sale_items)
    const { data: serviceSales, error: serviceErr } = await supabase
      .from('sales')
      .select('id, sale_date, discount_amount, extra_charge_amount, extra_charge_label, customers ( name, phone ), sale_items ( id )')
      .gt('extra_charge_amount', 0);

    if (serviceErr) console.warn('service sales fetch failed:', serviceErr);

    const serviceOnly = (serviceSales || []).filter(
      (s: any) => !s.sale_items || s.sale_items.length === 0
    );

    const extraChargesMap: Record<string, any[]> = {};
    if (serviceOnly.length > 0) {
      try {
        const { data: ecRows, error: ecErr } = await supabase
          .from('sales')
          .select('id, extra_charges')
          .in('id', serviceOnly.map((s: any) => s.id));
        if (!ecErr && ecRows) {
          ecRows.forEach((r: any) => {
            if (Array.isArray(r.extra_charges) && r.extra_charges.length > 0) {
              extraChargesMap[String(r.id)] = r.extra_charges;
            }
          });
        }
      } catch {}
    }

    const serviceRows: any[] = [];
    serviceOnly.forEach((s: any) => {
      const rawLines = extraChargesMap[String(s.id)] || [];
      const parsed = rawLines
        .map((l: any) => ({
          label: String(l?.label ?? '').trim() || s.extra_charge_label || 'Service Charge',
          amount: Number(l?.amount ?? 0) || 0,
        }))
        .filter((l: any) => l.amount > 0);

      const lines = parsed.length > 0
        ? parsed
        : [{ label: s.extra_charge_label || 'Service Charge', amount: Number(s.extra_charge_amount) || 0 }];

      lines.forEach((ln: any, i: number) => {
        serviceRows.push({
          id: 'service-' + s.id + '-' + i,
          qty: 1,
          unit_price: ln.amount,
          total_price: ln.amount,
          unit_cost: 0,
          products: { name: ln.label, purchase_price: 0, supplier_name: '-' },
          product_serials: null,
          sales: {
            id: s.id,
            sale_date: s.sale_date,
            discount_amount: s.discount_amount,
            extra_charge_amount: 0,
            customers: s.customers,
          },
          __isServiceOnly: true,
        });
      });
    });

    setRows([...(data || []), ...serviceRows]);
    const saleIds = Array.from(new Set((typeof rows !== "undefined" ? rows : []).map((x: any) => String(x?.sale_id ?? x?.id ?? "")).filter(Boolean)));
    if (saleIds.length) { const m = await fetchReturnAdjustmentsBySaleIds(saleIds as Array<string | number>); setReturnAdjMap(m); }
    setLoading(false);
  };

  const itemsList = useMemo(() => {
    // à¦ªà§à¦°à¦¤à¦¿à¦Ÿà¦¾ à¦¬à¦¿à¦•à§à¦°à¦¿à¦° à¦†à¦‡à¦Ÿà§‡à¦®à¦—à§à¦²à§‹à¦° à¦®à§‹à¦Ÿ à¦¬à¦¿à¦•à§à¦°à¦¯à¦¼ à¦®à§‚à¦²à§à¦¯ (à¦¡à¦¿à¦¸à¦•à¦¾à¦‰à¦¨à§à¦Ÿ à¦­à¦¾à¦— à¦•à¦°à¦¾à¦° à¦œà¦¨à§à¦¯)
    const saleSubtotals = new Map<string, number>();
    for (const item of rows) {
      const key = String(item.sales?.id ?? `item-${item.id}`);
      const sell =
        item.total_price !== undefined && item.total_price !== null
          ? Number(item.total_price)
          : Number(item.unit_price ?? 0) * Number(item.qty || 1);
      saleSubtotals.set(key, (saleSubtotals.get(key) || 0) + sell);
    }

    return rows.map((item) => {
      const customerName = item.sales?.customers?.name || 'à¦¸à¦¾à¦§à¦¾à¦°à¦£ à¦•à¦¾à¦¸à§à¦Ÿà¦®à¦¾à¦°';
      const productName = item.products?.name || 'Unnamed Product';
      const supplierName = item.products?.supplier_name || 'à¦‰à¦²à§à¦²à§‡à¦– à¦¨à§‡à¦‡';
      const qty = Number(item.qty || 1);
      const unitCost = Number(item.unit_cost ?? item.products?.purchase_price ?? 0);
      const unitSell = Number(item.unit_price ?? 0);
      const productCost = unitCost * qty;
      const productSell =
        item.total_price !== undefined && item.total_price !== null
          ? Number(item.total_price)
          : unitSell * qty;

      // à¦¬à¦¿à¦•à§à¦°à¦¿à¦° à¦®à§‹à¦Ÿ à¦¡à¦¿à¦¸à¦•à¦¾à¦‰à¦¨à§à¦Ÿ à¦à¦‡ à¦†à¦‡à¦Ÿà§‡à¦®à§‡à¦° à¦¦à¦¾à¦®à§‡à¦° à¦…à¦¨à§à¦ªà¦¾à¦¤à§‡ à¦­à¦¾à¦— à¦•à¦°à§‡ à¦²à¦¾à¦­ à¦¥à§‡à¦•à§‡ à¦¬à¦¾à¦¦ à¦¦à§‡à¦“à¦¯à¦¼à¦¾ à¦¹à¦šà§à¦›à§‡
      const saleKey = String(item.sales?.id ?? `item-${item.id}`);
      const saleSubtotal = saleSubtotals.get(saleKey) || 0;
      const saleDiscount = Number(item.sales?.discount_amount) || 0;
      const discountShare =
        saleSubtotal > 0 ? Math.round(((saleDiscount * productSell) / saleSubtotal) * 100) / 100 : 0;

      const itemProfit = productSell - discountShare - productCost;

      return {
        id: item.id,
        customerName,
        productName,
        supplierName,
        qty,
        productCost,
        productSell,
        discountShare,
        saleId: item.sales?.id ?? item.sale_id ?? null,
        extraCharge: Number(item.sales?.extra_charge_amount) || 0,
        itemProfit,
      };
    });
  }, [rows]);

  const customerNames = useMemo(() => {
    const set = new Set<string>();
    for (const r of itemsList) {
      set.add(r.customerName);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [itemsList]);

  const filteredCustomers = useMemo(() => {
    const q = searchCustomer.trim().toLowerCase();
    if (!q) return customerNames;
    return customerNames.filter((n) => n.toLowerCase().includes(q));
  }, [customerNames, searchCustomer]);

  const visibleItems = useMemo(() => {
    if (selectedCustomer === 'ALL') return itemsList;
    return itemsList.filter((r) => r.customerName === selectedCustomer);
  }, [itemsList, selectedCustomer]);

  const totals = useMemo(() => {
    const totalCost = visibleItems.reduce((sum, r) => sum + r.productCost, 0);
    const totalSell = visibleItems.reduce((sum, r) => sum + r.productSell, 0);
    const totalDiscount = visibleItems.reduce((sum, r) => sum + r.discountShare, 0);
    const extraMap = new Map<string, number>();
    visibleItems.forEach((r: any) => { const k = String(r.saleId ?? ''); if (k) extraMap.set(k, Number(r.extraCharge) || 0); });
    const totalExtraCharge = Array.from(extraMap.values()).reduce((s, v) => s + v, 0);
    let retProfitDelta = 0; const seenIds = new Set<string>(); for (const it of visibleItems) { const sid = String((it as any).sale_id ?? ''); if (!sid || seenIds.has(sid)) continue; seenIds.add(sid); const adj = returnAdjMap[sid]; if (!adj) continue; retProfitDelta += -(adj.returnedSellTotal - adj.returnedCostTotal) + adj.extraAmountTotal; } const totalProfit = totalSell - totalDiscount + totalExtraCharge - totalCost + retProfitDelta;
    return { totalCost, totalSell, totalDiscount, totalExtraCharge, totalProfit };
  }, [visibleItems, returnAdjMap]);

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#0f172a] text-white flex items-center justify-center">
        à¦²à§‹à¦¡ à¦¹à¦šà§à¦›à§‡...
      </div>
    );
  }

  if (!unlocked) {
    return (
      <div className="min-h-screen bg-[#0f172a] text-white flex items-center justify-center p-4">
        <div className="max-w-sm w-full bg-black/50 border border-white/15 rounded-2xl p-6 text-center space-y-4">
          <h2 className="text-lg font-bold text-white">à¦†à¦—à§‡ à¦²à¦—à¦‡à¦¨ à¦•à¦°à§à¦¨</h2>
          <p className="text-xs text-gray-300">
            Profit à¦¦à§‡à¦–à¦¤à§‡ à¦¡à§à¦¯à¦¾à¦¶à¦¬à§‹à¦°à§à¦¡ à¦¥à§‡à¦•à§‡ à¦à¦•à¦¬à¦¾à¦° à¦ªà¦¾à¦¸à¦“à§Ÿà¦¾à¦°à§à¦¡ à¦¦à¦¿à§Ÿà§‡ à¦²à¦—à¦‡à¦¨ à¦•à¦°à§à¦¨à¥¤
          </p>
          <Link
            href="/dashboard"
            className="inline-block w-full bg-blue-600 hover:bg-blue-700 py-2.5 rounded-lg font-bold text-sm"
          >
            Login à¦ªà§‡à¦œà§‡ à¦¯à¦¾à¦¨
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#0f172a] text-white relative font-sans">
      <div
        className="fixed inset-0 z-0"
        style={{
          backgroundImage: "url('/bg-banner.jpg')",
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          opacity: 0.25,
        }}
      ></div>
      <div
        className="fixed inset-0 z-0"
        style={{
          background:
            'linear-gradient(to bottom, rgba(15,23,42,0.55), rgba(15,23,42,0.35) 50%, rgba(15,23,42,0.75))',
        }}
      ></div>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 md:hidden flex">
          <div className="fixed inset-0 bg-black/60" onClick={() => setMobileMenuOpen(false)}></div>
          <aside className={`relative z-50 w-64 ${glass} h-full flex flex-col p-3`}>
            <div className="p-3 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 bg-blue-600 rounded-lg flex items-center justify-center font-bold text-lg">
                  M
                </div>
                <div>
                  <h1 className="font-bold text-sm">Marium Computer</h1>
                  <p className="text-[11px] text-gray-300">POS & Inventory</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="text-gray-300 hover:text-white px-2 py-1 rounded bg-white/10 text-xs"
              >
                âœ•
              </button>
            </div>
            <nav className="mt-4 space-y-1">
              <Link href="/dashboard" className={menuItem} onClick={() => setMobileMenuOpen(false)}>
                <span>ðŸ </span> Dashboard
              </Link>
              <Link href="/sales" className={menuItem} onClick={() => setMobileMenuOpen(false)}>
                <span>ðŸ§¾</span> Sales History
              </Link>
              <Link href="/items" className={menuItem} onClick={() => setMobileMenuOpen(false)}>
                <span>ðŸ“‹</span> Total Items
              </Link>
              <Link href="/stock" className={menuItem} onClick={() => setMobileMenuOpen(false)}>
                <span>ðŸ“¦</span> Stock & Inventory
              </Link>
              <Link href="/customers" className={menuItem} onClick={() => setMobileMenuOpen(false)}>
                <span>ðŸ‘¥</span> All Customers
              </Link>
              <Link
                href="/profit"
                className="flex items-center gap-3 px-4 py-3 bg-blue-600/30 text-blue-300 font-medium rounded-lg border border-blue-500/40"
                onClick={() => setMobileMenuOpen(false)}
              >
                <span>ðŸ“Š</span> Profit
              </Link>
            </nav>
          </aside>
        </div>
      )}

      <div className="relative z-10 flex flex-1 min-h-0">
        <aside className={`hidden md:flex w-64 ${glass} border-y-0 border-l-0 flex-col shrink-0`}>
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
                <span className="text-lg">ðŸ </span> Dashboard
              </Link>
              <Link href="/sales" className={menuItem}>
                <span className="text-lg">ðŸ§¾</span> Sales History
              </Link>
              <Link href="/items" className={menuItem}>
                <span className="text-lg">ðŸ“‹</span> Total Items
              </Link>
              <Link href="/stock" className={menuItem}>
                <span className="text-lg">ðŸ“¦</span> Stock & Inventory
              </Link>
              <Link href="/customers" className={menuItem}>
                <span className="text-lg">ðŸ‘¥</span> All Customers
              </Link>
              <Link
                href="/profit"
                className="flex items-center gap-3 px-4 py-3 bg-blue-600/30 text-blue-300 font-medium rounded-lg border border-blue-500/40"
              >
                <span className="text-lg">ðŸ“Š</span> Profit
              </Link>
            </nav>
          </div>
        </aside>

        <div className="flex-1 flex flex-col min-w-0">
          <header className={`${glass} border-x-0 border-t-0 p-4 flex flex-wrap justify-between items-center gap-3`}>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="md:hidden bg-white/10 hover:bg-white/20 border border-white/15 px-3 py-2 rounded-lg text-sm font-bold"
              >
                â˜°
              </button>
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-white">Profit</h2>
                <p className="text-xs sm:text-sm text-gray-300">
                  à¦•à¦¾à¦¸à§à¦Ÿà¦®à¦¾à¦°à¦­à¦¿à¦¤à§à¦¤à¦¿à¦• à¦¬à¦¿à¦•à§à¦°à§Ÿ, à¦•à§à¦°à§Ÿ à¦®à§‚à¦²à§à¦¯ à¦“ à¦²à¦¾à¦­à§‡à¦° à¦¹à¦¿à¦¸à¦¾à¦¬
                </p>
              </div>
            </div>

            <Link
              href="/dashboard"
              className="bg-gray-700/80 hover:bg-gray-600 text-white px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition"
            >
              à¦¡à§à¦¯à¦¾à¦¶à¦¬à§‹à¦°à§à¦¡à§‡ à¦«à¦¿à¦°à§à¦¨
            </Link>
          </header>

          <main className="flex-1 p-4 sm:p-6">
            <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className={`lg:col-span-4 ${glass} rounded-xl p-4 flex flex-col max-h-[68vh]`}>
                <h3 className="text-base font-bold text-white mb-3">
                  à¦•à¦¾à¦¸à§à¦Ÿà¦®à¦¾à¦° à¦¤à¦¾à¦²à¦¿à¦•à¦¾ ({customerNames.length})
                </h3>

                <input
                  type="text"
                  value={searchCustomer}
                  onChange={(e) => setSearchCustomer(e.target.value)}
                  placeholder="à¦•à¦¾à¦¸à§à¦Ÿà¦®à¦¾à¦°à§‡à¦° à¦¨à¦¾à¦® à¦–à§à¦à¦œà§à¦¨..."
                  className="w-full bg-black/35 border border-white/15 rounded-lg py-2 px-3 text-sm text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 mb-3"
                />

                <div className="overflow-y-auto space-y-1.5 pr-1">
                  <button
                    type="button"
                    onClick={() => setSelectedCustomer('ALL')}
                    className={`w-full text-left px-3.5 py-2.5 rounded-lg text-sm font-semibold transition ${
                      selectedCustomer === 'ALL'
                        ? 'bg-blue-600/40 text-blue-200 border border-blue-400/50'
                        : 'bg-black/20 text-gray-200 hover:bg-white/10'
                    }`}
                  >
                    à¦¸à¦¬ à¦•à¦¾à¦¸à§à¦Ÿà¦®à¦¾à¦° (All Customers)
                  </button>

                  {filteredCustomers.map((name) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => setSelectedCustomer(name)}
                      className={`w-full text-left px-3.5 py-2.5 rounded-lg text-sm font-medium transition ${
                        selectedCustomer === name
                          ? 'bg-blue-600/40 text-blue-200 border border-blue-400/50'
                          : 'bg-black/20 text-gray-200 hover:bg-white/10'
                      }`}
                    >
                      {name}
                    </button>
                  ))}
                </div>
              </div>

              <div className={`lg:col-span-8 ${glass} rounded-xl p-4 sm:p-5 flex flex-col justify-between`}>
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-white/10">
                    <div>
                      <h3 className="text-base sm:text-lg font-bold text-white">
                        {selectedCustomer === 'ALL'
                          ? 'à¦¸à¦¬ à¦•à¦¾à¦¸à§à¦Ÿà¦®à¦¾à¦°à§‡à¦° à¦¬à¦¿à¦•à§à¦°à§Ÿ à¦“ à¦²à¦¾à¦­à§‡à¦° à¦¬à¦¿à¦¬à¦°à¦£'
                          : `${selectedCustomer}-à¦à¦° à¦¬à¦¿à¦•à§à¦°à§Ÿ à¦“ à¦²à¦¾à¦­à§‡à¦° à¦¬à¦¿à¦¬à¦°à¦£`}
                      </h3>
                      <p className="text-xs text-gray-300">
                        à¦®à§‹à¦Ÿ à¦¬à¦¿à¦•à§à¦°à¦¿à¦¤ à¦†à¦‡à¦Ÿà§‡à¦®: {visibleItems.length} à¦Ÿà¦¿
                      </p>
                    </div>
                  </div>

                  {errorMsg && (
                    <div className="mb-4 px-4 py-2.5 rounded-lg bg-red-500/20 border border-red-400/30 text-red-200 text-sm">
                      {errorMsg}
                    </div>
                  )}

                  {loading ? (
                    <p className="text-gray-200 py-8 text-center">à¦²à§‹à¦¡ à¦¹à¦šà§à¦›à§‡...</p>
                  ) : visibleItems.length === 0 ? (
                    <p className="text-gray-300 py-8 text-center">
                      à¦à¦‡ à¦•à¦¾à¦¸à§à¦Ÿà¦®à¦¾à¦°à§‡à¦° à¦•à§‹à¦¨à§‹ à¦¬à¦¿à¦•à§à¦°à§Ÿ à¦¤à¦¥à§à¦¯ à¦ªà¦¾à¦“à§Ÿà¦¾ à¦¯à¦¾à§Ÿà¦¨à¦¿à¥¤
                    </p>
                  ) : (
                    <div className="space-y-3 max-h-[52vh] overflow-y-auto pr-1">
                      {visibleItems.map((item) => (
                        <div
                          key={item.id}
                          className="bg-black/25 border border-white/10 rounded-lg p-3.5 sm:p-4"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                            <div className="space-y-1 text-sm">
                              <p className="font-bold text-sky-300">
                                Product Name :{' '}
                                <span className="text-white">{item.productName}</span>{' '}
                                <span className="text-xs text-gray-300">({item.qty} pcs)</span>
                              </p>
                              <p className="text-violet-300">
                                Supplier :{' '}
                                <strong className="text-white">{item.supplierName}</strong>
                              </p>
                              <p className="text-amber-300">
                                Product Cost :{' '}
                                <strong className="text-white">
                                  à§³ {item.productCost.toLocaleString()}
                                </strong>
                              </p>
                              <p className="text-blue-300">
                                Product Sell :{' '}
                                <strong className="text-white">
                                  à§³ {item.productSell.toLocaleString()}
                                </strong>
                              </p>
                              {item.discountShare > 0 && (
                                <p className="text-yellow-300">
                                  Discount :{' '}
                                  <strong className="text-white">
                                    - à§³ {item.discountShare.toLocaleString()}
                                  </strong>
                                </p>
                              )}
                            </div>

                            <div className="sm:text-right pt-2 sm:pt-0 border-t sm:border-t-0 border-white/10">
                              <span className="text-xs text-gray-300 block">à¦à¦‡ à¦†à¦‡à¦Ÿà§‡à¦®à§‡ à¦²à¦¾à¦­</span>
                              <span
                                className={`text-base font-bold ${
                                  item.itemProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                                }`}
                              >
                                {item.itemProfit >= 0 ? '+' : ''}à§³ {item.itemProfit.toLocaleString()}
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-5 pt-4 border-t border-white/20 bg-black/40 rounded-xl p-4 space-y-2">
                  <div className="flex justify-between items-center text-sm sm:text-base">
                    <span className="text-amber-300 font-semibold">Total Cost</span>
                    <span className="font-bold text-white">
                      à§³ {totals.totalCost.toLocaleString()}
                    </span>
                  </div>

                  <div className="flex justify-between items-center text-sm sm:text-base">
                    <span className="text-blue-300 font-semibold">Total Sell</span>
                    <span className="font-bold text-white">
                      à§³ {totals.totalSell.toLocaleString()}
                    </span>
                  </div>

                  <div className="flex justify-between items-center text-sm sm:text-base">
                    <span className="text-yellow-300 font-semibold">Total Discount</span>
                    <span className="font-bold text-white">
                      - à§³ {totals.totalDiscount.toLocaleString()}
                    </span>
                  </div>

                  <div className="flex justify-between items-center text-base sm:text-lg pt-2 border-t border-white/15">
                    <span className="text-emerald-300 font-bold">Total Profit</span>
                    <span
                      className={`font-extrabold ${
                        totals.totalProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      à§³ {totals.totalProfit.toLocaleString()}
                    </span>
                  </div>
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











