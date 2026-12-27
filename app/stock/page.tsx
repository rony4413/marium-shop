'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '../supabase';
import Footer from '../components/Footer';

const PASS_KEY = 'marium_pos_pass';
const AUTH_KEY = 'marium_pos_auth';

type EntryType = 'serial' | 'quantity' | 'combo';

interface ComboItemRow {
  item_name: string;
  serial_no: string;
  warranty: string;
  qty: string;
  unit_price: string;
}

const getLocalDate = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export default function StockIn() {
  const [authChecked, setAuthChecked] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [loading, setLoading] = useState(false);

  const [entryType, setEntryType] = useState<EntryType>('serial');
  const [serialNo, setSerialNo] = useState('');
  const [productName, setProductName] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [warrantyInfo, setWarrantyInfo] = useState('');
  const [purchaseDate, setPurchaseDate] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [sellPrice, setSellPrice] = useState('');
  const [stockQty, setStockQty] = useState('1');
  const [condition, setCondition] = useState('Used');
  const [imageFile, setImageFile] = useState<File | null>(null);

  const [comboItems, setComboItems] = useState<ComboItemRow[]>([
    { item_name: '', serial_no: '', warranty: '', qty: '1', unit_price: '' },
  ]);

  useEffect(() => {
    const savedPass = localStorage.getItem(PASS_KEY);
    const isLoggedIn = localStorage.getItem(AUTH_KEY) === 'yes';
    setUnlocked(Boolean(savedPass && isLoggedIn));
    setPurchaseDate(getLocalDate());
    setAuthChecked(true);
  }, []);

  const addComboRow = () => {
    setComboItems((prev) => [
      ...prev,
      { item_name: '', serial_no: '', warranty: '', qty: '1', unit_price: '' },
    ]);
  };

  const removeComboRow = (index: number) => {
    setComboItems((prev) => prev.filter((_, i) => i !== index));
  };

  const updateComboRow = (index: number, field: keyof ComboItemRow, value: string) => {
    setComboItems((prev) =>
      prev.map((row, i) => (i === index ? { ...row, [field]: value } : row))
    );
  };

  const comboTotalCost = comboItems.reduce((sum, item) => {
    const q = Number(item.qty) || 0;
    const p = Number(item.unit_price) || 0;
    return sum + q * p;
  }, 0);

  const handleAddStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productName || !purchasePrice) {
      alert('প্রোডাক্টের নাম এবং ক্রয় মূল্য দিতে হবে!');
      return;
    }
    if (!supplierName.trim()) {
      alert('কোন সাপ্লায়ারের কাছ থেকে মাল কিনছেন তার নাম দিতে হবে!');
      return;
    }
    if (entryType === 'serial' && !serialNo) {
      alert('সিরিয়াল নম্বর দিতে হবে!');
      return;
    }

    const validComboItems = comboItems.filter((item) => item.item_name.trim() !== '');
    if (entryType === 'combo' && validComboItems.length === 0) {
      alert('কম্বো বা ফুল পিসির কমপক্ষে একটি পার্টসের নাম লিখুন!');
      return;
    }

    setLoading(true);

    try {
      const { data: productData, error: productError } = await supabase
        .from('products')
        .insert([
          {
            name: productName,
            category_id: 1,
            purchase_price: Number(purchasePrice),
            sell_price: Number(sellPrice) || 0,
            stock_qty: Number(stockQty),
            track_serial: entryType === 'serial',
            entry_type: entryType,
            product_condition: condition,
            supplier_name: supplierName.trim(),
            warranty_info: warrantyInfo.trim() || null,
            purchase_date: purchaseDate || null,
          },
        ])
        .select()
        .single();

      if (productError) throw productError;

      if (entryType === 'serial') {
        const { error: serialError } = await supabase.from('product_serials').insert([
          {
            product_id: productData.id,
            serial_no: serialNo,
            status: 'in_stock',
          },
        ]);
        if (serialError) throw serialError;
      }

      if (entryType === 'combo') {
        const rowsToInsert = validComboItems.map((item, idx) => ({
          parent_product_id: productData.id,
          item_name: item.item_name.trim(),
          serial_no: item.serial_no.trim() || null,
          warranty: item.warranty.trim() || null,
          qty: Number(item.qty) || 1,
          unit_price: Number(item.unit_price) || 0,
          sort_order: idx,
        }));

        const { error: comboError } = await supabase
          .from('combo_items')
          .insert(rowsToInsert);
        if (comboError) throw comboError;
      }

      alert('নতুন মাল সফলভাবে স্টকে যোগ হয়েছে!');

      setWarrantyInfo('');
      setSerialNo('');
      setProductName('');
      setPurchasePrice('');
      setSellPrice('');
      setStockQty('1');
      setImageFile(null);
      setComboItems([{ item_name: '', serial_no: '', warranty: '', qty: '1', unit_price: '' }]);
    } catch (error: any) {
      alert(error.message);
    } finally {
      setLoading(false);
    }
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
            স্টকে পণ্য যোগ করতে ড্যাশবোর্ড থেকে একবার পাসওয়ার্ড দিয়ে লগইন করুন।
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

      <div className="max-w-3xl mx-auto relative z-10 w-full flex-grow">
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 mb-5 sm:mb-6 bg-white/5 backdrop-blur-md p-4 rounded-lg border border-white/10 shadow-lg">
          <h1 className="text-xl sm:text-2xl font-bold">নতুন মাল স্টকে যোগ করুন</h1>
          <Link
            href="/dashboard"
            className="bg-gray-600 text-white px-4 py-2 rounded hover:bg-gray-700 transition text-center text-sm font-medium"
          >
            ড্যাশবোর্ডে ফিরুন
          </Link>
        </div>

        <form
          onSubmit={handleAddStock}
          className="bg-white/5 backdrop-blur-md p-4 sm:p-6 rounded-lg border border-white/10 shadow-lg"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-300 mb-2">প্রোডাক্টের ধরন</label>
              <div className="flex flex-wrap gap-4 sm:gap-6">
                <label className="flex items-center gap-2 cursor-pointer text-gray-200 text-sm sm:text-base">
                  <input
                    type="radio"
                    checked={entryType === 'serial'}
                    onChange={() => setEntryType('serial')}
                    className="w-4 h-4 text-blue-600"
                  />
                  <span>সিরিয়াল ভিত্তিক</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-gray-200 text-sm sm:text-base">
                  <input
                    type="radio"
                    checked={entryType === 'quantity'}
                    onChange={() => setEntryType('quantity')}
                    className="w-4 h-4 text-blue-600"
                  />
                  <span>কোয়ান্টিটি ভিত্তিক</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-emerald-300 font-medium text-sm sm:text-base">
                  <input
                    type="radio"
                    checked={entryType === 'combo'}
                    onChange={() => setEntryType('combo')}
                    className="w-4 h-4 text-emerald-500"
                  />
                  <span>কম্বো / ফুল পিসি</span>
                </label>
              </div>
            </div>

            {entryType === 'serial' && (
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-300 mb-1">সিরিয়াল নম্বর</label>
                <input
                  type="text"
                  value={serialNo}
                  onChange={(e) => setSerialNo(e.target.value)}
                  className="w-full bg-black/20 border border-white/10 p-2.5 rounded-lg focus:outline-none focus:border-blue-500 text-white text-sm sm:text-base"
                  placeholder="যেমন: 1236"
                />
              </div>
            )}

            {/* নাম ও ১ম লাইনেই রেট (ক্রয় ও বিক্রয় মূল্য) */}
            <div className={entryType === 'combo' ? 'md:col-span-2 grid grid-cols-1 sm:grid-cols-12 gap-3' : 'md:col-span-2'}>
              <div className={entryType === 'combo' ? 'sm:col-span-6' : ''}>
                <label className="block text-sm font-medium text-gray-300 mb-1">
                  {entryType === 'combo' ? 'কম্বো / ফুল পিসির নাম' : 'প্রোডাক্টের নাম'}
                </label>
                <input
                  type="text"
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  className="w-full bg-black/20 border border-white/10 p-2.5 rounded-lg focus:outline-none focus:border-blue-500 text-white text-sm sm:text-base"
                  placeholder={
                    entryType === 'combo'
                      ? 'যেমন: Core i5 6th Gen Full PC'
                      : 'যেমন: Intel Core i5 6th Gen'
                  }
                  required
                />
              </div>

              {entryType === 'combo' && (
                <>
                  <div className="sm:col-span-3">
                    <label className="block text-sm font-medium text-emerald-300 mb-1">ক্রয় মূল্য (৳)</label>
                    <input
                      type="number"
                      value={purchasePrice}
                      onChange={(e) => setPurchasePrice(e.target.value)}
                      className="w-full bg-black/20 border border-emerald-500/40 p-2.5 rounded-lg focus:outline-none focus:border-emerald-400 text-white text-sm sm:text-base"
                      placeholder="মোট ক্রয়"
                      required
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-sm font-medium text-emerald-300 mb-1">বিক্রয় মূল্য (৳)</label>
                    <input
                      type="number"
                      value={sellPrice}
                      onChange={(e) => setSellPrice(e.target.value)}
                      className="w-full bg-black/20 border border-emerald-500/40 p-2.5 rounded-lg focus:outline-none focus:border-emerald-400 text-white text-sm sm:text-base"
                      placeholder="মোট বিক্রয়"
                    />
                  </div>
                </>
              )}
            </div>

            {entryType === 'combo' && (
              <div className="md:col-span-2 bg-black/30 border border-emerald-500/30 rounded-xl p-3 sm:p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm sm:text-base font-bold text-emerald-300">
                    ভেতরের আইটেম লিস্ট (মেমোতে লাইন বাই লাইন দেখাবে)
                  </h3>
                  <button
                    type="button"
                    onClick={addComboRow}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition"
                  >
                    + পার্টস যোগ করুন
                  </button>
                </div>

                <div className="space-y-2.5">
                  {comboItems.map((row, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-12 gap-2 bg-white/5 p-2.5 rounded-lg border border-white/10 items-center"
                    >
                      <div className="col-span-12 sm:col-span-4">
                        <input
                          type="text"
                          value={row.item_name}
                          onChange={(e) => updateComboRow(idx, 'item_name', e.target.value)}
                          placeholder="পার্টসের নাম (যেমন: H110 Motherboard)"
                          className="w-full bg-black/30 border border-white/10 p-2 rounded text-xs sm:text-sm text-white focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                      <div className="col-span-6 sm:col-span-2">
                        <input
                          type="text"
                          value={row.serial_no}
                          onChange={(e) => updateComboRow(idx, 'serial_no', e.target.value)}
                          placeholder="সিরিয়াল (ঐচ্ছিক)"
                          className="w-full bg-black/30 border border-white/10 p-2 rounded text-xs sm:text-sm text-white focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                      <div className="col-span-6 sm:col-span-2">
                        <input
                          type="text"
                          value={row.warranty}
                          onChange={(e) => updateComboRow(idx, 'warranty', e.target.value)}
                          placeholder="ওয়ারেন্টি"
                          className="w-full bg-black/30 border border-white/10 p-2 rounded text-xs sm:text-sm text-white focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                      <div className="col-span-4 sm:col-span-1">
                        <input
                          type="number"
                          value={row.qty}
                          onChange={(e) => updateComboRow(idx, 'qty', e.target.value)}
                          placeholder="Qty"
                          className="w-full bg-black/30 border border-white/10 p-2 rounded text-xs sm:text-sm text-white text-center focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                      <div className="col-span-6 sm:col-span-2">
                        <input
                          type="number"
                          value={row.unit_price}
                          onChange={(e) => updateComboRow(idx, 'unit_price', e.target.value)}
                          placeholder="দাম (ঐচ্ছিক)"
                          className="w-full bg-black/30 border border-white/10 p-2 rounded text-xs sm:text-sm text-white focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                      <div className="col-span-2 sm:col-span-1 flex justify-end">
                        {comboItems.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeComboRow(idx)}
                            className="bg-red-600/80 hover:bg-red-600 text-white px-2 py-1.5 rounded text-xs font-bold"
                            title="মুছে ফেলুন"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {comboTotalCost > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10 text-xs sm:text-sm">
                    <span className="text-gray-300">
                      পার্টসগুলোর মোট হিসাব: <strong className="text-emerald-300">৳{comboTotalCost}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setPurchasePrice(String(comboTotalCost))}
                      className="text-blue-300 hover:text-blue-200 underline font-medium"
                    >
                      ক্রয় মূল্যে বসান
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-300 mb-1">
                সাপ্লায়ারের নাম (কার কাছ থেকে মাল কিনছেন)
              </label>
              <input
                type="text"
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
                className="w-full bg-black/20 border border-white/10 p-2.5 rounded-lg focus:outline-none focus:border-blue-500 text-white text-sm sm:text-base"
                placeholder="যেমন: রহমান ট্রেডার্স"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">ওয়ারেন্টি তথ্য</label>
              <input
                type="text"
                value={warrantyInfo}
                onChange={(e) => setWarrantyInfo(e.target.value)}
                className="w-full bg-black/20 border border-white/10 p-2.5 rounded-lg focus:outline-none focus:border-blue-500 text-white text-sm sm:text-base"
                placeholder="যেমন: 1 Year / ওয়ারেন্টি নেই"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">মাল কেনার তারিখ</label>
              <input
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="w-full bg-black/20 border border-white/10 p-2.5 rounded-lg focus:outline-none focus:border-blue-500 text-white text-sm sm:text-base"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">প্রোডাক্টের কন্ডিশন</label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value)}
                className="w-full bg-black/20 border border-white/10 p-2.5 rounded-lg focus:outline-none focus:border-blue-500 text-white text-sm sm:text-base"
              >
                <option className="text-black" value="Used">
                  পুরাতন / ইউজড
                </option>
                <option className="text-black" value="New">
                  নতুন
                </option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">স্টক পরিমাণ</label>
              <input
                type="number"
                value={stockQty}
                onChange={(e) => setStockQty(e.target.value)}
                className="w-full bg-black/20 border border-white/10 p-2.5 rounded-lg focus:outline-none focus:border-blue-500 text-white text-sm sm:text-base"
                required
              />
            </div>

            {entryType !== 'combo' && (
              <>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">ক্রয় মূল্য (৳)</label>
                  <input
                    type="number"
                    value={purchasePrice}
                    onChange={(e) => setPurchasePrice(e.target.value)}
                    className="w-full bg-black/20 border border-white/10 p-2.5 rounded-lg focus:outline-none focus:border-blue-500 text-white text-sm sm:text-base"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">বিক্রয় মূল্য (৳)</label>
                  <input
                    type="number"
                    value={sellPrice}
                    onChange={(e) => setSellPrice(e.target.value)}
                    className="w-full bg-black/20 border border-white/10 p-2.5 rounded-lg focus:outline-none focus:border-blue-500 text-white text-sm sm:text-base"
                  />
                </div>
              </>
            )}

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-300 mb-1">প্রোডাক্টের ছবি (ঐচ্ছিক)</label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => e.target.files && setImageFile(e.target.files[0])}
                className="w-full bg-black/20 border border-white/10 p-2 rounded-lg focus:outline-none focus:border-blue-500 text-white text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className={`w-full mt-6 font-bold py-3 rounded-xl transition ${
              loading
                ? 'bg-gray-600 text-gray-400'
                : 'bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-500/30'
            }`}
          >
            {loading ? 'সেভ হচ্ছে...' : 'স্টকে যোগ করুন'}
          </button>
        </form>
      </div>

      <Footer />

      <style jsx global>{`
        input[type='number']::-webkit-outer-spin-button,
        input[type='number']::-webkit-inner-spin-button {
          -webkit-appearance: none;
          margin: 0;
        }
        input[type='number'] {
          -moz-appearance: textfield;
          appearance: textfield;
        }
      `}</style>
    </div>
  );
}