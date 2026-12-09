'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '../../../supabase';

export default function ItemDetails() {
  const params = useParams();
  const router = useRouter();
  const productId = params.id as string;
  
  const [product, setProduct] = useState<any>(null);
  const [serials, setSerials] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (productId) {
      fetchProductAndSerials();
    }
  }, [productId]);

  const fetchProductAndSerials = async () => {
    setLoading(true);

    // ১. প্রোডাক্টের তথ্য আনা
    const { data: productData } = await supabase
      .from('products')
      .select('*')
      .eq('id', productId)
      .single();

    if (productData) setProduct(productData);

    // ২. এই প্রোডাক্টের সব সিরিয়াল নম্বর আনা
    const { data: serialsData } = await supabase
      .from('product_serials')
      .select('*')
      .eq('product_id', productId)
      .order('created_at', { ascending: false });

    if (serialsData) setSerials(serialsData);

    setLoading(false);
  };

  const handleDeleteSerial = async (serialId: number) => {
    if (!confirm("আপনি কি নিশ্চিত এই সিরিয়ালটি ডিলিট করতে চান? এটি স্টক থেকে কমে যাবে।")) return;

    try {
      // ১. সিরিয়ালটি ডিলিট করা
      const { error } = await supabase
        .from('product_serials')
        .delete()
        .eq('id', serialId);

      if (error) throw error;

      // ২. প্রোডাক্টের স্টক ১ কমিয়ে আনা
      if (product) {
        await supabase
          .from('products')
          .update({ stock_qty: product.stock_qty - 1 })
          .eq('id', productId);
      }

      alert("সিরিয়াল সফলভাবে ডিলিট হয়েছে!");
      
      // ডাটা রিফ্রেশ করা
      fetchProductAndSerials();

    } catch (error: any) {
      alert(error.message);
    }
  };

  if (loading) return <div className="p-10 text-center text-white">লোড হচ্ছে...</div>;
  if (!product) return <div className="p-10 text-center text-red-500">প্রোডাক্ট পাওয়া যায়নি!</div>;

  return (
    <div className="min-h-screen p-4 relative text-white">
      {/* ব্যাকগ্রাউন্ড */}
      <div className="fixed inset-0 bg-[#0f172a] z-[-1]"></div>
      
      <div className="max-w-4xl mx-auto relative z-10">
        <div className="flex justify-between items-center mb-6 bg-white/5 backdrop-blur-md p-4 rounded-lg border border-white/10 shadow-lg">
          <div>
            <h1 className="text-2xl font-bold">{product.name} - সিরিয়াল লিস্ট</h1>
            <p className="text-sm text-gray-400">মোট স্টক: {product.stock_qty} টি</p>
          </div>
          <Link href="/items" className="bg-gray-600 text-white px-4 py-2 rounded hover:bg-gray-700 transition">
            ফিরে যান
          </Link>
        </div>

        <div className="bg-white/5 backdrop-blur-md rounded-lg shadow-lg border border-white/10 overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-white/10 border-b border-white/10">
                <th className="p-4 font-semibold">সিরিয়াল নম্বর</th>
                <th className="p-4 font-semibold">স্ট্যাটাস</th>
                <th className="p-4 font-semibold text-center">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody>
              {serials.length === 0 ? (
                <tr>
                  <td colSpan={3} className="p-4 text-center text-gray-400">কোনো সিরিয়াল নম্বর নেই</td>
                </tr>
              ) : (
                serials.map((serial) => (
                  <tr key={serial.id} className="border-b border-white/10 hover:bg-white/5">
                    <td className="p-4 font-mono text-blue-300">{serial.serial_no}</td>
                    <td className="p-4">
                      <span className={`px-2 py-1 rounded text-xs font-bold ${serial.status === 'in_stock' ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
                        {serial.status === 'in_stock' ? 'স্টকে আছে' : 'বিক্রি হয়েছে'}
                      </span>
                    </td>
                    <td className="p-4 text-center">
                      <button 
                        onClick={() => handleDeleteSerial(serial.id)}
                        className="bg-red-500/20 text-red-400 px-3 py-1 rounded border border-red-500/30 hover:bg-red-500/40 transition text-sm"
                      >
                        Delete
                      </button>
                    </td>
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