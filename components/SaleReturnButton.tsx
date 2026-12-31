'use client';

import { useState } from 'react';
import SalesReturnModal from './SalesReturnModal';
import { supabase } from '../app/items/[id]/supabase';

export default function SaleReturnButton({
  sale,
  items = [],
  onCompleted,
}: {
  sale: any;
  items?: any[];
  onCompleted?: (result: any) => void;
}) {
  const [open, setOpen] = useState(false);
  const [loadedItems, setLoadedItems] = useState<any[]>(items);
  const [loading, setLoading] = useState(false);

  const handleOpen = async () => {
    if (items && items.length > 0) {
      setLoadedItems(items);
      setOpen(true);
      return;
    }

    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('sale_items')
        .select('*')
        .eq('sale_id', sale.id);

      if (error) throw error;
      setLoadedItems(data || []);
      setOpen(true);
    } catch (err) {
      console.error('Failed to load sale items:', err);
      setLoadedItems([]);
      setOpen(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        disabled={loading}
        className="rounded-lg bg-amber-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-amber-500 disabled:opacity-50"
      >
        {loading ? 'লোড হচ্ছে...' : 'Return / Exchange'}
      </button>

      <SalesReturnModal
        isOpen={open}
        onClose={() => setOpen(false)}
        sale={sale}
        items={loadedItems}
        onSuccess={(res) => {
          onCompleted?.(res);
        }}
      />
    </>
  );
}
