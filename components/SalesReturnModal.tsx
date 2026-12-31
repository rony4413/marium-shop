'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../app/supabase';
import * as salesReturnMod from '../lib/salesReturn';
const processSalesReturn = (salesReturnMod as any).processSalesReturn || (salesReturnMod as any).default;

export default function SalesReturnModal({
  isOpen,
  onClose,
  sale,
  items = [],
  onSuccess,
}: {
  isOpen: boolean;
  onClose: () => void;
  sale: any;
  items?: any[];
  onSuccess?: (res?: any) => void;
}) {
  const [returnType, setReturnType] = useState<'exchange' | 'return'>('exchange');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [extraAmount, setExtraAmount] = useState<string>('0');
  const [exchangeSaleId, setExchangeSaleId] = useState('');
  const [note, setNote] = useState('');
  const [loadedItems, setLoadedItems] = useState<any[]>([]);
  const [selectedMap, setSelectedMap] = useState<Record<string, { qty: number; condition: string }>>({});
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen || !sale?.id) return;
    setErrorMsg('');

    const loadSaleItems = async () => {
      if (Array.isArray(items) && items.length > 0) {
        setLoadedItems(items);
        return;
      }

      const { data } = await supabase
        .from('sale_items')
        .select('*')
        .eq('sale_id', sale.id);

      setLoadedItems(data || []);
    };

    loadSaleItems();
  }, [isOpen, sale?.id, items]);

  const returnTotal = useMemo(() => {
    return loadedItems.reduce((sum, item, idx) => {
      const key = String(item.id ?? idx);
      const sel = selectedMap[key];
      const qty = Number(sel?.qty || 0);
      const unitPrice = Number(item.unit_price ?? item.price ?? item.sell_price ?? 0);
      return sum + qty * unitPrice;
    }, 0);
  }, [loadedItems, selectedMap]);

  const extraNum = Number(extraAmount || 0);
  const newItemTotal = useMemo(() => {
    if (returnType === 'return') return 0;
    return Math.max(0, returnTotal + extraNum);
  }, [returnType, returnTotal, extraNum]);

  const balanceDiff = useMemo(() => {
    if (returnType === 'return') return -returnTotal;
    return newItemTotal - returnTotal;
  }, [returnType, newItemTotal, returnTotal]);

  if (!isOpen || !sale) return null;

  const updateRow = (key: string, qty: number, condition: string) => {
    setSelectedMap((prev) => ({
      ...prev,
      [key]: { qty: Math.max(0, qty), condition },
    }));
  };

  const handleConfirm = async () => {
    setSubmitting(true);
    setErrorMsg('');
    try {
      const selectedItems = loadedItems
        .map((item, idx) => {
          const key = String(item.id ?? idx);
          const sel = selectedMap[key];
          const qty = Number(sel?.qty || 0);
          if (qty <= 0) return null;
          return {
            sale_item_id: item.id ?? null,
            item_id: item.item_id ?? item.product_id ?? null,
            quantity: qty,
            condition: sel?.condition || 'Fresh',
            unit_price: Number(item.unit_price ?? item.price ?? item.sell_price ?? 0),
          };
        })
        .filter(Boolean);

      await processSalesReturn({
        sale_id: sale.id,
        return_type: returnType,
        payment_method: paymentMethod,
        extra_amount: extraNum,
        new_items_total: newItemTotal,
        exchange_sale_id: exchangeSaleId ? Number(exchangeSaleId) : null,
        note,
        items: selectedItems,
      });

      onSuccess?.();
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'প্রসেস করতে সমস্যা হয়েছে');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-3xl rounded-2xl border border-white/15 bg-slate-950 p-5 text-white shadow-2xl">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">Sales Return / Exchange — Memo #{sale.id}</h2>
            <p className="text-xs text-slate-400">
              Fresh দিলে স্টক বাড়বে; Damaged / RMA দিলে স্টক বাড়বে না।
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-white/10 px-3 py-1.5 text-sm hover:bg-white/20"
          >
            বন্ধ করো
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs text-slate-300">ধরন</label>
            <select
              value={returnType}
              onChange={(e) => setReturnType(e.target.value as 'exchange' | 'return')}
              className="w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-sm"
            >
              <option value="exchange">Exchange (বদল)</option>
              <option value="return">Sales Return (ফেরত)</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-300">পেমেন্ট মাধ্যম</label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-sm"
            >
              <option value="Cash">Cash</option>
              <option value="bKash">bKash</option>
              <option value="Nagad">Nagad</option>
              <option value="Bank">Bank</option>
              <option value="Due">Due</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-300">
              {returnType === 'exchange' ? 'এক্সট্রা টাকা (নতুন আইটেমে)' : 'নতুন আইটেমের মোট টাকা'}
            </label>
            <input
              type="number"
              value={extraAmount}
              onChange={(e) => setExtraAmount(e.target.value)}
              disabled={returnType === 'return'}
              className="w-full rounded-lg border border-blue-400/60 bg-slate-900 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
            />
          </div>
        </div>

        {returnType === 'exchange' && (
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-slate-300">
                নতুন Exchange Sale ID (থাকলে দিন, না থাকলে ফাঁকা)
              </label>
              <input
                type="text"
                placeholder="যেমন: 89"
                value={exchangeSaleId}
                onChange={(e) => setExchangeSaleId(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-sm"
              />
            </div>
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/30 px-3 py-2">
              <div className="text-xs text-emerald-300">নতুন আইটেমের মোট দাম (আগের ভ্যালু + এক্সট্রা)</div>
              <div className="text-base font-bold text-emerald-200">
                ৳{newItemTotal.toLocaleString()}
              </div>
            </div>
          </div>
        )}

        <div className="mt-4 overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full text-left text-sm">
            <thead className="bg-white/5 text-xs text-slate-300">
              <tr>
                <th className="px-3 py-2">আইটেম</th>
                <th className="px-3 py-2">সিরিয়াল</th>
                <th className="px-3 py-2">বিক্রি / ফেরত</th>
                <th className="px-3 py-2">দাম</th>
                <th className="px-3 py-2">ফেরত Qty</th>
                <th className="px-3 py-2">কন্ডিশন</th>
              </tr>
            </thead>
            <tbody>
              {loadedItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3 py-4 text-center text-slate-400">
                    এই মেমোতে কোনো আইটেম পাওয়া যায়নি
                  </td>
                </tr>
              ) : (
                loadedItems.map((item, idx) => {
                  const key = String(item.id ?? idx);
                  const maxQty = Number(item.quantity ?? item.qty ?? 1);
                  const price = Number(item.unit_price ?? item.price ?? item.sell_price ?? 0);
                  const sel = selectedMap[key] || { qty: 0, condition: 'Fresh' };
                  return (
                    <tr key={key} className="border-t border-white/10">
                      <td className="px-3 py-2">{item.item_name || item.name || 'Item'}</td>
                      <td className="px-3 py-2 font-mono text-xs">{item.serial_number || 'N/A'}</td>
                      <td className="px-3 py-2">{maxQty}</td>
                      <td className="px-3 py-2">৳{price.toLocaleString()}</td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          min={0}
                          max={maxQty}
                          value={sel.qty}
                          onChange={(e) => updateRow(key, Number(e.target.value), sel.condition)}
                          className="w-20 rounded border border-white/15 bg-slate-900 px-2 py-1"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <select
                          value={sel.condition}
                          onChange={(e) => updateRow(key, sel.qty, e.target.value)}
                          className="rounded border border-white/15 bg-slate-900 px-2 py-1"
                        >
                          <option value="Fresh">Fresh</option>
                          <option value="Damaged">Damaged</option>
                          <option value="RMA">RMA</option>
                        </select>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="mt-3">
          <label className="mb-1 block text-xs text-slate-300">নোট</label>
          <input
            type="text"
            placeholder="যেমন: RAM upgrade / display issue"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-sm"
          />
        </div>

        {errorMsg && (
          <div className="mt-3 rounded-lg border border-rose-500/40 bg-rose-950/50 px-3 py-2 text-xs text-rose-200">
            {errorMsg}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 p-3">
          <div className="text-sm">
            <span>ফেরত মোট: <strong className="text-amber-300">৳{returnTotal.toLocaleString()}</strong></span>
            {returnType === 'exchange' && (
              <span className="ml-3">
                নতুন মোট: <strong className="text-emerald-300">৳{newItemTotal.toLocaleString()}</strong>
              </span>
            )}
            <span className="ml-3">
              হিসাব:{' '}
              <strong>
                {balanceDiff === 0
                  ? 'সমান (৳0)'
                  : balanceDiff > 0
                    ? `কাস্টমার দেবে ৳${balanceDiff.toLocaleString()}`
                    : `কাস্টমার পাবে ৳${Math.abs(balanceDiff).toLocaleString()}`}
              </strong>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-white/15 px-4 py-2 text-sm hover:bg-white/10"
            >
              বাতিল
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleConfirm}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold hover:bg-blue-500 disabled:opacity-50"
            >
              {submitting ? 'প্রসেস হচ্ছে...' : 'কনফার্ম করুন'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

