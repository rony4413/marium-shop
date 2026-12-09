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
  const [todaySales, setTodaySales] = useState(0);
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
  const [specialNote, setSpecialNote] = useState(''); // নতুন নোট ফিল্ড

  // ক্যালকুলেশন
  const subTotal = cart.reduce((sum, item) => sum + (item.sell_price * item.qty), 0);
  const discountAmount = Number(discount) || 0;
  const grandTotal = subTotal - discountAmount;
  const paid = Number(paidAmount) || 0;
  const due = grandTotal - paid;

  useEffect(() => {
    const savedCart = localStorage.getItem('marium_cart');
    if (savedCart) setCart(JSON.parse(savedCart));
    fetchAvailableProducts();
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
    const { data: salesData } = await supabase.from('sales').select('total_amount').eq('sale_date', today);
    if (salesData) {
      const totalSales = salesData.reduce((sum, sale) => sum + (sale.total_amount || 0), 0);
      setTodaySales(totalSales);
    }

    const { data: dueData } = await supabase.from('sales').select('due_amount');
    if (dueData) {
      const due = dueData.reduce((sum, sale) => sum + (sale.due_amount || 0), 0);
      setTotalDue(due);
    }
  };

  const fetchAvailableProducts = async () => {
    const { data: serials } = await supabase
      .from('product_serials')
      .select(`id, serial_no, status, products ( id, name, sell_price, purchase_price, track_serial )`)
      .eq('status', 'in_stock')
      .limit(10);

    const { data: products } = await supabase
      .from('products')
      .select(`id, name, sell_price, purchase_price, stock_qty, track_serial`)
      .gt('stock_qty', 0)
      .eq('track_serial', false)
      .limit(10);

    const defaultResults: any[] = [];
    
    if (serials) {
      serials.forEach(s => {
        defaultResults.push({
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
        defaultResults.push({
          type: 'quantity',
          product_id: p.id,
          name: p.name,
          sell_price: p.sell_price,
          purchase_price: p.purchase_price,
          stock_qty: p.stock_qty
        });
      });
    }

    setSearchResults(defaultResults);
  };

  const handleSearch = async (query: string) => {
    setSearchQuery(query);
    if (query.length < 2) {
      if (query.length === 0) fetchAvailableProducts();
      else setSearchResults([]);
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
            if (s.status === 'in_stock' && !combinedResults.find(r => r.serial_no === s.serial_no)) {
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
        setCart(newCart);
      } else {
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

  const handleSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return alert("কার্টে কোনো পণ্য নেই!");
    if (due > 0 && !dueDate) return alert("বাকি টাকা থাকলে পরিশোধের তারিখ দেওয়া বাধ্যতামূলক!");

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
        due_date: due > 0 ? dueDate : null,
        note: specialNote // নোট সেভ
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
    <div className="flex h-screen overflow-hidden bg-[#0f172a] text-white relative font-sans">
      
      {/* গ্লাসমরফিজম ব্যাকগ্রাউন্ড */}
      <div className="absolute inset-0 z-0" style={{ backgroundImage: "url('/bg-banner.jpg')", backgroundSize: "cover", backgroundPosition: "center", opacity: 0.15 }}></div>

      {/* সাইডবার */}
      <aside className="w-64 bg-white/5 backdrop-blur-md border-r border-white/10 flex flex-col shadow-2xl z-20">
        <div className="p-5 border-b border-white/10 flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center text-white font-bold text-xl shadow-lg">M</div>
          <div>
            <h1 className="font-bold text-white text-sm tracking-wide">Marium Computer</h1>
            <p className="text-xs text-gray-400">POS & Inventory System</p>
          </div>
        </div>
        
        <div className="flex-1 overflow-y-auto py-4 px-2">
          <nav className="space-y-1">
            <Link href="/dashboard" className="flex items-center gap-3 px-4 py-3 bg-blue-600/20 text-blue-400 font-medium rounded-lg border border-blue-500/30">
              <span className="text-lg">🏠</span> ড্যাশবোর্ড
            </Link>
            <Link href="/sales" className="flex items-center gap-3 px-4 py-3 text-gray-300 hover:bg-white/5 hover:text-white rounded-lg transition">
              <span className="text-lg">🛒</span> পণ্য বিক্রয়
            </Link>
            <Link href="/stock" className="flex items-center gap-3 px-4 py-3 text-gray-300 hover:bg-white/5 hover:text-white rounded-lg transition">
              <span className="text-lg">📦</span> স্টক ও ইনভেন্টরি
            </Link>
            <Link href="/customers" className="flex items-center gap-3 px-4 py-3 text-gray-300 hover:bg-white/5 hover:text-white rounded-lg transition">
              <span className="text-lg">👥</span> কাস্টমার লেজার
            </Link>
          </nav>
        </div>
      </aside>

      {/* মেইন কন্টেন্ট */}
      <div className="flex-1 flex flex-col h-full overflow-hidden relative z-10">
        {/* টপ বার */}
        <header className="bg-white/5 backdrop-blur-md border-b border-white/10 p-4 flex justify-between items-center">
          <div className="flex-1 max-w-2xl">
            <div className="relative">
              <input 
                type="text" 
                value={searchQuery}
                onChange={(e) => handleSearch(e.target.value)}
                placeholder="ইনভয়েস নম্বর, কাস্টমার নাম বা বারকোড দিয়ে খুঁজুন..." 
                className="w-full bg-black/20 border border-white/10 rounded-lg py-2.5 px-4 pl-10 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <span className="absolute left-3 top-3 text-gray-400">🔍</span>
            </div>
          </div>
          <div className="flex items-center gap-4 ml-6">
            <div className="text-sm text-gray-300">০৯ ডিসেম্বর, ২০২৬ | ০৮:০০ AM</div>
          </div>
        </header>

        {/* মেইন বডি */}
        <main className="flex-1 overflow-y-auto p-6">
          
          {/* টপ সামারি কার্ডস */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <Link href="/items" className="bg-white/5 backdrop-blur-md rounded-xl p-5 border border-white/10 shadow-xl hover:bg-white/10 transition cursor-pointer flex items-center gap-4">
              <div className="w-12 h-12 bg-blue-500/20 rounded-full flex items-center justify-center text-blue-400 text-2xl">📦</div>
              <div>
                <p className="text-sm text-gray-400">মোট স্টক / আইটেম</p>
                <p className="text-2xl font-bold text-white">{totalStock} আইটেম</p>
              </div>
            </Link>
            
            <div className="bg-white/5 backdrop-blur-md rounded-xl p-5 border border-white/10 shadow-xl flex items-center gap-4">
              <div className="w-12 h-12 bg-green-500/20 rounded-full flex items-center justify-center text-green-400 text-2xl">💵</div>
              <div>
                <p className="text-sm text-gray-400">আজকের মোট সেলস</p>
                <p className="text-2xl font-bold text-white">৳ {todaySales}</p>
              </div>
            </div>
            
            <Link href="/customers" className="bg-white/5 backdrop-blur-md rounded-xl p-5 border border-orange-500/30 shadow-xl hover:bg-white/10 transition cursor-pointer flex items-center gap-4">
              <div className="w-12 h-12 bg-orange-500/20 rounded-full flex items-center justify-center text-orange-400 text-2xl">⚠️</div>
              <div>
                <p className="text-sm text-gray-400">মোট বাকি</p>
                <p className="text-2xl font-bold text-orange-400">৳ {totalDue}</p>
              </div>
            </Link>
          </div>

          {/* দুই কলাম লেআউট */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            
            {/* বাম কলাম: প্রোডাক্ট সার্চ ও লিস্ট */}
            <div className="lg:col-span-7">
              <div className="bg-white/5 backdrop-blur-md rounded-xl border border-white/10 p-5 shadow-xl h-full flex flex-col">
                <h2 className="font-bold text-lg text-white mb-4">পণ্য খুঁজুন বা বারকোড স্ক্যান করুন</h2>
                
                <div className="relative mb-4">
                  <input 
                    type="text" 
                    value={searchQuery}
                    onChange={(e) => handleSearch(e.target.value)}
                    className="w-full bg-black/20 border border-white/10 p-3 pl-10 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-white placeholder-gray-400" 
                    placeholder="পণ্যের নাম বা সিরিয়াল/বারকোড নম্বর লিখুন..." 
                  />
                  <span className="absolute left-3 top-3.5 text-gray-400">🔍</span>
                </div>

                <div className="space-y-3 overflow-y-auto flex-1 pr-2">
                  {searchResults.map((res, index) => (
                    <div key={index} className="flex items-center justify-between p-4 bg-black/20 border border-white/5 rounded-lg hover:bg-white/5 transition">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 bg-white/10 rounded-lg flex items-center justify-center text-xl">💻</div>
                        <div>
                          <p className="font-bold text-white">{res.name}</p>
                          <p className="text-xs text-gray-400">সিরিয়াল: {res.serial_no || 'N/A'}</p>
                          <p className="text-xs text-gray-400">স্টক: {res.stock_qty || 1} টি</p>
                        </div>
                      </div>
                      <div className="text-right flex items-center gap-4">
                        <p className="font-bold text-blue-400 text-lg">৳ {res.sell_price}</p>
                        <button 
                          onClick={() => { setSelectedProduct(res); addToCart(); }}
                          className="px-3 py-1.5 bg-blue-600/20 text-blue-400 border border-blue-500/30 rounded-lg text-sm font-semibold hover:bg-blue-600/40 transition"
                        >
                          + কার্টে যোগ করুন
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* ডান কলাম: কার্ট */}
            <div className="lg:col-span-5">
              <div className="bg-white/5 backdrop-blur-md rounded-xl border border-white/10 shadow-xl h-full flex flex-col">
                <div className="p-5 border-b border-white/10 flex justify-between items-center">
                  <h2 className="font-bold text-lg text-white">শর্পিং কার্ট</h2>
                  <button onClick={() => setCart([])} className="text-red-400 hover:text-red-300 text-sm font-semibold">🗑️ কার্ট খালি করুন</button>
                </div>

                <div className="flex-1 overflow-y-auto p-5">
                  {cart.length === 0 ? (
                    <div className="text-center py-12 text-gray-500">
                      <div className="text-5xl mb-4">🛒</div>
                      <p>কার্ট খালি</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {cart.map((item, index) => (
                        <div key={index} className="flex items-center justify-between border-b border-white/10 pb-3">
                          <div>
                            <p className="font-bold text-white text-sm">{item.name}</p>
                            <p className="text-xs text-gray-400">{item.serial_no || `৳ ${item.sell_price} x ${item.qty}`}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-bold text-blue-400">৳ {item.sell_price * item.qty}</p>
                            <button onClick={() => removeFromCart(index)} className="text-xs text-red-400 hover:text-red-300">মুছুন</button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* কার্ট ফর্ম */}
                <div className="p-5 bg-black/20 border-t border-white/10 rounded-b-xl">
                  <div className="grid grid-cols-2 gap-4 mb-4">
                    <div>
                      <label className="block text-xs font-semibold text-gray-300 mb-1">রনি ভাই কাস্টমারের নাম কি?</label>
                      <input type="text" value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="w-full bg-black/20 border border-white/10 p-2 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500" placeholder="যেমন: রাসেল" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-300 mb-1">রনি ভাই কাস্টমারের মোবাইল নাম্বার?</label>
                      <input type="text" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} className="w-full bg-black/20 border border-white/10 p-2 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500" placeholder="017..." />
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4 mb-4">
                    <div>
                      <label className="block text-xs font-semibold text-gray-300 mb-1">রনি ভাই কোনো ডিসকাউন্ট দিবেন কি?</label>
                      <input type="number" value={discount} onChange={(e) => setDiscount(e.target.value)} className="w-full bg-black/20 border border-white/10 p-2 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500" placeholder="৳ ০" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-300 mb-1">কী কাস্টমার কিসে পেমেন্ট করছে?</label>
                      <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="w-full bg-black/20 border border-white/10 p-2 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500">
                        <option className="text-black" value="ক্যাশ">ক্যাশ</option>
                        <option className="text-black" value="বিকাশ">বিকাশ</option>
                        <option className="text-black" value="নগদ">নগদ</option>
                        <option className="text-black" value="ব্যাংক">ব্যাংক</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 mb-4">
                    <div>
                      <label className="block text-xs font-semibold text-gray-300 mb-1">ওয়ারেন্টি / গ্যারান্টি</label>
                      <input type="text" value={warranty} onChange={(e) => setWarranty(e.target.value)} className="w-full bg-black/20 border border-white/10 p-2 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500" placeholder="1 Year..." />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-300 mb-1">কাস্টমার কত টাকা জমা দিচ্ছে?</label>
                      <input type="number" value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)} className="w-full bg-black/20 border border-white/10 p-2 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500" placeholder="৳ ০" />
                    </div>
                  </div>

                  {/* বাকির তারিখ */}
                  {due > 0 && (
                    <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-lg">
                      <label className="block text-xs font-bold text-red-400 mb-1">বাকি পরিশোধের তারিখ (আবশ্যক)</label>
                      <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="w-full bg-black/20 border border-red-500/30 p-2 rounded-lg text-sm text-white focus:outline-none" required />
                    </div>
                  )}

                  {/* নোট */}
                  <div className="mb-4">
                    <label className="block text-xs font-semibold text-gray-300 mb-1">বিশেষ নোট</label>
                    <input type="text" value={specialNote} onChange={(e) => setSpecialNote(e.target.value)} className="w-full bg-black/20 border border-white/10 p-2 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500" placeholder="যেমন:..." />
                  </div>

                  {/* বিল সামারি */}
                  <div className="mt-4 p-4 bg-red-900/40 rounded-xl border border-red-500/30 text-white shadow-inner backdrop-blur-md">
                    <div className="flex justify-between text-sm mb-1 text-gray-300">
                      <span>সাব-টোটাল:</span>
                      <span>৳ {subTotal}</span>
                    </div>
                    <div className="flex justify-between text-sm mb-1 text-yellow-300">
                      <span>ডিসকাউন্ট:</span>
                      <span>- ৳ {discountAmount}</span>
                    </div>
                    <div className="flex justify-between font-bold text-lg border-t border-red-500/30 pt-2 mt-2 text-white">
                      <span>সর্বমোট:</span>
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

                  <button type="submit" disabled={loading || cart.length === 0} onClick={handleSale} className={`w-full mt-4 font-bold py-3 rounded-xl transition ${loading || cart.length === 0 ? 'bg-gray-600 text-gray-400' : 'bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-500/30'}`}>
                    {loading ? 'প্রসেস হচ্ছে...' : '✔️ বিক্রয় সম্পন্ন করুন'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </main>

        {/* ফুটার */}
        <footer className="bg-black/40 backdrop-blur-md border-t border-white/10 p-2 flex items-center justify-center gap-4">
          <span className="flex-1 border-t border-dashed border-gray-600"></span>
          <p className="footer-rgb-text text-sm font-bold text-white">Marium Computer hamar dokan 🥺</p>
          <span className="flex-1 border-t border-dashed border-gray-600"></span>
        </footer>
      </div>

      {showScanner && (
        <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center p-4 z-50">
          <div className="bg-white p-4 rounded-lg w-full max-w-md">
            <h3 className="text-lg font-bold mb-4 text-center text-black">স্ক্যান করুন</h3>
            <div id="reader" className="w-full"></div>
            <button type="button" onClick={() => setShowScanner(false)} className="w-full mt-4 bg-red-500 text-white py-2 rounded">বাতিল</button>
          </div>
        </div>
      )}
    </div>
  );
}