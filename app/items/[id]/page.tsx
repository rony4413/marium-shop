'use client';

import { Suspense, useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '../../supabase';
import Footer from '../../../components/Footer'; // ফুটার কম্পোনেন্ট ইমপোর্ট করা হলো

const glass = 'bg-black/30 backdrop-blur-[3px] border border-white/15';
const menuItem = 'flex items-center gap-3 px-4 py-3 text-gray-200 hover:bg-white/10 hover:text-white rounded-lg transition-colors';

function ItemDetailsContent() {
  const params = useParams();
  const router = useRouter();
  const productId = params?.id as string;

  const [product, setProduct] = useState<any>(null);
  const [serials, setSerials] = useState<any[]>([]);
  const [editingId, setEditingId] = useState<string | number | null>(null);
  const [editValue, setEditValue] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | number | null>(null);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    if (productId) {
      loadData(productId);
    }
  }, [productId]);

  const loadData = async (id: string) => {
    setLoading(true);
    setStatusMsg('');

    const { data: prodData, error: prodError } = await supabase
      .from('products')
      .select('*')
      .eq('id', id)
      .single();

    if (prodError || !prodData) {
      setStatusMsg('পণ্যটি খুঁজে পাওয়া যায়নি।');
      setLoading(false);
      return;
    }

    setProduct(prodData);

    const { data: serialData, error: serialError } = await supabase
      .from('product_serials')
      .select('*')
      .eq('product_id', id)
      .order('id', { ascending: true });

    if (serialError) {
      setStatusMsg(serialError.message);
    } else {
      setSerials(serialData || []);
    }

    setLoading(false);
  };

  const handleEditStart = (serialRow: any) => {
    setEditingId(serialRow.id);
    setEditValue(serialRow.serial_no || '');
    setStatusMsg('');
  };

  const handleEditCancel = () => {
    setEditingId(null);
    setEditValue('');
  };

  const handleSaveEdit = async (serialId: string | number) => {
    const trimmed = editValue.trim();
    if (!trimmed) {
      setStatusMsg('সিরিয়াল নম্বর ফাঁকা রাখা যাবে না।');
      return;
    }

    setBusyId(serialId);
    setStatusMsg('');

    const { error } = await supabase
      .from('product_serials')
      .update({ serial_no: trimmed })
      .eq('id', serialId);

    if (error) {
      setStatusMsg(`এডিট ব্যর্থ হয়েছে: ${error.message}`);
    } else {
      setSerials((prev) =>
        prev.map((row) => (row.id === serialId ? { ...row, serial_no: trimmed } : row))
      );
      setEditingId(null);
      setEditValue('');
      setStatusMsg('সিরিয়াল নম্বর আপডেট হয়েছে।');
    }

    setBusyId(null);
  };

  const handleDelete = async (serialId: string | number) => {
    const ok = window.confirm('এই সিরিয়াল নম্বরটি ডিলিট করলে স্টক ১ কমবে। আপনি কি নিশ্চিত?');
    if (!ok) return;

    setBusyId(serialId);
    setStatusMsg('');

    const { error: delError } = await supabase
      .from('product_serials')
      .delete()
      .eq('id', serialId);

    if (delError) {
      setStatusMsg(`ডিলিট ব্যর্থ হয়েছে: ${delError.message}`);
      setBusyId(null);
      return;
    }

    const currentStock = Number(product?.stock_qty || 0);
    const nextStock = Math.max(0, currentStock - 1);

    const { error: stockError } = await supabase
      .from('products')
      .update({ stock_qty: nextStock })
      .eq('id', productId);

    if (stockError) {
      setStatusMsg(`সিরিয়াল ডিলিট হয়েছে, কিন্তু স্টক আপডেটে সমস্যা: ${stockError.message}`);
    } else {
      setProduct((prev: any) => (prev ? { ...prev, stock_qty: nextStock } : prev));
      setStatusMsg('সিরিয়াল ডিলিট হয়েছে এবং স্টক ১ কমানো হয়েছে।');
    }

    setSerials((prev) => prev.filter((row) => row.id !== serialId));
    setBusyId(null);
  };

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-[#0f172a] text-white relative font-sans">
      <div
        className="absolute inset-0 z-0"
        style={{ backgroundImage: "url('/bg-banner.jpg')", backgroundSize: 'cover', backgroundPosition: 'center', opacity: 0.6 }}
      ></div>
      <div
        className="absolute inset-0 z-0"
        style={{ background: 'linear-gradient(to bottom, rgba(15,23,42,0.35), rgba(15,23,42,0.15) 50%, rgba(15,23,42,0.55))' }}
      ></div>

      <div className="relative z-10 flex flex-1 min-h-0">
        <aside className={`w-64 ${glass} border-y-0 border-l-0 flex flex-col shadow-2xl`}>
          <div className="p-5 border-b border-white/10 flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center text-white font-bold text-xl shadow-lg">M</div>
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
              <Link href="/items" className="flex items-center gap-3 px-4 py-3 bg-blue-600/30 text-blue-300 font-medium rounded-lg border border-blue-500/40">
                <span className="text-lg">📋</span> Total Items
              </Link>
              <Link href="/stock" className={menuItem}>
                <span className="text-lg">📦</span> Stock & Inventory
              </Link>
              <Link href="/customers" className={menuItem}>
                <span className="text-lg">👥</span> Customer Ledger
              </Link>
            </nav>
          </div>
        </aside>

        <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
          <header className={`${glass} border-x-0 border-t-0 p-4 flex justify-between items-center`}>
            <div>
              <h2 className="text-xl font-bold text-white">
                {product ? product.name : 'Product Serials'}
              </h2>
              <p className="text-sm text-gray-300">
                স্টক: {product ? `${product.stock_qty ?? 0} টি` : '...'} | সিরিয়াল সংখ্যা: {serials.length} টি
              </p>
            </div>
            <button
              type="button"
              onClick={() => router.push('/items')}
              className="bg-white/10 hover:bg-white/20 border border-white/15 text-white px-4 py-2 rounded-lg text-sm font-medium transition"
            >
              ← Total Items-এ ফিরুন
            </button>
          </header>

          <main className="flex-1 overflow-y-auto p-6">
            <div className={`${glass} rounded-xl shadow-xl p-5 max-w-4xl`}>
              {statusMsg && (
                <div className="mb-4 px-4 py-2.5 rounded-lg bg-blue-500/20 border border-blue-400/30 text-blue-200 text-sm">
                  {statusMsg}
                </div>
              )}

              {loading ? (
                <p className="text-gray-200">লোড হচ্ছে...</p>
              ) : !product ? (
                <p className="text-red-300">পণ্য পাওয়া যায়নি।</p>
              ) : serials.length === 0 ? (
                <p className="text-gray-300">এই পণ্যের কোনো সিরিয়াল নম্বর পাওয়া যায়নি।</p>
              ) : (
                <div className="divide-y divide-white/10">
                  {serials.map((row, idx) => {
                    const isEditing = editingId === row.id;
                    const isBusy = busyId === row.id;

                    return (
                      <div
                        key={row.id}
                        className="py-3 px-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/5 rounded-lg"
                      >
                        <div className="flex items-center gap-3 flex-1">
                          <span className="text-xs text-gray-400 font-mono w-6">{idx + 1}.</span>

                          {isEditing ? (
                            <input
                              type="text"
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              className="flex-1 max-w-sm bg-black/50 border border-blue-400 rounded px-3 py-1.5 text-sm text-white focus:outline-none"
                            />
                          ) : (
                            <span className="font-mono font-semibold text-white">
                              {row.serial_no}
                            </span>
                          )}

                          {row.status && (
                            <span className="text-xs px-2 py-0.5 rounded bg-white/10 text-gray-200">
                              {row.status}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          {isEditing ? (
                            <>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleSaveEdit(row.id)}
                                className="px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-semibold"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={handleEditCancel}
                                className="px-3 py-1.5 rounded bg-gray-600 hover:bg-gray-500 disabled:opacity-50 text-xs font-semibold"
                              >
                                Cancel
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleEditStart(row)}
                                className="px-3 py-1.5 rounded bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-xs font-semibold"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleDelete(row.id)}
                                className="px-3 py-1.5 rounded bg-red-600 hover:bg-red-500 disabled:opacity-50 text-xs font-semibold"
                              >
                                {isBusy ? 'Deleting...' : 'Delete'}
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </main>
        </div>
      </div>

      {/* ফুটার কম্পোনেন্ট এখানে বসানো হলো */}
      <Footer />

    </div>
  );
}

export default function ItemDetailsPage() {
  return (
    <Suspense
      fallback={
        <div className="h-screen flex items-center justify-center bg-[#0f172a] text-white">
          লোড হচ্ছে...
        </div>
      }
    >
      <ItemDetailsContent />
    </Suspense>
  );
}