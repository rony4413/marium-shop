'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import SalesReturnModal from './SalesReturnModal';

export default function SalesModeToolbar({
  sales = [],
  onNewSale,
  onCompleted,
}: {
  sales?: any[];
  onNewSale?: () => void;
  onCompleted?: () => void;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<'sale' | 'return' | 'exchange'>('sale');
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedSaleId, setSelectedSaleId] = useState<string>('');

  const selectedSale = sales.find((s) => String(s.id) === String(selectedSaleId)) || null;

  const openMode = (nextMode: 'sale' | 'return' | 'exchange') => {
    setMode(nextMode);
    if (nextMode === 'sale') {
      setModalOpen(false);
      setSelectedSaleId('');
      onNewSale?.();
      router.push('/');
      return;
    }
    setModalOpen(true);
  };

  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => openMode('sale')}
          className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
            mode === 'sale'
              ? 'bg-emerald-600 text-white'
              : 'bg-white/10 text-gray-200 hover:bg-white/20'
          }`}
        >
          New Sale
        </button>
        <button
          type="button"
          onClick={() => openMode('return')}
          className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
            mode === 'return'
              ? 'bg-amber-600 text-white'
              : 'bg-white/10 text-gray-200 hover:bg-white/20'
          }`}
        >
          Return
        </button>
        <button
          type="button"
          onClick={() => openMode('exchange')}
          className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
            mode === 'exchange'
              ? 'bg-blue-600 text-white'
              : 'bg-white/10 text-gray-200 hover:bg-white/20'
          }`}
        >
          Exchange
        </button>
      </div>

      {modalOpen && (
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedSaleId}
            onChange={(e) => setSelectedSaleId(e.target.value)}
            className="rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white"
          >
            <option value="">মেমো সিলেক্ট করো...</option>
            {sales.map((s) => (
              <option key={s.id} value={s.id}>
                #INV-{s.id} — {s.customers?.name || 'সাধারণ কাস্টমার'}
              </option>
            ))}
          </select>
          {selectedSale && (
            <SalesReturnModal
              isOpen={modalOpen}
              sale={selectedSale}
              items={selectedSale.items || selectedSale.sale_items || []}
              onClose={() => setModalOpen(false)}
              onSuccess={() => {
                setModalOpen(false);
                onCompleted?.();
              }}
            />
          )}
        </div>
      )}
    </div>
  );
}

