'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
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

  // কার্ট সিস্টেম স্টেট
  const [cart, setCart] = useState<any[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<any>(null);
  const [qty, setQty] = useState('1');

  // পেমেন্ট ও কাস্টমার স্টেট
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [discount, setDiscount] = useState('0');
  const [paidAmount, setPaidAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('ক্যাশ');
  const [warranty, setWarranty] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [showDueDate, setShowDueDate] = useState(false);

  useEffect(() => {
    const savedCart = localStorage.getItem('marium_cart');
    if (savedCart) setCart(JSON.parse(savedCart));
  }, []);

  useEffect(() => {
    localStorage.setItem('marium_cart', JSON.stringify(cart));
  }, [cart]);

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
      .select(`id, serial_no, status, products ( id, name, sell_price, purchase_price, track_serial )`)
      .ilike('serial_no', `%${query}%`)
      .limit(5);

    const { data: products } = await supabase
      .from('products')
      .select(`id, name, sell_price, purchase_price, stock_qty, track_serial, product_serials ( serial_no, status )`)
      .ilike('name', `%${query}%`)
      .limit(5);

    const combinedResults: any[] = [];
    
    if (serials) {
      serials.forEach(s => {
        combinedResults.push({
          type: 'serial',
          serial_id: s.id,
          serial_no: s.serial_no,
          product_id: (s.products as any).id,
          name: (s.products as any).name,
          sell_price: (s.products as any).sell_price,
          purchase_price: (s.products as any).purchase_price,
          status: s.status
        });
      });
    }

    if (products) {
      products.forEach(p => {
        if (p.track_serial) {
          p.product_serials.forEach((s: any) => {
            if (!combinedResults.find(r => r.serial_no === s.serial_no)) {
              combinedResults.push({
                type: 'serial',
                serial_id: s.serial_no,
                serial_no: s.serial_no,
                product_id: p.id,
                name: p.name,
                sell_price: p.sell_price,
                purchase_price: p.purchase_price,
                status: s.status
              });
            }
          });
        } else {
          if (!combinedResults.find(r => r.product_id === p.id && r.type === 'quantity')) {
            combinedResults.push({
              type: 'quantity',
              product_id: p.id,
              name: p.name,
              sell_price: p.sell_price,
              purchase_price: p.purchase_price,
              stock_qty: p.stock_qty
            });
          }
        }
      });
    }

    setSearchResults(combinedResults);
  };

  const selectProduct = (result: any) => {
    setSelectedProduct(result);
    setQty('1');
    setSearchQuery('');
    setSearchResults([]);
  };

  const addToCart = () => {
    if (!selectedProduct) return;

    if (selectedProduct.type === 'serial') {
      if (selectedProduct.status === 'sold') return alert("এই সিরিয়ালটি ইতিমধ্যে বিক্রি হয়ে গেছে!");
      if (cart.find(item => item.serial_no === selectedProduct.serial_no)) return alert("এই সিরিয়ালটি ইতিমধ্যে কার্টে আছে!");

      setCart([...cart, {
        type: 'serial',
        product_id: selectedProduct.product_id,
        serial_id: selectedProduct.serial_id,
        serial_no: selectedProduct.serial_no,
        name: selectedProduct.name,
        purchase_price: selectedProduct.purchase_price,
        sell_price: selectedProduct.sell_price,
        qty: 1
      }]);
    } 
    else {
      const requestedQty = Number(qty);
      if (requestedQty <= 0) return alert("সঠিক পরিমাণ দিন!");
      
      const existingIndex = cart.findIndex(item => item.type === 'quantity' && item.product_id === selectedProduct.product_id);
      
      if (existingIndex > -1) {
        const newCart = [...cart];
        newCart[existingIndex].qty += requestedQty;
        
        if (newCart[existingIndex].qty > selectedProduct.stock_qty) {
           if(!confirm("স্টকে যতটুকু আছে তার চেয়ে বেশি বিক্রি করছেন। আপনি কি নিশ্চিত?")) return;
        }
        setCart(newCart);
      } else {
        if (requestedQty > selectedProduct.stock_qty) {
           if(!confirm("স্টকে যতটুকু আছে তার চেয়ে বেশি বিক্রি করছেন। আপনি কি নিশ্চিত?")) return;
        }
        setCart([...cart, {
          type: 'quantity',
          product_id: selectedProduct.product_id,
          name: selectedProduct.name,
          purchase_price: selectedProduct.purchase_price,
          sell_price: selectedProduct.sell_price,
          qty: requestedQty
        }]);
      }
    }
    setSelectedProduct(null);
  };

  const removeFromCart = (index: number) => {
    const newCart = [...cart];
    newCart.splice(index, 1);
    setCart(newCart);
  };

  const subTotal = cart.reduce((sum, item) => sum + (item.sell_price * item.qty), 0);
  const discountAmount = Number(discount) || 0;
  const grandTotal = subTotal - discountAmount;
  const paid = Number(paidAmount) || 0;
  const due = grandTotal - paid;

  const handleSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return alert("কার্টে কোনো পণ্য নেই!");
    setLoading(true);

    try {
      let customerId = null;
      if (customerName.trim() !== '') {
        const { data: cData } = await supabase.from('customers').insert([{ name: customerName, phone: customerPhone }]).select().single();
        if (cData) customerId = cData.id;
      }

      const today = new Date().toISOString().split('T')[0];
      
      const { data: saleData, error: saleError } = await supabase.from('sales').insert([{
        customer_id: customerId,
        sale_date: today,
        total_amount: grandTotal,
        total_cost: cart.reduce((sum, item) => sum + (item.purchase_price * item.qty), 0),
        discount_amount: discountAmount,
        paid_amount: paid,
        due_amount: due,
        due_date: showDueDate ? dueDate : null
      }]).select().single();

      if (saleError) throw saleError;

      const saleItems = cart.map(item => ({
        sale_id: saleData.id,
        product_id: item.product_id,
        serial_id: item.type === 'serial' ? item.serial_id : null,
        qty: item.qty,
        unit_price: item.sell_price,
        total_price: item.sell_price * item.qty,
        unit_cost: item.purchase_price
      }));

      await supabase.from('sale_items').insert(saleItems);

      for (const item of cart) {
        if (item.type === 'serial') {
          await supabase.from('product_serials').update({ status: 'sold', sale_id: saleData.id }).eq('id', item.serial_id);
        }
        
        const { data: product } = await supabase.from('products').select('stock_qty').eq('id', item.product_id).single();
        if (product) {
          await supabase.from('products').update({ stock_qty: product.stock_qty - item.qty }).eq('id', item.product_id);
        }
      }

      alert("বিক্রয় সফলভাবে সম্পন্ন হয়েছে!");
      localStorage.removeItem('marium_cart');
      localStorage.setItem('warranty', warranty);

      fetchDashboardData();
      router.push('/receipt');

    } catch (error: any) {
      alert(error.message);
    } finally {
      setLoading(false);
    }
  };

  const startScanner = () => {
    setShowScanner(true);
    const scanner = new Html5QrcodeScanner("reader", { fps: 10, qrbox: { width: 250, height: 250 } }, false);
    scanner.render(
      (decodedText) => {
        handleSearch(decodedText);
        setShowScanner(false);
        scanner.clear();
      }, (error) => {}
    );
  };

  return (
    <div className="flex h-screen bg-[#e0f2fe] overflow-hidden">
      {/* সাইডবার */}
      <div className="w-64 bg-white border-r border-gray-200 flex flex-col shadow-sm z-20">
        <div className="p-4 border-b border-gray-100 flex items-center gap-2">
          <div className="w-10 h-10 bg-blue-600 rounded-full flex items-center justify-center text-white font-bold text-xl">M</div>
          <div>
            <h1 className="font-bold text-gray-800 text-sm">Marium Computer - POS & Inventory</h1>
            <p className="text-xs text-gray-500">Marium Computer hamar dokan 🥺</p>
          </div>
        </div>
        
        <div className="flex-1 overflow-y-auto py-4">
          <nav className="space-y-1">
            <Link href="/dashboard" className="flex items-center gap-3 px-4 py-3 bg-blue-50 text-blue-700 font-semibold border-l-4 border-blue-600">
              <span className="text-lg">🏠</span> ড্যাশবোর্ড
            </Link>
            <Link href="#" className="flex items-center gap-3 px-4 py-3 text-gray-600 hover:bg-gray-50">
              <span className="text-lg">🛒</span> পণ্য বিক্রয়
            </Link>
            <Link href="/stock" className="flex items-center gap-3 px-4 py-3 text-gray-600 hover:bg-gray-50">
              <span className="text-lg">📦</span> পণ্য তালিকা ও নতুন স্টক
            </Link>
            <Link href="#" className="flex items-center gap-3 px-4 py-3 text-gray-600 hover:bg-gray-50">
              <span className="text-lg">👥</span> কাস্টমার লেজার
            </Link>
            <Link href="#" className="flex items-center gap-3 px-4 py-3 text-gray-600 hover:bg-gray-50">
              <span className="text-lg">📊</span> রিপোর্ট ও অ্যানালিটিক্স
            </Link>
          </nav>
        </div>
        
        <div className="p-4 border-t border-gray-100">
          <p className="text-xs text-gray-500">Powered by Next.js & Supabase</p>
        </div>
      </div>

      {/* মেইন কন্টেন্ট */}
      <div className="flex-1 flex flex-col h-full overflow-hidden bg-[#e0f2fe]">
        {/* টপ বার */}
        <header className="bg-white border-b border-gray-200 p-3 flex justify-between items-center shadow-sm z-10">
          <div className="flex-1 max-w-xl">
            <div className="relative">
              <input 
                type="text" 
                placeholder="পণ্য, সিরিয়াল বা কাস্টমার খুঁজুন..." 
                className="w-full bg-gray-50 border border-gray-300 rounded-full py-2 px-4 pl-10 focus:outline-none focus:border-blue-500"
              />
              <span className="absolute left-3 top-2 text-gray-400">🔍</span>
            </div>
          </div>
          
          <div className="flex items-center gap-4 ml-4">
            <div className="text-sm font-medium text-gray-600">০৯ ডিসেম্বর, ২০২৬ | ০৮:০০ AM</div>
            <div className="flex items-center gap-2 bg-green-100 text-green-700 px-3 py-1 rounded-full text-sm font-semibold">
              <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span> অনলাইন (ক্যাশিয়ার ০১)
            </div>
            <div className="w-8 h-8 bg-gray-200 rounded-full flex items-center justify-center text-gray-600">👤</div>
          </div>
        </header>

        {/* মেইন বডি */}
        <main className="flex-1 overflow-y-auto p-4">
          {/* টপ সামারি কার্ডস */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-100 flex items-center gap-4">
              <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center text-blue-600 text-2xl">📦</div>
              <div>
                <p className="text-sm text-gray-500">মোট স্টক / আইটেম</p>
                <p className="text-xl font-bold text-gray-800">{totalStock} আইটেম (৮৫০+ পিস)</p>
                <p className="text-xs text-red-500">৫টি আইটেম লো-স্টক</p>
              </div>
            </div>
            
            <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-100 flex items-center gap-4">
              <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center text-green-600 text-2xl">💵</div>
              <div>
                <p className="text-sm text-gray-500">আজকের মোট সেলস</p>
                <p className="text-xl font-bold text-gray-800">৳ {todayProfit}</p>
                <p className="text-xs text-gray-500">১০টি লেনদেন</p>
              </div>
            </div>
            
            <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-100 flex items-center gap-4">
              <div className="w-12 h-12 bg-orange-100 rounded-lg flex items-center justify-center text-orange-600 text-2xl">⚠️</div>
              <div>
                <p className="text-sm text-gray-500">বাকি</p>
                <p className="text-xl font-bold text-gray-800">৳ {totalDue}</p>
                <p className="text-xs text-gray-500">৫ জন কাস্টমার, ৩টি তারিখ পার হয়েছে</p>
              </div>
            </div>
          </div>

          {/* দুই কলাম লেআউট */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            
            {/* বাম কলাম: প্রোডাক্ট সার্চ ও লিস্ট */}
            <div className="lg:col-span-7 space-y-4">
              <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-100">
                <h2 className="font-bold text-gray-800 mb-3">পণ্য খুঁজুন বা বারকোড স্ক্যান করুন</h2>
                <div className="relative mb-4">
                  <input 
                    type="text" 
                    value={searchQuery}
                    onChange={(e) => handleSearch(e.target.value)}
                    className="w-full border border-gray-300 p-3 pl-10 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" 
                    placeholder="পণ্যের নাম বা সিরিয়াল/বারকোড নম্বর লিখুন..." 
                  />
                  <span className="absolute left-3 top-3.5 text-gray-400">🔍</span>
                </div>

                {/* ক্যাটাগরি বাটন */}
                <div className="flex gap-2 mb-4 overflow-x-auto pb-2">
                  <button className="px-4 py-1 bg-blue-600 text-white rounded-full text-sm whitespace-nowrap">সব পণ্য</button>
                  <button className="px-4 py-1 bg-gray-100 text-gray-600 rounded-full text-sm whitespace-nowrap">প্রসেসর</button>
                  <button className="px-4 py-1 bg-gray-100 text-gray-600 rounded-full text-sm whitespace-nowrap">মাদারবোর্ড</button>
                  <button className="px-4 py-1 bg-gray-100 text-gray-600 rounded-full text-sm whitespace-nowrap">র‍্যাম/এসএসডি</button>
                  <button className="px-4 py-1 bg-gray-100 text-gray-600 rounded-full text-sm whitespace-nowrap">গ্রাফিক্স কার্ড</button>
                </div>

                {/* প্রোডাক্ট লিস্ট */}
                <div className="space-y-2">
                  {searchResults.map((res, index) => (
                    <div key={index} className="flex items-center justify-between p-3 border border-gray-200 rounded-lg hover:shadow-md transition">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center text-xl">💻</div>
                        <div>
                          <p className="font-bold text-gray-800">{res.name}</p>
                          <p className="text-xs text-gray-500">সিরিয়াল: {res.serial_no || 'N/A'}</p>
                          <p className="text-xs text-gray-500">স্টক: {res.stock_qty || 1} টি</p>
                        </div>
                      </div>
                      <div className="text-right flex items-center gap-4">
                        <p className="font-bold text-blue-600">৳ {res.sell_price}</p>
                        <button 
                          onClick={() => { setSelectedProduct(res); addToCart(); }}
                          className="px-3 py-1 bg-blue-100 text-blue-700 rounded-lg text-sm font-semibold hover:bg-blue-200"
                        >
                          + কার্টে যোগ করুন
                        </button>
                      </div>
                    </div>
                  ))}
                  
                  {searchResults.length === 0 && searchQuery.length > 0 && (
                    <div className="text-center py-8 text-gray-500">
                      কোনো পণ্য পাওয়া যায়নি
                    </div>
                  )}

                  {searchResults.length === 0 && searchQuery.length === 0 && (
                    <div className="text-center py-8 text-gray-500">
                      সার্চ করুন বা বারকোড স্ক্যান করুন
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* ডান কলাম: কার্ট */}
            <div className="lg:col-span-5">
              <div className="bg-white rounded-xl shadow-sm border border-gray-100 h-full flex flex-col">
                <div className="p-4 border-b border-gray-100 flex justify-between items-center">
                  <h2 className="font-bold text-gray-800">শর্পিং কার্ট (কাস্টমার কী কি নিচ্ছে তার লিস্ট)</h2>
                  <button 
                    onClick={() => setCart([])}
                    className="text-red-500 hover:text-red-700 text-sm font-semibold"
                  >
                    🗑️ কার্ট খালি করুন
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-4">
                  {cart.length === 0 ? (
                    <div className="text-center py-12 text-gray-400">
                      <div className="text-5xl mb-4">🛒</div>
                      <p>কার্ট খালি</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {/* কার্ট হেডার */}
                      <div className="flex text-xs text-gray-500 font-semibold px-2">
                        <div className="flex-1">আইটেমের নাম</div>
                        <div className="w-20 text-center">পরিমাণ</div>
                        <div className="w-24 text-right">দাম (৳)</div>
                        <div className="w-24 text-right">মোট (৳)</div>
                        <div className="w-10"></div>
                      </div>
                      
                      {cart.map((item, index) => (
                        <div key={index} className="flex items-center border-b border-gray-100 pb-4">
                          <div className="flex-1 flex items-center gap-2">
                            <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center">💻</div>
                            <div>
                              <p className="font-bold text-gray-800 text-sm">{item.name}</p>
                              <p className="text-xs text-gray-500">{item.serial_no || 'N/A'}</p>
                            </div>
                          </div>
                          <div className="w-20 flex justify-center items-center gap-2">
                            <button className="w-6 h-6 bg-gray-100 rounded flex items-center justify-center text-gray-600">-</button>
                            <span className="font-semibold text-gray-800">{item.qty}</span>
                            <button className="w-6 h-6 bg-gray-100 rounded flex items-center justify-center text-gray-600">+</button>
                          </div>
                          <div className="w-24 text-right font-semibold text-gray-700">৳ {item.sell_price}</div>
                          <div className="w-24 text-right font-bold text-gray-800">৳ {item.sell_price * item.qty}</div>
                          <div className="w-10 text-right">
                            <button onClick={() => removeFromCart(index)} className="text-red-500 hover:text-red-700">🗑️</button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* কার্ট ফর্ম */}
                <div className="p-4 bg-gray-50 border-t border-gray-100">
                  <div className="grid grid-cols-2 gap-3 mb-3">
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">রনি ভাই কাস্টমারের নাম কি?</label>
                      <input type="text" value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="w-full border border-gray-300 p-2 rounded-lg text-sm" placeholder="যেমন: রাসেল" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">রনি ভাই কাস্টমারের মোবাইল নাম্বার?</label>
                      <input type="text" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} className="w-full border border-gray-300 p-2 rounded-lg text-sm" placeholder="01712345678" />
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-3 mb-3">
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">রনি ভাই কোনো ডিসকাউন্ট দিবেন কি?</label>
                      <input type="number" value={discount} onChange={(e) => setDiscount(e.target.value)} className="w-full border border-gray-300 p-2 rounded-lg text-sm" placeholder="৳ ০" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">কী কাস্টমার কিসে পেমেন্ট করছে?</label>
                      <div className="flex gap-2">
                        {['ক্যাশ', 'বিকাশ', 'নগদ', 'ব্যাংক'].map(method => (
                          <button 
                            key={method}
                            onClick={() => setPaymentMethod(method)}
                            className={`flex-1 py-1 text-xs font-semibold rounded-lg border ${paymentMethod === method ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-600 border-gray-300'}`}
                          >
                            {method}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 mb-3">
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">ওয়ারেন্টি / গ্যারান্টি</label>
                      <select value={warranty} onChange={(e) => setWarranty(e.target.value)} className="w-full border border-gray-300 p-2 rounded-lg text-sm">
                        <option value="">সিলেক্ট করুন</option>
                        <option value="1 Year">১ বছর</option>
                        <option value="6 Months">৬ মাস</option>
                        <option value="No Warranty">ওয়ারেন্টি নেই</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">রনি ভাই কোনো কাস্টমার দেনা থাকলে?</label>
                      <input type="number" value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)} className="w-full border border-gray-300 p-2 rounded-lg text-sm" placeholder="৳ ০" />
                    </div>
                  </div>

                  {/* বিল সামারি (লাল বক্স) */}
                  <div className="mt-4 p-4 bg-red-800 rounded-xl text-white shadow-md">
                    <div className="flex justify-between text-sm mb-1 text-gray-100">
                      <span>সাব-টোটাল:</span>
                      <span>৳ {subTotal}</span>
                    </div>
                    <div className="flex justify-between text-sm mb-1 text-yellow-300">
                      <span>ডিসকাউন্ট:</span>
                      <span>- ৳ {discountAmount}</span>
                    </div>
                    <div className="flex justify-between font-bold text-lg border-t border-red-700 pt-2 mt-2 text-white">
                      <span>সর্বমোট টোটাল:</span>
                      <span>৳ {grandTotal}</span>
                    </div>
                    <div className="flex justify-between text-sm mt-1 text-green-300">
                      <span>জমা:</span>
                      <span>৳ {paid}</span>
                    </div>
                    <div className="flex justify-between text-sm mt-1 text-red-300 font-bold">
                      <span>বাকি:</span>
                      <span>৳ {due}</span>
                    </div>
                  </div>

                  <button type="submit" disabled={loading || cart.length === 0} onClick={handleSale} className={`w-full mt-4 font-bold py-3 rounded-xl transition ${loading || cart.length === 0 ? 'bg-gray-400 text-gray-700' : 'bg-blue-600 hover:bg-blue-700 text-white'}`}>
                    {loading ? 'প্রসেস হচ্ছে...' : '✔️ বিক্রয় সম্পন্ন ও রিসিট প্রিন্ট করুন (F8)'}
                  </button>
                  
                  <button type="button" className="w-full mt-2 font-bold py-2 rounded-xl text-gray-700 bg-gray-200 hover:bg-gray-300 transition">
                    || বিল হোল্ড করুন
                  </button>
                </div>
              </div>
            </div>
          </div>
        </main>

        {/* ফুটার */}
        <footer className="bg-white border-t border-gray-200 p-2 text-center text-xs text-gray-500">
          <p className="footer-rgb-text">Marium Computer hamar dokan 🥺</p>
        </footer>
      </div>

      {/* স্ক্যানার মোডাল */}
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
  );
}