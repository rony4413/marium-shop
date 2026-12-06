'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Html5QrcodeScanner } from 'html5-qrcode';

export default function Dashboard() {
  const [showScanner, setShowScanner] = useState(false);
  
  // ফর্মের স্টেট
  const [serialNo, setSerialNo] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [sellPrice, setSellPrice] = useState('');
  const [paidAmount, setPaidAmount] = useState('');
  const [dueDate, setDueDate] = useState('');

  const startScanner = () => {
    setShowScanner(true);
    const scanner = new Html5QrcodeScanner(
      "reader",
      { fps: 10, qrbox: { width: 250, height: 250 }, facingMode: "environment" },
      false
    );

    scanner.render(
      (decodedText) => {
        setSerialNo(decodedText);
        setShowScanner(false);
        scanner.clear();
      },
      (error) => {}
    );
  };

  return (
    <div className="min-h-screen bg-gray-100 p-4">
      <div className="max-w-4xl mx-auto">
        {/* হেডার */}
        <div className="flex justify-between items-center mb-6 bg-white p-4 rounded-lg shadow">
          <h1 className="text-2xl font-bold text-gray-800">ড্যাশবোর্ড</h1>
          <Link href="/" className="bg-gray-800 text-white px-4 py-2 rounded hover:bg-gray-700">
            হোমে ফিরুন
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          {/* স্টক ওভারভিউ */}
          <div className="bg-white p-4 rounded-lg shadow border-l-4 border-blue-500">
            <h3 className="text-gray-500 text-sm">মোট স্টক</h3>
            <p className="text-2xl font-bold text-gray-800">০ আইটেম</p>
          </div>
          {/* প্রফিট ওভারভিউ */}
          <div className="bg-white p-4 rounded-lg shadow border-l-4 border-green-500">
            <h3 className="text-gray-500 text-sm">আজকের প্রফিট</h3>
            <p className="text-2xl font-bold text-gray-800">৳ ০</p>
          </div>
          {/* বাকি ওভারভিউ */}
          <div className="bg-white p-4 rounded-lg shadow border-l-4 border-red-500">
            <h3 className="text-gray-500 text-sm">মোট বাকি</h3>
            <p className="text-2xl font-bold text-gray-800">৳ ০</p>
          </div>
        </div>

        {/* সেল ফর্ম */}
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-xl font-bold mb-4 text-gray-800 border-b pb-2">নতুন বিক্রয় (New Sale)</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            
            {/* সিরিয়াল নম্বর স্ক্যান/টাইপ */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">সিরিয়াল নম্বর</label>
              <div className="flex gap-2">
                <input 
                  type="text" 
                  value={serialNo}
                  onChange={(e) => setSerialNo(e.target.value)}
                  className="w-full border p-2 rounded focus:outline-blue-500" 
                  placeholder="যেমন: MSI-12345"
                />
                <button 
                  onClick={startScanner}
                  className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 whitespace-nowrap"
                >
                  স্ক্যান করুন
                </button>
              </div>
            </div>

            {/* কাস্টমার নাম */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">কাস্টমারের নাম</label>
              <input 
                type="text" 
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full border p-2 rounded focus:outline-blue-500" 
                placeholder="কাস্টমারের নাম লিখুন"
              />
            </div>

            {/* বিক্রয় মূল্য */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">বিক্রয় মূল্য (৳)</label>
              <input 
                type="number" 
                value={sellPrice}
                onChange={(e) => setSellPrice(e.target.value)}
                className="w-full border p-2 rounded focus:outline-blue-500" 
                placeholder="টাকার পরিমাণ"
              />
            </div>

            {/* জমা টাকা */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">জমা টাকা (৳)</label>
              <input 
                type="number" 
                value={paidAmount}
                onChange={(e) => setPaidAmount(e.target.value)}
                className="w-full border p-2 rounded focus:outline-blue-500" 
                placeholder="কাস্টমার কত টাকা দিলো"
              />
            </div>

            {/* বাকির তারিখ */}
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">বাকি পরিশোধের তারিখ (যদি থাকে)</label>
              <input 
                type="date" 
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full border p-2 rounded focus:outline-blue-500" 
              />
            </div>
          </div>

          <button className="w-full mt-6 bg-green-600 text-white font-bold py-3 rounded hover:bg-green-700 transition">
            বিক্রয় সম্পন্ন করুন
          </button>
        </div>

        {/* স্ক্যানার মডাল (যখন স্ক্যান বাটনে ক্লিক করা হবে) */}
        {showScanner && (
          <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center p-4 z-50">
            <div className="bg-white p-4 rounded-lg w-full max-w-md">
              <h3 className="text-lg font-bold mb-4 text-center">সিরিয়াল নম্বর স্ক্যান করুন</h3>
              <div id="reader" className="w-full"></div>
              <button 
                onClick={() => setShowScanner(false)}
                className="w-full mt-4 bg-red-500 text-white py-2 rounded hover:bg-red-600"
              >
                বাতিল করুন
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}