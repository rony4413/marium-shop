'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '../supabase';
import Footer from '../components/Footer';

const PASS_KEY = 'marium_pos_pass';
const AUTH_KEY = 'marium_pos_auth';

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

  const [serialNo, setSerialNo] = useState('');
  const [productName, setProductName] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [warrantyInfo, setWarrantyInfo] = useState('');
  const [purchaseDate, setPurchaseDate] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [sellPrice, setSellPrice] = useState('');
  const [stockQty, setStockQty] = useState('1');
  const [isSerialBased, setIsSerialBased] = useState(true);
  const [condition, setCondition] = useState('Used');
  const [imageFile, setImageFile] = useState<File | null>(null);

  useEffect(() => {
    const savedPass = localStorage.getItem(PASS_KEY);
    const isLoggedIn = localStorage.getItem(AUTH_KEY) === 'yes';
    setUnlocked(Boolean(savedPass && isLoggedIn));
    setPurchaseDate(getLocalDate());
    setAuthChecked(true);
  }, []);

  const handleAddStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productName || !purchasePrice) {
      alert('প্রোডাক্টের নাম এবং ক্রয় মূল্য দিতে হবে!');
      return;
    }
    if (!supplierName.trim()) {
      alert('কোন সাপ্লায়ারের কাছ থেকে মাল কিনছেন তার নাম দিতে হবে!');
      return;
    }
    if (isSerialBased && !serialNo) {
      alert('সিরিয়াল নম্বর দিতে হবে!');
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
            track_serial: isSerialBased,
            product_condition: condition,
            supplier_name: supplierName.trim(),
            warranty_info: warrantyInfo.trim() || null,
            purchase_date: purchaseDate || null,
          },
        ])
        .select()
        .single();

      if (productError) throw productError;

      if (isSerialBased) {
        const { error: serialError } = await supabase.from('product_serials').insert([
          {
            product_id: productData.id,
            serial_no: serialNo,
            status: 'in_stock',
          },
        ]);

        if (serialError) throw serialError;
      }

      alert('নতুন মাল সফলভাবে স্টকে যোগ হয়েছে!');

      // সাপ্লায়ারের নাম আর তারিখ রেখে দেওয়া হলো, একই সাপ্লায়ারের একাধিক মাল তুলতে সুবিধা হবে
      setWarrantyInfo('');
      setSerialNo('');
      setProductName('');
      setPurchasePrice('');
      setSellPrice('');
      setStockQty('1');
      setImageFile(null);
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
            স্টকে পণ্য যোগ করতে ড্যাশবোর্ড থেকে একবার পাসওয়ার্ড দিয়ে লগইন করুন।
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
      {/* ব্যাকগ্রাউন্ড ছবি */}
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
                    checked={isSerialBased}
                    onChange={() => setIsSerialBased(true)}
                    className="w-4 h-4 text-blue-600"
                  />
                  <span>সিরিয়াল ভিত্তিক</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-gray-200 text-sm sm:text-base">
                  <input
                    type="radio"
                    checked={!isSerialBased}
                    onChange={() => setIsSerialBased(false)}
                    className="w-4 h-4 text-blue-600"
                  />
                  <span>কোয়ান্টিটি ভিত্তিক</span>
                </label>
              </div>
            </div>

            {isSerialBased && (
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-300 mb-1">সিরিয়াল নম্বর</label>
                <input
                  type="text"
                  value={serialNo}
                  onChange={(e) => setSerialNo(e.target.value)}
                  className="w-full bg-black/20 border border-white/10 p-2.5 rounded-lg focus:outline-none focus:border-blue-500 text-white text-sm sm:text-base"
                  placeholder="যেমন: 1236"
                />
              </div>
            )}

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-300 mb-1">প্রোডাক্টের নাম</label>
              <input
                type="text"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                className="w-full bg-black/20 border border-white/10 p-2.5 rounded-lg focus:outline-none focus:border-blue-500 text-white text-sm sm:text-base"
                placeholder="যেমন: Intel Core i5 6th Gen"
                required
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-300 mb-1">
                সাপ্লায়ারের নাম (কার কাছ থেকে মাল কিনছেন)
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
              <label className="block text-sm font-medium text-gray-300 mb-1">ওয়ারেন্টি তথ্য</label>
              <input
                type="text"
                value={warrantyInfo}
                onChange={(e) => setWarrantyInfo(e.target.value)}
                className="w-full bg-black/20 border border-white/10 p-2.5 rounded-lg focus:outline-none focus:border-blue-500 text-white text-sm sm:text-base"
                placeholder="যেমন: 1 Year / ওয়ারেন্টি নেই"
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

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">ক্রয় মূল্য (৳)</label>
              <input
                type="number"
                value={purchasePrice}
                onChange={(e) => setPurchasePrice(e.target.value)}
                className="w-full bg-black/20 border border-white/10 p-2.5 rounded-lg focus:outline-none focus:border-blue-500 text-white text-sm sm:text-base"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">বিক্রয় মূল্য (৳)</label>
              <input
                type="number"
                value={sellPrice}
                onChange={(e) => setSellPrice(e.target.value)}
                className="w-full bg-black/20 border border-white/10 p-2.5 rounded-lg focus:outline-none focus:border-blue-500 text-white text-sm sm:text-base"
              />
            </div>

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

      {/* সংখ্যার ঘরের উপর-নিচ তীর চিহ্ন বন্ধ */}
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