'use client';

import { useState } from 'react';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { supabase } from './supabase';

export default function Home() {
  const [scanResult, setScanResult] = useState<string | null>(null);
  const [productInfo, setProductInfo] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const startScanner = () => {
    // এখানে facingMode: "environment" দিলে এটি সরাসরি পেছনের ক্যামেরা ধরবে
    const scanner = new Html5QrcodeScanner(
      "reader",
      { 
        fps: 10, 
        qrbox: { width: 250, height: 250 },
        facingMode: "environment" 
      },
      /* verbose= */ false
    );

    scanner.render(
      async (decodedText) => {
        scanner.clear();
        setScanResult(decodedText);
        setLoading(true);

        // ডাটাবেস থেকে স্ক্যান করা সিরিয়াল নম্বরটি খোঁজা
        const { data, error } = await supabase
          .from('product_serials')
          .select(`
            id, serial_no, status,
            products ( name, brand, sell_price, purchase_price )
          `)
          .eq('serial_no', decodedText)
          .single();

        if (data) {
          setProductInfo(data);
        } else {
          setProductInfo({ error: 'এই সিরিয়াল নম্বরের কোনো প্রোডাক্ট ডাটাবেসে নেই!' });
        }
        setLoading(false);
      },
      (error) => {
        // console.warn(error);
      }
    );
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-4 bg-gray-50">
      <div className="bg-white p-8 rounded-lg shadow-md w-full max-w-md">
        <h1 className="text-2xl font-bold mb-4 text-center text-gray-800">
          Marium Computer Shop
        </h1>
        
        <button
          onClick={startScanner}
          className="w-full bg-blue-600 text-white py-2 px-4 rounded hover:bg-blue-700 transition duration-200 mb-4"
        >
          Start Camera Scanner
        </button>

        <div id="reader" className="w-full mb-4"></div>

        {scanResult && (
          <div className="p-4 bg-green-100 border border-green-400 text-green-700 rounded mb-4">
            <p className="font-semibold">Scanned Code:</p>
            <p>{scanResult}</p>
          </div>
        )}

        {loading && (
          <p className="text-center text-blue-600">খোঁজা হচ্ছে...</p>
        )}

        {productInfo && (
          <div className={`p-4 rounded border ${productInfo.error ? 'bg-red-100 border-red-400 text-red-700' : 'bg-blue-100 border-blue-400 text-blue-800'}`}>
            {productInfo.error ? (
              <p>{productInfo.error}</p>
            ) : (
              <>
                <h2 className="font-bold text-lg mb-2">প্রোডাক্টের তথ্য:</h2>
                <p><strong>নাম:</strong> {productInfo.products.name}</p>
                <p><strong>ব্র্যান্ড:</strong> {productInfo.products.brand || 'N/A'}</p>
                <p><strong>বিক্রয় মূল্য:</strong> ৳ {productInfo.products.sell_price}</p>
                <p><strong>স্ট্যাটাস:</strong> {productInfo.status === 'in_stock' ? 'স্টকে আছে' : 'বিক্রি হয়ে গেছে'}</p>
              </>
            )}
          </div>
        )}
      </div>
    </main>
  );
}