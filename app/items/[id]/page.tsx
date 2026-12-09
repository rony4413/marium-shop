'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { supabase } from '../../supabase';

export default function TotalItems() {
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    fetchProducts();
  }, []);

  const fetchProducts = async () => {
    const { data } = await supabase.from('products').select('*').order('name');
    if (data) setProducts(data);
    setLoading(false);
  };

  const filteredProducts = products.filter(p => 
    p.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const totalStock = products.reduce((sum, p) => sum + (p.stock_qty || 0), 0);

  return (
    <div className="min-h-screen p-4 relative text-white">
      <div className="fixed inset-0 bg-[#0f172a] z-[-1]"></div>
      
      <div className="max-w-6xl mx-auto relative z-10">
        <div className="flex justify-between items-center mb-6 bg-white/5 backdrop-blur-md p-4 rounded-lg border border-white/10 shadow-lg">
          <div>
            <h1 className="text-2xl font-bold">মোট আইটেম: {totalStock} টি</h1>
            <p className="text-sm text-gray-400">স্টকে থাকা সব পণ্যের তালিকা</p>
          </div>
          <Link href="/dashboard" className="bg-gray-600 text-white px-4 py-2 rounded hover:bg-gray-700 transition">
            ড্যাশবোর্ডে ফিরুন
          </Link>
        </div>

        <div className="mb-4">
          <input 
            type="text" 
            placeholder="পণ্যের নাম লিখুন..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-black/20 border border-white/10 rounded-lg py-2 px-4 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="bg-white/5 backdrop-blur-md rounded-lg shadow-lg border border-white/10 overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-white/10 border-b border-white/10">
                <th className="p-4 font-semibold">পণ্যের নাম</th>
                <th className="p-4 font-semibold">স্টক</th>
                <th className="p-4 font-semibold">ক্রয় মূল্য</th>
                <th className="p-4 font-semibold">বিক্রয় মূল্য</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={4} className="p-4 text-center">লোড হচ্ছে...</td></tr>
              ) : filteredProducts.length === 0 ? (
                <tr><td colSpan={4} className="p-4 text-center">কোনো পণ্য পাওয়া যায়নি</td></tr>
              ) : (
                filteredProducts.map((product) => (
                  <tr key={product.id} className="border-b border-white/10 hover:bg-white/5 transition">
                    <td className="p-4">
                      {/* এখানে লিংক যুক্ত করা হলো */}
                      <Link href={`/items/${product.id}`} className="text-blue-400 hover:text-blue-300 hover:underline font-bold">
                        {product.name}
                      </Link>
                    </td>
                    <td className="p-4">
                      <span className={`px-2 py-1 rounded text-xs font-bold ${product.stock_qty > 0 ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
                        {product.stock_qty > 0 ? `${product.stock_qty} টি` : 'স্টক আউট'}
                      </span>
                    </td>
                    <td className="p-4 text-gray-300">৳ {product.purchase_price}</td>
                    <td className="p-4 text-blue-400">৳ {product.sell_price}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}