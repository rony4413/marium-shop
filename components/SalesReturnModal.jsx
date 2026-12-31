'use client';

import { useState, useMemo } from 'react';
import { submitSalesReturn } from '../lib/salesReturn';

export default function SalesReturnModal({
  isOpen,
  onClose,
  sale,
  items = [],
  onSuccess,
}) {
  const [returnType, setReturnType] = useState('return');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [newItemsTotal, setNewItemsTotal] = useState(0);
  const [exchangeSaleId, setExchangeSaleId] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [rows, setRows] = useState(() =>
    items.map((it) => ({
      sale_item_id: it.id,
      product_id: it.product_id ?? null,
      name: it.product_name || it.name || `Item #${it.id}`,
      serial_number: it.serial_number || '',
      sold_qty: Number(it.qty ?? it.quantity ?? 1),
      returned_qty: Number(it.returned_qty ?? 0),
      unit_price: Number(it.unit_price ?? it.price ?? 0),
      qty: 0,
      condition: 'fresh',
    }))
  );

  const returnTotal = useMemo(
    () =>
      rows.reduce((sum, r) => sum + (Number(r.qty) > 0 ? Number(r.qty) * Number(r.unit_price) : 0), 0),
    [rows]
  );

  if (!isOpen || !sale) return null;

  const updateRow = (idx, patch) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    const selectedItems = rows
      .filter((r) => Number(r.qty) > 0)
      .map((r) => ({
        original_sale_item_id: r.sale_item_id,
        product_id: r.product_id,
        serial_number: r.serial_number || null,
        qty: Number(r.qty),
        unit_price: Number(r.unit_price),
        condition: r.condition,
      }));

    if (selectedItems.length === 0) {
      setErrorMsg('অন্তত ১টা আইটেমের ফেরত সংখ্যা (qty) ১ বা তার বেশি দাও।');
      return;
    }

    try {
      setSubmitting(true);
      const res = await submitSalesReturn({
        returnType,
        originalSaleId: sale.id,
        exchangeSaleId: returnType === 'exchange' && exchangeSaleId ? Number(exchangeSaleId) : null,
        customerId: sale.customer_id ?? null,
        newItemsTotal: returnType === 'exchange' ? Number(newItemsTotal || 0) : 0,
        paymentMethod,
        note,
        items: selectedItems,
      });

      onSuccess?.(res);
      onClose?.();
    } catch (err) {
      setErrorMsg(err?.message || 'Return / Exchange সাবমিট করা যায়নি।');
    } finally {
      setSubmitting(false);
    }
  };

  const netDiff = (returnType === 'exchange' ? Number(newItemsTotal || 0) : 0) - returnTotal;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-3xl rounded-xl border border-slate-700 bg-slate-900 p-5 text-slate-100 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-lg font-semibold">Sales Return / Exchange — Memo #{sale.id}</h2>
            <p className="text-xs text-slate-400">
              Fresh দিলে স্টক বাড়বে; Damaged / RMA দিলে স্টক বাড়বে না।
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-800 px-3 py-1 text-sm hover:bg-slate-700"
          >
            বন্ধ করো
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs text-slate-400">ধরন</label>
              <select
                value={returnType}
                onChange={(e) => setReturnType(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm"
              >
                <option value="return">Sales Return (ফেরত)</option>
                <option value="exchange">Exchange (বদল)</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs text-slate-400">পেমেন্ট মাধ্যম</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm"
              >
                <option value="cash">Cash</option>
                <option value="bkash">bKash</option>
                <option value="nagad">Nagad</option>
                <option value="bank">Bank</option>
              </select>
            </div>

            {returnType === 'exchange' && (
              <div>
                <label className="mb-1 block text-xs text-slate-400">নতুন আইটেমের মোট টাকা</label>
                <input
                  type="number"
                  min="0"
                  value={newItemsTotal}
                  onChange={(e) => setNewItemsTotal(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
            )}
          </div>

          {returnType === 'exchange' && (
            <div>
              <label className="mb-1 block text-xs text-slate-400">
                নতুন Exchange Sale ID (থাকলে দিন, না থাকলে ফাঁকা)
              </label>
              <input
                type="number"
                value={exchangeSaleId}
                onChange={(e) => setExchangeSaleId(e.target.value)}
                placeholder="যেমন: 89"
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm"
              />
            </div>
          )}

          <div className="max-h-64 overflow-y-auto rounded-lg border border-slate-800">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-800/80 text-xs text-slate-300">
                <tr>
                  <th className="p-2">আইটেম</th>
                  <th className="p-2">সিরিয়াল</th>
                  <th className="p-2">বিক্রি / ফেরত</th>
                  <th className="p-2">দাম</th>
                  <th className="p-2">ফেরত Qty</th>
                  <th className="p-2">কন্ডিশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {rows.map((r, idx) => {
                  const maxReturnable = Math.max(0, r.sold_qty - r.returned_qty);
                  return (
                    <tr key={r.sale_item_id ?? idx}>
                      <td className="p-2 font-medium">{r.name}</td>
                      <td className="p-2 text-xs text-slate-400">{r.serial_number || '—'}</td>
                      <td className="p-2 text-xs">
                        {r.sold_qty} / {r.returned_qty}
                      </td>
                      <td className="p-2">৳{r.unit_price}</td>
                      <td className="p-2">
                        <input
                          type="number"
                          min="0"
                          max={maxReturnable}
                          value={r.qty}
                          onChange={(e) =>
                            updateRow(idx, {
                              qty: Math.min(maxReturnable, Math.max(0, Number(e.target.value || 0))),
                            })
                          }
                          className="w-20 rounded border border-slate-700 bg-slate-800 px-2 py-1 text-sm"
                        />
                      </td>
                      <td className="p-2">
                        <select
                          value={r.condition}
                          onChange={(e) => updateRow(idx, { condition: e.target.value })}
                          className="rounded border border-slate-700 bg-slate-800 px-2 py-1 text-xs"
                        >
                          <option value="fresh">Fresh (Restock)</option>
                          <option value="damaged">Damaged</option>
                          <option value="rma">RMA / Warranty</option>
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-400">নোট</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="যেমন: RAM upgrade / display issue"
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-800/70 p-3 text-sm">
            <div>
              ফেরত মোট: <strong className="text-amber-300">৳{returnTotal}</strong>
              {returnType === 'exchange' && (
                <span className="ml-4">
                  হিসাব:{' '}
                  {netDiff > 0 ? (
                    <strong className="text-emerald-400">কাস্টমার দেবে ৳{netDiff}</strong>
                  ) : netDiff < 0 ? (
                    <strong className="text-rose-400">ফেরত দিতে হবে ৳{Math.abs(netDiff)}</strong>
                  ) : (
                    <strong>সমান (৳0)</strong>
                  )}
                </span>
              )}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-600 px-4 py-2 text-sm hover:bg-slate-800"
              >
                বাতিল
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-50"
              >
                {submitting ? 'সেভ হচ্ছে...' : 'কনফার্ম করুন'}
              </button>
            </div>
          </div>

          {errorMsg && <p className="text-sm text-rose-400">{errorMsg}</p>}
        </form>
      </div>
    </div>
  );
}
