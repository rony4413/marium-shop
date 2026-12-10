'use client';

import { useState } from 'react';
import Link from 'next/link';
import { supabase } from '../supabase';

export default function StockIn() {
  const [loading, setLoading] = useState(false);
  
  const [serialNo, setSerialNo] = useState('');
  const [productName, setProductName] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [sellPrice, setSellPrice] = useState('');
  const [stockQty, setStockQty] = useState('1');
  const [isSerialBased, setIsSerialBased] = useState(true);
  const [condition, setCondition] = useState('Used');
  const [imageFile, setImageFile] = useState<File | null>(null);

  const handleAddStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productName || !purchasePrice) {
      alert("প্রোডাক্টের নাম এবং ক্রয় মূল্য দিতে হবে!");
      return;
    }
    if (isSerialBased && !serialNo) {
      alert("সিরিয়াল নম্বর দিতে হবে!");
      return;
    }

    setLoading(true);

    try {
      const { data: productData, error: productError } = await supabase
        .from('products')
        .insert([{
          name: productName,
          category_id: 1,
          purchase_price: Number(purchasePrice),
          sell_price: Number(sellPrice) || 0,
          stock_qty: Number(stockQty),
          track_serial: isSerialBased,
          product_condition: condition
        }])
        .select()
        .single();

      if (productError) throw productError;

      if (isSerialBased) {
        const { error: serialError } = await supabase
          .from('product_serials')
          .insert([{
            product_id: productData.id,
            serial_no: serialNo,
            status: 'in_stock'
          }]);

        if (serialError) throw serialError;
      }

      alert("নতুন মাল সফলভাবে স্টকে যোগ হয়েছে!");
      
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

  return (
    <div className="min-h-screen p-4 relative text-white flex flex-col">
      {/* ব্যাকগ্রাউন্ড ছবি */}
      <div 
        className="fixed inset-0 z-[-1]" 
        style={{
          backgroundImage: "url('/bg-banner.jpg')",
          backgroundSize: "cover",
          backgroundPosition: "center",
          opacity: 0.15
        }}
      ></div>
      
      <div className="max-w-3xl mx-auto relative z-10 w-full flex-grow">
        <div className="flex justify-between items-center mb-6 bg-white/5 backdrop-blur-md p-4 rounded-lg border border-white/10 shadow-lg">
          <h1 className="text-2xl font-bold">নতুন মাল স্টকে যোগ করুন</h1>
          <Link href="/dashboard" className="bg-gray-600 text-white px-4 py-2 rounded hover:bg-gray-700 transition">
            ড্যাশবোর্ডে ফিরুন
          </Link>
        </div>

        <form onSubmit={handleAddStock} className="bg-white/5 backdrop-blur-md p-6 rounded-lg border border-white/10 shadow-lg">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-300 mb-2">প্রোডাক্টের ধরন</label>
              <div className="flex gap-6">
                <label className="flex items-center gap-2 cursor-pointer text-gray-200">
                  <input type="radio" checked={isSerialBased} onChange={() => setIsSerialBased(true)} className="w-4 h-4 text-blue-600" />
                  <span>সিরিয়াল ভিত্তিক</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-gray-200">
                  <input type="radio" checked={!isSerialBased} onChange={() => setIsSerialBased(false)} className="w-4 h-4 text-blue-600" />
                  <span>কোয়ান্টিটি ভিত্তিক</span>
                </label>
              </div>
            </div>

            {isSerialBased && (
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-300 mb-1">সিরিয়াল নম্বর</label>
                <input type="text" value={serialNo} onChange={(e) => setSerialNo(e.target.value)} className="w-full bg-black/20 border border-white/10 p-2 rounded-lg focus:outline-none focus:border-blue-500 text-white" placeholder="যেমন: 1236" />
              </div>
            )}

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-300 mb-1">প্রোডাক্টের নাম</label>
              <input type="text" value={productName} onChange={(e) => setProductName(e.target.value)} className="w-full bg-black/20 border border-white/10 p-2 rounded-lg focus:outline-none focus:border-blue-500 text-white" placeholder="যেমন: Intel Core i5 6th Gen" required />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">প্রোডাক্টের কন্ডিশন</label>
              <select value={condition} onChange={(e) => setCondition(e.target.value)} className="w-full bg-black/20 border border-white/10 p-2 rounded-lg focus:outline-none focus:border-blue-500 text-white">
                <option className="text-black" value="Used">পুরাতন / ইউজড</option>
                <option className="text-black" value="New">নতুন</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">স্টক পরিমাণ</label>
              <input type="number" value={stockQty} onChange={(e) => setStockQty(e.target.value)} className="w-full bg-black/20 border border-white/10 p-2 rounded-lg focus:outline-none focus:border-blue-500 text-white" required />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">ক্রয় মূল্য (৳)</label>
              <input type="number" value={purchasePrice} onChange={(e) => setPurchasePrice(e.target.value)} className="w-full bg-black/20 border border-white/10 p-2 rounded-lg focus:outline-none focus:border-blue-500 text-white" required />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">বিক্রয় মূল্য (৳)</label>
              <input type="number" value={sellPrice} onChange={(e) => setSellPrice(e.target.value)} className="w-full bg-black/20 border border-white/10 p-2 rounded-lg focus:outline-none focus:border-blue-500 text-white" />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-300 mb-1">প্রোডাক্টের ছবি (ঐচ্ছিক)</label>
              <input type="file" accept="image/*" onChange={(e) => e.target.files && setImageFile(e.target.files[0])} className="w-full bg-black/20 border border-white/10 p-2 rounded-lg focus:outline-none focus:border-blue-500 text-white" />
            </div>
          </div>

          <button type="submit" disabled={loading} className={`w-full mt-6 font-bold py-3 rounded-xl transition ${loading ? 'bg-gray-600 text-gray-400' : 'bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-500/30'}`}>
            {loading ? 'সেভ হচ্ছে...' : 'স্টকে যোগ করুন'}
          </button>
        </form>
      </div>

      {/* ফুটার এখানে যোগ করা হলো */}
      <footer className="mt-auto py-4 flex items-center justify-between w-full px-4 mt-8 bg-black/40 backdrop-blur-md border-t border-white/10 rounded-lg relative z-10">
        <div className="footer-line"></div>
        <p className="footer-rgb-text text-center px-4">Marium Computer hamar dokan 🥺</p>
        <div className="footer-line"></div>
      </footer>

    </div>
  );
}