'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { supabase } from '../supabase';

export default function Dashboard() {
  const router = useRouter();
  const [showScanner, setShowScanner] = useState(false);
  const [loading, setLoading] = useState(false);
  
  // ড্যাশবোর্ড সামারি
  const [totalStock, setTotalStock] = useState(0);
  const [todayProfit, setTodayProfit] = useState(0);
  const [totalDue, setTotalDue] = useState(0);

  // সার্চ স্টেট
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);

  // সেল ফর্ম স্টেট
  const [serialNo, setSerialNo] = useState('');
  const [productName, setProductName] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [showPurchasePrice, setShowPurchasePrice] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [sellPrice, setSellPrice] = useState('');
  const [discount, setDiscount] = useState('0'); // নতুন ডিসকাউন্ট স্টেট
  const [paidAmount, setPaidAmount] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [showDueDate, setShowDueDate] = useState(false);
  const [warranty, setWarranty] = useState(''); 
  const [paymentMethod, setPaymentMethod] = useState('ক্যাশ');

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    const { data: stockData } = await supabase.from('products').select('stock_qty');
    if (stockData) {
      const total = stockData.reduce((sum, item) => sum + (item.stock_qty || 0), 0);
      setTotalStock(total);
    }

    const today = new Date().toISOString().split('T')[0];
    const { data: salesData } = await supabase.from('sales').select('total_amount, total_cost').eq('sale_date', today);
    if (salesData) {
      const profit = salesData.reduce((sum, sale) => sum + (sale.total_amount - sale.total_cost), 0);
      setTodayProfit(profit);
    }

    const { data: dueData } = await supabase.from('sales').select('due_amount');
    if (dueData) {
      const due = dueData.reduce((sum, sale) => sum + (sale.due_amount || 0), 0);
      setTotalDue(due);
    }
  };

  const handleSearch = async (query: string) => {
    setSearchQuery(query);
    if (query.length < 2) {
      setSearchResults([]);
      return;
    }

    const { data: serials } = await supabase
      .from('product_serials')
      .select(`
        id, serial_no, status,
        products ( name, sell_price, purchase_price )
      `)
      .ilike('serial_no', `%${query}%`)
      .limit(5);

    const { data: products } = await supabase
      .from('products')
      .select(`
        id, name, sell_price, purchase_price,
        product_serials ( serial_no, status )
      `)
      .ilike('name', `%${query}%`)
      .limit(5);

    const combinedResults: any[] = [];
    
    if (serials) {
      serials.forEach(s => {
        combinedResults.push({
          type: 'serial',
          serial_no: s.serial_no,
          status: s.status,
          name: (s.products as any).name,
          sell_price: (s.products as any).sell_price,
          purchase_price: (s.products as any).purchase_price
        });
      });
    }

    if (products) {
      products.forEach(p => {
        p.product_serials.forEach((s: any) => {
          if (!combinedResults.find(r => r.serial_no === s.serial_no)) {
            combinedResults.push({
              type: 'product',
              serial_no: s.serial_no,
              status: s.status,
              name: p.name,
              sell_price: p.sell_price,
              purchase_price: p.purchase_price
            });
          }
        });
      });
    }

    setSearchResults(combinedResults);
  };

  const selectProduct = (result: any) => {
    setSerialNo(result.serial_no);
    setProductName(result.name);
    setPurchasePrice(result.purchase_price.toString());
    setSellPrice(result.sell_price.toString()); // ডিফল্ট বিক্রয় মূল্য বসে যাবে
    setSearchQuery('');
    setSearchResults([]);
  };

  const startScanner = () => {
    setShowScanner(true);
    const scanner = new Html5QrcodeScanner("reader", { fps: 10, qrbox: { width: 250, height: 250 } }, false);
    scanner.render(
      (decodedText) => {
        setSerialNo(decodedText);
        handleSearch(decodedText);
        setShowScanner(false);
        scanner.clear();
      }, (error) => {}
    );
  };

  const handleSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!serialNo || !sellPrice) return alert("সিরিয়াল নম্বর এবং বিক্রয় মূল্য দিতে হবে!");
    setLoading(true);

    try {
      const { data: serialData, error: sErr } = await supabase.from('product_serials').select('id, product_id, status, products(purchase_price)').eq('serial_no', serialNo).single();
      if (sErr || !serialData) throw new Error("প্রোডাক্ট পাওয়া যায়নি!");
      if (serialData.status === 'sold') throw new Error("প্রোডাক্টটি বিক্রি হয়ে গেছে!");

      const productId = serialData.product_id;
      const serialId = serialData.id;
      const actualPurchasePrice = (serialData.products as any)?.purchase_price || 0;
      
      // ডিসকাউন্ট হিসাব
      const originalPrice = Number(sellPrice);
      const discountAmount = Number(discount) || 0;
      const finalAmount = originalPrice - discountAmount; // মোট বিল
      
      const paid = Number(paidAmount) || 0;
      const due = finalAmount - paid;

      let customerId = null;
      if (customerName.trim() !== '') {
        const { data: cData } = await supabase.from('customers').insert([{ name: customerName, phone: customerPhone }]).select().single();
        if (cData) customerId = cData.id;
      }

      const today = new Date().toISOString().split('T')[0];
      const { data: saleData, error: saleError } = await supabase.from('sales').insert([{
        customer_id: customerId,
        sale_date: today,
        total_amount: finalAmount, // ডিসকাউন্ট বাদ দিয়ে মোট বিল
        total_cost: actualPurchasePrice,
        paid_amount: paid,
        due_amount: due,
        due_date: showDueDate ? dueDate : null
      }]).select().single();

      if (saleError) throw saleError;

      await supabase.from('sale_items').insert([{
        sale_id: saleData.id,
        product_id: productId,
        serial_id: serialId,
        qty: 1,
        unit_price: originalPrice, // মেমোতে অরিজিনাল দাম দেখাবে
        unit_cost: actualPurchasePrice
      }]);

      await supabase.from('product_serials').update({ status: 'sold', sale_id: saleData.id }).eq('id', serialId);
      
      const { data: product } = await supabase.from('products').select('stock_qty').eq('id', productId).single();
      if (product) {
        await supabase.from('products').update({ stock_qty: product.stock_qty - 1 }).eq('id', productId);
      }

      alert("বিক্রয় সফলভাবে সম্পন্ন হয়েছে!");
      localStorage.setItem('warranty', warranty);
      localStorage.setItem('discount', discount.toString()); // মেমোর জন্য ডিসকাউন্ট সেভ

      fetchDashboardData();
      router.push('/receipt');

    } catch (error: any) {
      alert(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 p-4">
      <div className="max-w-4xl mx-auto">
        <div className="flex justify-between items-center mb-6 bg-white p-4 rounded-lg shadow">
          <h1 className="text-2xl font-bold text-gray-800">ড্যাশবোর্ড</h1>
          <Link href="/" className="bg-gray-800 text-white px-4 py-2 rounded hover:bg-gray-700">হোমে ফিরুন</Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="bg-white p-4 rounded-lg shadow border-l-4 border-blue-500">
            <h3 className="text-gray-500 text-sm">মোট স্টক</h3>
            <p className="text-2xl font-bold text-gray-800">{totalStock} আইটেম</p>
          </div>
          <div className="bg-white p-4 rounded-lg shadow border-l-4 border-green-500">
            <h3 className="text-gray-500 text-sm">আজকের প্রফিট</h3>
            <p className="text-2xl font-bold text-gray-800">৳ {todayProfit}</p>
          </div>
          <div className="bg-white p-4 rounded-lg shadow border-l-4 border-red-500">
            <h3 className="text-gray-500 text-sm">মোট বাকি</h3>
            <p className="text-2xl font-bold text-gray-800">৳ {totalDue}</p>
          </div>
        </div>

        <div className="bg-white p-4 rounded-lg shadow mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">প্রোডাক্ট সার্চ (নাম বা সিরিয়াল নম্বর)</label>
          <div className="relative">
            <input 
              type="text" 
              value={searchQuery}
              onChange={(e) => handleSearch(e.target.value)}
              className="w-full border p-2 rounded focus:outline-blue-500" 
              placeholder="যেমন: Asus অথবা ASUS-H110-01" 
            />
            {searchResults.length > 0 && (
              <div className="absolute top-full left-0 right-0 bg-white border mt-1 rounded shadow-lg max-h-60 overflow-y-auto z-10">
                {searchResults.map((res, index) => (
                  <div 
                    key={index} 
                    onClick={() => selectProduct(res)}
                    className="p-3 border-b hover:bg-blue-50 cursor-pointer flex justify-between items-center"
                  >
                    <div>
                      <p className="font-semibold">{res.name}</p>
                      <p className="text-xs text-gray-500">সিরিয়াল: {res.serial_no}</p>
                    </div>
                    <span className={`text-xs px-2 py-1 rounded ${res.status === 'in_stock' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                      {res.status === 'in_stock' ? 'স্টকে আছে' : 'বিক্রি হয়েছে'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <form onSubmit={handleSale} className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-xl font-bold mb-4 text-gray-800 border-b pb-2">নতুন বিক্রয় (New Sale)</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">সিরিয়াল নম্বর</label>
              <div className="flex gap-2">
                <input type="text" value={serialNo} onChange={(e) => {setSerialNo(e.target.value); handleSearch(e.target.value);}} className="w-full border p-2 rounded focus:outline-blue-500" placeholder="যেমন: ASUS-H110-01" />
                <button type="button" onClick={startScanner} className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700">স্ক্যান</button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">প্রোডাক্টের নাম</label>
              <input type="text" value={productName} readOnly className="w-full border p-2 rounded bg-gray-100" placeholder="সিরিয়াল দিলে নাম আসবে" />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">ক্রয় মূল্য (৳)</label>
              <div className="relative flex items-center">
                <input type="text" value={showPurchasePrice ? purchasePrice : (purchasePrice ? '*****' : '')} readOnly className="w-full border p-2 pr-10 rounded bg-gray-100" placeholder="ক্রয় মূল্য" />
                <button type="button" onClick={() => setShowPurchasePrice(!showPurchasePrice)} className="absolute right-2 text-gray-500 hover:text-gray-800">
                  {showPurchasePrice ? (
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
                  ) : (
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/></svg>
                  )}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">বিক্রয় মূল্য (৳)</label>
              <input type="number" value={sellPrice} onChange={(e) => setSellPrice(e.target.value)} className="w-full border p-2 rounded" required placeholder="টাকার পরিমাণ" />
            </div>

            {/* ডিসকাউন্ট ইনপুট */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">ডিসকাউন্ট (৳)</label>
              <input type="number" value={discount} onChange={(e) => setDiscount(e.target.value)} className="w-full border p-2 rounded focus:outline-red-500" placeholder="ছাড়ের পরিমাণ" />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">রনি ভাই, কাস্টমারের নাম কি?</label>
              <input type="text" value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="w-full border p-2 rounded" placeholder="কাস্টমারের নাম লিখুন..." />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">মোবাইল নম্বর</label>
              <input type="text" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} className="w-full border p-2 rounded" placeholder="মোবাইল নম্বর..." />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">রনি ভাই, কাস্টমার কত টাকা দিলো আপনাকে?</label>
              <input type="number" value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)} className="w-full border p-2 rounded" placeholder="টাকার পরিমাণ..." />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">পেমেন্ট মেথড</label>
              <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="w-full border p-2 rounded">
                <option value="ক্যাশ">ক্যাশ</option>
                <option value="বিকাশ">বিকাশ</option>
                <option value="নগদ">নগদ</option>
                <option value="ব্যাংক">ব্যাংক</option>
              </select>
              <p className="text-xs text-gray-500 mt-1">(রনি ভাই কিসে পেমেন্ট করেছে? একটু যদি বলতেন তাহলে হিসাবে সুবিধা হতো)</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">ওয়ারেন্টি</label>
              <input type="text" value={warranty} onChange={(e) => setWarranty(e.target.value)} className="w-full border p-2 rounded" placeholder="যেমন: 1 Year" />
            </div>

            <div className="md:col-span-2 mt-2">
              <button type="button" onClick={() => setShowDueDate(!showDueDate)} className="w-full text-left bg-gray-50 hover:bg-gray-100 p-2 rounded border flex justify-between items-center">
                <span className="text-sm font-medium text-gray-700">বাকি পরিশোধের তারিখ (যদি থাকে)</span>
                <span className="text-blue-600 text-sm">{showDueDate ? 'লুকান' : '+ যোগ করুন'}</span>
              </button>
              
              {showDueDate && (
                <div className="mt-2">
                  <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="w-full border p-2 rounded" />
                </div>
              )}
            </div>
          </div>

          {/* লাইভ মোট হিসাব */}
          <div className="mt-4 p-4 bg-blue-50 rounded border border-blue-200">
             <div className="flex justify-between text-sm mb-1">
                <span>বিক্রয় মূল্য:</span>
                <span>৳ {sellPrice || 0}</span>
             </div>
             <div className="flex justify-between text-sm mb-1 text-red-600">
                <span>ডিসকাউন্ট:</span>
                <span>- ৳ {discount || 0}</span>
             </div>
             <div className="flex justify-between font-bold text-lg border-t border-blue-300 pt-2 mt-2">
                <span>সর্বমোট:</span>
                <span>৳ {(Number(sellPrice) || 0) - (Number(discount) || 0)}</span>
             </div>
          </div>

          <button type="submit" disabled={loading} className={`w-full mt-6 font-bold py-3 rounded transition ${loading ? 'bg-gray-400' : 'bg-green-600 hover:bg-green-700 text-white'}`}>
            {loading ? 'প্রসেস হচ্ছে...' : 'বিক্রয় সম্পন্ন করুন'}
          </button>
        </form>

        {showScanner && (
          <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center p-4 z-50">
            <div className="bg-white p-4 rounded-lg w-full max-w-md">
              <h3 className="text-lg font-bold mb-4 text-center">স্ক্যান করুন</h3>
              <div id="reader" className="w-full"></div>
              <button type="button" onClick={() => setShowScanner(false)} className="w-full mt-4 bg-red-500 text-white py-2 rounded">বাতিল</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}