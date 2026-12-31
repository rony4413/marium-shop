'use client';

import { Suspense, useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '../../supabase';
import Footer from '../../components/Footer';
import SaleReturnButton from '../../../components/SaleReturnButton';

const glass = 'bg-black/30 backdrop-blur-[3px] border border-white/15';

const PASS_KEY = 'marium_pos_pass';
const AUTH_KEY = 'marium_pos_auth';

const getSupplierName = (product: any) => {
  if (!product) return 'N/A';
  return (
    product.supplier ||
    product.supplier_name ||
    product.vendor ||
    product.vendor_name ||
    product.source ||
    product.suppliers?.name ||
    'N/A'
  );
};

function getSaleDiscount(sale: any, rawItemsSellSum: number, bill: number): number {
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

function SaleDetailsContent() {
  const params = useParams();
  const saleId = params?.id as string;

  const [authChecked, setAuthChecked] = useState(false);
  const [unlocked, setUnlocked] = useState(false);

  const [sale, setSale] = useState<any>(null);
  const [customer, setCustomer] = useState<any>(null);
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const savedPass = localStorage.getItem(PASS_KEY);
    const isLoggedIn = localStorage.getItem(AUTH_KEY) === 'yes';
    setUnlocked(Boolean(savedPass && isLoggedIn));
    setAuthChecked(true);
  }, []);

  useEffect(() => {
    if (!unlocked || !saleId) return;

    const loadSaleDetails = async () => {
      setLoading(true);
      setSale(null);
      setCustomer(null);
      setItems([]);

      const { data: saleRow } = await supabase
        .from('sales')
        .select('*')
        .eq('id', saleId)
        .single();

      if (!saleRow) {
        setLoading(false);
        return;
      }

      setSale(saleRow);

      if (saleRow.customer_id) {
        const { data: custRow } = await supabase
          .from('customers')
          .select('id, name, phone')
          .eq('id', saleRow.customer_id)
          .single();
        if (custRow) setCustomer(custRow);
      }

      const { data: itemRows } = await supabase
        .from('sale_items')
        .select('*')
        .eq('sale_id', saleId)
        .order('id', { ascending: true });

      const productIds = Array.from(
        new Set((itemRows || []).map((it: any) => it.product_id).filter(Boolean))
      );
      const serialIds = Array.from(
        new Set((itemRows || []).map((it: any) => it.serial_id).filter(Boolean))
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

      const rawParsed = (itemRows || []).map((it: any) => {
        const prod = productsMap[it.product_id] || null;
        const ser = serialsMap[it.serial_id] || null;
        const qty = Number(it.qty || 1);
        const unitSell = Number(it.unit_price || 0);
        const rawTotalSell =
          it.total_price !== undefined && it.total_price !== null
            ? Number(it.total_price)
            : unitSell * qty;
        const unitCost = Number(it.unit_cost ?? prod?.purchase_price ?? 0);
        const totalCost = unitCost * qty;

        return {
          raw: it,
          prod,
          ser,
          qty,
          unitSell,
          rawTotalSell,
          unitCost,
          totalCost,
        };
      });

      const bill = Number(saleRow?.total_amount || 0);
      const rawItemsSellSum = rawParsed.reduce((sum, x) => sum + x.rawTotalSell, 0);
      const saleDiscount = getSaleDiscount(saleRow, rawItemsSellSum, bill);

      const enrichedItems = rawParsed.map((p) => {
        const shareRatio =
          rawItemsSellSum > 0
            ? p.rawTotalSell / rawItemsSellSum
            : rawParsed.length > 0
              ? 1 / rawParsed.length
              : 0;
        const itemDiscount = saleDiscount * shareRatio;
        const netTotalSell = Math.max(0, p.rawTotalSell - itemDiscount);
        const profit = netTotalSell - p.totalCost;

        return {
          ...p.raw,
          productName: p.prod?.name || 'Unnamed Product',
          supplierName: getSupplierName(p.prod),
          serialNo: p.ser?.serial_no || '',
          qty: p.qty,
          unitSell: p.unitSell,
          totalSell: netTotalSell,
          rawTotalSell: p.rawTotalSell,
          unitCost: p.unitCost,
          profit,
        };
      });

      setItems(enrichedItems);
      setLoading(false);
    };

    loadSaleDetails();
  }, [unlocked, saleId]);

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

  const totalBill = Number(sale?.total_amount || 0);
  const paidAmount = Number(sale?.paid_amount || 0);
  const dueAmount = Number(sale?.due_amount || 0);
  const rawItemsSellSum = items.reduce((sum, it) => sum + Number(it.rawTotalSell ?? it.totalSell ?? 0), 0);
  const appliedDiscount = getSaleDiscount(sale, rawItemsSellSum, totalBill);
  const totalProfit =
    items.length > 0
      ? items.reduce((sum, it) => sum + it.profit, 0)
      : Math.max(0, totalBill - appliedDiscount) - Number(sale?.total_cost || 0);

  return (
    <div className="min-h-screen bg-[#0f172a] p-3 sm:p-6 relative text-white flex flex-col font-sans">
      <div
        className="fixed inset-0 z-[-1]"
        style={{
          backgroundImage: "url('/bg-banner.jpg')",
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          opacity: 0.25,
        }}
      ></div>

      <div className="max-w-5xl mx-auto w-full flex-grow space-y-5">
        <div className={`${glass} rounded-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3`}>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white">
              à¦¬à¦¿à¦•à§à¦°à¦¯à¦¼à§‡à¦° à¦¬à¦¿à¦¸à§à¦¤à¦¾à¦°à¦¿à¦¤ <span className="text-blue-300 font-mono">#INV-{saleId}</span>
            </h1>
            {sale && (
              <p className="text-xs sm:text-sm text-gray-300 mt-1">
                à¦¤à¦¾à¦°à¦¿à¦–: {new Date(sale.sale_date).toLocaleDateString('bn-BD')} | à¦ªà§‡à¦®à§‡à¦¨à§à¦Ÿ à¦®à¦¾à¦§à§à¦¯à¦®:{' '}
                <span className="text-amber-300 font-semibold">
                  {sale.payment_method || (dueAmount > 0 ? 'à¦¬à¦¾à¦•à¦¿ / à¦†à¦‚à¦¶à¦¿à¦•' : 'à¦•à§à¦¯à¦¾à¦¶')}
                </span>
                {appliedDiscount > 0 && (
                  <>
                    {' '}
                    | à¦¡à¦¿à¦¸à¦•à¦¾à¦‰à¦¨à§à¦Ÿ:{' '}
                    <span className="text-rose-300 font-semibold">
                      à§³ {appliedDiscount.toLocaleString()}
                    </span>
                  </>
                )}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            {sale && (
              <Link
                href={`/receipt?id=${sale.id}`}
                className="bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition"
              >
                ðŸ–¨ï¸ à¦°à¦¿à¦¸à¦¿à¦Ÿ à¦¦à§‡à¦–à§à¦¨
              </Link>
            )}
            <Link
              href="/sales"
              className="bg-white/10 hover:bg-white/20 border border-white/15 text-white px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition"
            >
              â† Sales History-à¦¤à§‡ à¦«à¦¿à¦°à§à¦¨
            </Link>
          </div>
        </div>

        {loading ? (
          <div className={`${glass} rounded-xl p-8 text-center text-gray-300`}>
            à¦¬à¦¿à¦¸à§à¦¤à¦¾à¦°à¦¿à¦¤ à¦²à§‹à¦¡ à¦¹à¦šà§à¦›à§‡...
          </div>
        ) : !sale ? (
          <div className={`${glass} rounded-xl p-8 text-center text-red-300`}>
            à¦à¦‡ à¦‡à¦¨à¦­à¦¯à¦¼à§‡à¦¸à§‡à¦° à¦¤à¦¥à§à¦¯ à¦ªà¦¾à¦“à¦¯à¦¼à¦¾ à¦¯à¦¾à¦¯à¦¼à¦¨à¦¿à¥¤
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
              <div className={`${glass} rounded-xl p-4 sm:col-span-2`}>
                <p className="text-xs text-gray-400">à¦•à¦¾à¦¸à§à¦Ÿà¦®à¦¾à¦°à§‡à¦° à¦¤à¦¥à§à¦¯</p>
                <p className="text-base sm:text-lg font-bold text-sky-300 mt-1">
                  {customer?.name || 'à¦¸à¦¾à¦§à¦¾à¦°à¦£ à¦•à¦¾à¦¸à§à¦Ÿà¦®à¦¾à¦°'}
                </p>
                <p className="text-xs sm:text-sm text-gray-300">
                  à¦®à§‹à¦¬à¦¾à¦‡à¦²: {customer?.phone || 'N/A'}
                </p>
              </div>

              <div className={`${glass} rounded-xl p-4`}>
                <p className="text-xs text-gray-400">à¦®à§‹à¦Ÿ à¦¬à¦¿à¦²</p>
                <p className="text-base sm:text-lg font-bold text-white mt-1">
                  à§³ {totalBill.toLocaleString()}
                </p>
                <p className="text-xs text-blue-300 mt-0.5">
                  à¦ªà§‡à¦¡: à§³ {paidAmount.toLocaleString()}
                </p>
              </div>

              <div className={`${glass} rounded-xl p-4`}>
                <p className="text-xs text-gray-400">à¦¬à¦¾à¦•à¦¿ à¦†à¦›à§‡</p>
                <p
                  className={`text-base sm:text-lg font-bold mt-1 ${
                    dueAmount > 0 ? 'text-red-400' : 'text-green-400'
                  }`}
                >
                  à§³ {dueAmount.toLocaleString()}
                </p>
              </div>

              <div className={`${glass} rounded-xl p-4`}>
                <p className="text-xs text-gray-400">à¦®à§‹à¦Ÿ à¦ªà§à¦°à¦«à¦¿à¦Ÿ</p>
                <p
                  className={`text-base sm:text-lg font-bold mt-1 ${
                    totalProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {totalProfit >= 0 ? '+' : ''}à§³ {totalProfit.toLocaleString()}
                </p>
              </div>
            </div>

            {sale.note && (
              <div className={`${glass} rounded-xl p-3.5 text-xs sm:text-sm text-gray-200`}>
                <span className="font-semibold text-amber-300">à¦¨à§‹à¦Ÿ: </span>
                {sale.note}
              </div>
            )}

            <div className={`${glass} rounded-xl p-4 sm:p-5`}>
              <h2 className="text-base sm:text-lg font-bold text-white mb-3">
                à¦¬à¦¿à¦•à§à¦°à¦¿à¦¤ à¦ªà¦£à§à¦¯à§‡à¦° à¦¤à¦¾à¦²à¦¿à¦•à¦¾ ({items.length} à¦Ÿà¦¿ à¦†à¦‡à¦Ÿà§‡à¦®)
              </h2>

              {items.length === 0 ? (
                <p className="text-xs sm:text-sm text-gray-400">
                  à¦à¦‡ à¦‡à¦¨à¦­à¦¯à¦¼à§‡à¦¸à§‡à¦° à¦•à§‹à¦¨à§‹ à¦ªà¦£à§à¦¯à§‡à¦° à¦¬à¦¿à¦¸à§à¦¤à¦¾à¦°à¦¿à¦¤ à¦ªà¦¾à¦“à¦¯à¦¼à¦¾ à¦¯à¦¾à¦¯à¦¼à¦¨à¦¿à¥¤
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[700px] text-left text-xs sm:text-sm text-white">
                    <thead>
                      <tr className="bg-black/40 text-gray-200">
                        <th className="p-3 rounded-l-lg">à¦ªà¦£à§à¦¯à§‡à¦° à¦¨à¦¾à¦®</th>
                        <th className="p-3">à¦¸à¦¾à¦ªà§à¦²à¦¾à¦¯à¦¼à¦¾à¦°</th>
                        <th className="p-3">à¦¸à¦¿à¦°à¦¿à¦¯à¦¼à¦¾à¦² à¦¨à¦‚</th>
                        <th className="p-3">à¦ªà¦°à¦¿à¦®à¦¾à¦£</th>
                        <th className="p-3">à¦•à§à¦°à¦¯à¦¼ à¦®à§‚à¦²à§à¦¯</th>
                        <th className="p-3">à¦¬à¦¿à¦•à§à¦°à¦¯à¦¼ à¦®à§‚à¦²à§à¦¯</th>
                        <th className="p-3 rounded-r-lg text-right">à¦ªà§à¦°à¦«à¦¿à¦Ÿ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((it) => (
                        <tr key={it.id} className="border-b border-white/10 hover:bg-white/5">
                          <td className="p-3 font-bold text-white">{it.productName}</td>
                          <td className="p-3 text-cyan-300 font-semibold whitespace-nowrap">
                            {it.supplierName}
                          </td>
                          <td className="p-3 font-mono text-xs text-gray-300">
                            {it.serialNo || 'N/A'}
                          </td>
                          <td className="p-3 whitespace-nowrap">{it.qty} à¦Ÿà¦¿</td>
                          <td className="p-3 text-gray-300 whitespace-nowrap">
                            à§³ {it.unitCost.toLocaleString()}
                          </td>
                          <td className="p-3 text-blue-300 font-semibold whitespace-nowrap">
                            à§³ {it.totalSell.toLocaleString()}
                          </td>
                          <td
                            className={`p-3 text-right font-bold whitespace-nowrap ${
                              it.profit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {it.profit >= 0 ? '+' : ''}à§³ {it.profit.toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      <div className='my-4 flex justify-end'><SaleReturnButton sale={sale} items={items} onCompleted={() => window.location.reload()} /></div>
      <Footer />
    </div>
  );
}

export default function SaleDetailsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#0f172a] text-white flex items-center justify-center">
          à¦²à§‹à¦¡ à¦¹à¦šà§à¦›à§‡...
        </div>
      }
    >
      <SaleDetailsContent />
    </Suspense>
  );
}


