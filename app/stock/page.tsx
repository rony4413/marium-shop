'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '../supabase';

export default function StockIn() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  
  const [serialNo, setSerialNo] = useState('');
  const [productName, setProductName] = useState('');
  const [category, setCategory] = useState('Processor');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [sellPrice, setSellPrice] = useState('');
  const [stockQty, setStockQty] = useState('1');
  const [isSerialBased, setIsSerialBased] = useState(true);
  const [condition, setCondition] = useState('Used');

  // ছবি তোলার জন্য (ভবিষ্যতে কাজ করবে)
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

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
      let imageUrl = null;

      // ১. ছবি থাকলে Supabase Storage-এ আপলোড করা (আপাতত ফাঁকা রাখছি, পরের ধাপে দেখব)
      if (imageFile) {
        // এখানে পরে ছবি আপলোডের কোড বসবে
      }

      // ২. প্রোডাক্ট টেবিলে ডাটা ঢোকানো
      const { data: productData, error: productError } = await supabase
        .from('products')
        .insert([{
          name: productName,
          category_id: 1, // আপাতত ডিফল্ট ক্যাটাগরি
          purchase_price: Number(purchasePrice),
          sell_price: Number(sellPrice) || 0,
          stock_qty: isSerialBased ? Number(stockQty) : Number(stockQty),
          track_serial: isSerialBased,
          product_condition: condition
        }])
        .select()
        .single();

      if (productError) throw productError;

      // ৩. সিরিয়াল ট্র্যাকিং থাকলে সিরিয়াল টেবিলে ডাটা ঢোকানো
      if (isSerialBased) {
        const { error: serialError } = await supabase
          .from('product_serials')
          .insert([{
            product_id: productData.id,
            serial_no: serialNo,
            status: 'in_stock',
            image_url: imageUrl
          }]);

        if (serialError) throw serialError;
      }

      alert("নতুন মাল সফলভাবে স্টকে যোগ হয়েছে!");
      
      // ফর্ম রিসেট
      setSerialNo('');
      setProductName('');
      setPurchasePrice('');
      setSellPrice('');
      setStockQty('1');
      setImageFile(null);
      setImagePreview(null);

    } catch (error: any) {
      alert(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 p-4">
      <div className="max-w-3xl mx-auto">
        <div className="flex justify-between items-center mb-6 bg-white p-4 rounded-lg shadow">
          <h1 className="text-2xl font-bold text-gray-800">নতুন মাল স্টকে যোগ করুন</h1>
          <Link href="/dashboard" className="bg-gray-800 text-white px-4 py-2 rounded hover:bg-gray-700">
            ড্যাশবোর্ডে ফিরুন
          </Link>
        </div>

        <form onSubmit={handleAddStock} className="bg-white p-6 rounded-lg shadow">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            
            {/* প্রোডাক্টের ধরন */}
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">প্রোডাক্টের ধরন</label>
              <div className="flex gap-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="radio" checked={isSerialBased} onChange={() => setIsSerialBased(true)} />
                  <span>সিরিয়াল ভিত্তিক (প্রসেসর, মাদারবোর্ড)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="radio" checked={!isSerialBased} onChange={() => setIsSerialBased(false)} />
                  <span>কোয়ান্টিটি ভিত্তিক (কিবোর্ড, মাউস)</span>
                </label>
              </div>
            </div>

            {/* সিরিয়াল নম্বর (যদি সিরিয়াল ভিত্তিক হয়) */}
            {isSerialBased && (
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">সিরিয়াল নম্বর</label>
                <input type="text" value={serialNo} onChange={(e) => setSerialNo(e.target.value)} className="w-full border p-2 rounded focus:outline-blue-500" placeholder="যেমন: 1236 (প্রথম ৩টি ও শেষ ১টি ডিজিট)" />
              </div>
            )}

            {/* প্রোডাক্টের নাম */}
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">প্রোডাক্টের নাম</label>
              <input type="text" value={productName} onChange={(e) => setProductName(e.target.value)} className="w-full border p-2 rounded focus:outline-blue-500" placeholder="যেমন: Intel Core i5 6th Gen" required />
            </div>

            {/* কন্ডিশন */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">প্রোডাক্টের কন্ডিশন</label>
              <select value={condition} onChange={(e) => setCondition(e.target.value)} className="w-full border p-2 rounded">
                <option value="Used">পুরাতন / ইউজড</option>
                <option value="New">নতুন</option>
              </select>
            </div>

            {/* স্টক পরিমাণ */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">স্টক পরিমাণ</label>
              <input type="number" value={stockQty} onChange={(e) => setStockQty(e.target.value)} className="w-full border p-2 rounded focus:outline-blue-500" required />
            </div>

            {/* ক্রয় মূল্য */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">ক্রয় মূল্য (৳)</label>
              <input type="number" value={purchasePrice} onChange={(e) => setPurchasePrice(e.target.value)} className="w-full border p-2 rounded focus:outline-blue-500" required />
            </div>

            {/* বিক্রয় মূল্য */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">বিক্রয় মূল্য (৳)</label>
              <input type="number" value={sellPrice} onChange={(e) => setSellPrice(e.target.value)} className="w-full border p-2 rounded focus:outline-blue-500" />
            </div>

            {/* ছবি তোলা */}
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">প্রোডাক্টের ছবি (ঐচ্ছিক)</label>
              <input type="file" accept="image/*" onChange={handleImageChange} className="w-full border p-2 rounded" />
              {imagePreview && (
                <div className="mt-2 w-32 h-32 relative">
                  <img src={imagePreview} alt="Preview" className="w-full h-full object-cover rounded border" />
                </div>
              )}
            </div>
          </div>

          <button type="submit" disabled={loading} className={`w-full mt-6 font-bold py-3 rounded transition ${loading ? 'bg-gray-400' : 'bg-blue-600 hover:bg-blue-700 text-white'}`}>
            {loading ? 'সেভ হচ্ছে...' : 'স্টকে যোগ করুন'}
          </button>
        </form>

        {/* নেভিগেশন লিংক */}
        <div className="mt-4 text-center">
          <Link href="/dashboard" className="text-blue-600 hover:underline">ড্যাশবোর্ডে ফিরে যান</Link>
        </div>
      </div>
    </div>
  );
}