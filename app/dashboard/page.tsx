'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { supabase } from '../supabase';
import Footer from '../components/Footer'; // ফুটার কম্পোনেন্ট ইমপোর্ট করা হলো

// গ্লাস ডিজাইনের কমন স্টাইল
const glass = 'bg-black/30 backdrop-blur-[3px] border border-white/15';

// বাংলাদেশের আজকের তারিখ
const getLocalDate = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export default function Dashboard() {
  const router = useRouter();
  const [showScanner, setShowScanner] = useState(false);
  const [loading, setLoading] = useState(false);

  // লাইভ তারিখ ও সময়
  const [now, setNow] = useState<Date | null>(null);

  // ড্যাশবোর্ড সামারি
  const [totalStock, setTotalStock] = useState(0);
  const [todaySales, setTodaySales] = useState(0);
  const [totalDue, setTotalDue] = useState(0);

  // সার্চ স্টেট
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);

  // কার্ট সিস্টেম স্টেট
  const [cart, setCart] = useState<any[]>([]);

  // পেমেন্ট ও কাস্টমার স্টেট
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [discount, setDiscount] = useState('0');
  const [paidAmount, setPaidAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('ক্যাশ');
  const [warranty, setWarranty] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [specialNote, setSpecialNote] = useState('');

  // ক্যালকুলেশন
  const subTotal = cart.reduce((sum, item) => sum + item.sell_price * item.qty, 0);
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

  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  const fetchDashboardData = async () => {
    const { data: stockData } = await supabase.from('products').select('stock_qty');
    if (stockData) {
      const total = stockData.reduce((sum, item) => sum + (item.stock_qty || 0), 0);
      setTotalStock(total);
    }

    const today = getLocalDate();
    const { data: salesData } = await supabase.from('sales').select('total_amount').eq('sale_date', today);
    if (salesData) {
      const totalSales = salesData.reduce((sum, sale) => sum + (sale.total_amount || 0), 0);
      setTodaySales(totalSales);
    }

    const { data: dueData } = await supabase.from('sales').select('due_amount');
    if (dueData) {
      const dueSum = dueData.reduce((sum, sale) => sum + (sale.due_amount || 0), 0);
      setTotalDue(dueSum);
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
      serials.forEach((s) => {
        defaultResults.push({
          type: 'serial',
          serial_id: s.id,
          serial_no: s.serial_no,
          product_id: (s.products as any).id,
          name: (s.products as any).name,
          sell_price: (s.products as any).sell_price,
          purchase_price: (s.products as any).purchase_price,
          status: s.status,
        });
      });
    }

    if (products) {
      products.forEach((p) => {
        defaultResults.push({
          type: 'quantity',
          product_id: p.id,
          name: p.name,
          sell_price: p.sell_price,
          purchase_price: p.purchase_price,
          stock_qty: p.stock_qty,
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
      .select(`id, name, sell_price, purchase_price, stock_qty, track_serial, product_serials ( id, serial_no, status )`)
      .ilike('name', `%${query}%`)
      .limit(5);

    const combinedResults: any[] = [];

    if (serials) {
      serials.forEach((s) => {
        combinedResults.push({
          type: 'serial',
          serial_id: s.id,
          serial_no: s.serial_no,
          product_id: (s.products as any).id,
          name: (s.products as any).name,
          sell_price: (s.products as any).sell_price,
          purchase_price: (s.products as any).purchase_price,
          status: s.status,
        });
      });
    }

    if (products) {
      products.forEach((p) => {
        if (p.track_serial) {
          p.product_serials.forEach((s: any) => {
            if (s.status === 'in_stock' && !combinedResults.find((r) => r.serial_no === s.serial_no)) {
              combinedResults.push({
                type: 'serial',
                serial_id: s.id,
                serial_no: s.serial_no,
                product_id: p.id,
                name: p.name,
                sell_price: p.sell_price,
                purchase_price: p.purchase_price,
                status: s.status,
              });
            }
          });
        } else {
          if (!combinedResults.find((r) => r.product_id === p.id && r.type === 'quantity')) {
            combinedResults.push({
              type: 'quantity',
              product_id: p.id,
              name: p.name,
              sell_price: p.sell_price,
              purchase_price: p.purchase_price,
              stock_qty: p.stock_qty,
            });
          }
        }
      });
    }

    setSearchResults(combinedResults);
  };

  const addToCart = (product: any) => {
    if (!product) return;

    if (product.type === 'serial') {
      if (product.status === 'sold') return alert('এই সিরিয়ালটি ইতিমধ্যে বিক্রি হয়ে গেছে!');
      if (cart.some((item) => item.serial_no === product.serial_no)) return alert('এই সিরিয়ালটি ইতিমধ্যে কার্টে আছে!');

      setCart((prev) => [
        ...prev,
        {
          type: 'serial',
          product_id: product.product_id,
          serial_id: product.serial_id,
          serial_no: product.serial_no,
          name: product.name,
          purchase_price: product.purchase_price,
          sell_price: product.sell_price,
          qty: 1,
        },
      ]);
      return;
    }

    const inCart = cart.find((item) => item.type === 'quantity' && item.product_id === product.product_id);
    const currentQty = inCart ? inCart.qty : 0;

    if (product.stock_qty !== undefined && currentQty + 1 > product.stock_qty) {
      return alert('স্টকে এর বেশি পণ্য নেই!');
    }

    if (inCart) {
      setCart((prev) =>
        prev.map((item) =>
          item.type === 'quantity' && item.product_id === product.product_id
            ? { ...item, qty: item.qty + 1 }
            : item
        )
      );
    } else {
      setCart((prev) => [
        ...prev,
        {
          type: 'quantity',
          product_id: product.product_id,
          name: product.name,
          purchase_price: product.purchase_price,
          sell_price: product.sell_price,
          qty: 1,
        },
      ]);
    }
  };

  const removeFromCart = (index: number) => {
    setCart((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return alert('কার্টে কোনো পণ্য নেই!');
    if (due > 0 && !dueDate) return alert('বাকি টাকা থাকলে পরিশোধের তারিখ দেওয়া বাধ্যতামূলক!');

    setLoading(true);

    try {
      let customerId = null;
      if (customerName.trim() !== '') {
        const { data: cData } = await supabase
          .from('customers')
          .insert([{ name: customerName, phone: customerPhone }])
          .select()
          .single();
        if (cData) customerId = cData.id;
      }

      const today = getLocalDate();

      const { data: saleData, error: saleError } = await supabase
        .from('sales')
        .insert([
          {
            customer_id: customerId,
            sale_date: today,
            total_amount: grandTotal,
            total_cost: cart.reduce((sum, item) => sum + item.purchase_price * item.qty, 0),
            discount_amount: discountAmount,
            paid_amount: paid,
            due_amount: due,
            due_date: due > 0 ? dueDate : null,
            note: specialNote,
          },
        ])
        .select()
        .single();

      if (saleError) throw saleError;

      const saleItems = cart.map((item) => ({
        sale_id: saleData.id,
        product_id: item.product_id,
        serial_id: item.type === 'serial' ? item.serial_id : null,
        qty: item.qty,
        unit_price: item.sell_price,
        total_price: item.sell_price * item.qty,
        unit_cost: item.purchase_price,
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

      alert('বিক্রয় সফলভাবে সম্পন্ন হয়েছে!');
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
    const scanner = new Html5QrcodeScanner('reader', { fps: 10, qrbox: { width: 250, height: 250 } }, false);
    scanner.render(
      (decodedText) => {
        handleSearch(decodedText);
        setShowScanner(false);
        scanner.clear();
      },
      (error) => {}
    );
  };

  const dateText = now
    ? `${now.toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Dhaka' })} | ${now.toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'Asia/Dhaka' })}`
    : '';

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-[#0f172a] text-white relative font-sans">
      {/* ব্যাকগ্রাউন্ড ছবি */}
      <div
        className="absolute inset-0 z-0"
        style={{ backgroundImage: "url('/bg-banner.jpg')", backgroundSize: 'cover', backgroundPosition: 'center', opacity: 0.6 }}
      ></div>
      <div
        className="absolute inset-0 z-0"
        style={{ background: 'linear-gradient(to bottom, rgba(15,23,42,0.30), rgba(15,23,42,0.05) 50%, rgba(15,23,42,0.50))' }}
      ></div>

      {/* সাইডবার + মেইন কন্টেন্ট */}
      <div className="relative z-10 flex flex-1 min-h-0">
        {/* সাইডবার */}
        <aside className={`w-64 ${glass} border-y-0 border-l-0 flex flex-col shadow-2xl`}>
          <div className="p-5 border-b border-white/10 flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center text-white font-bold text-xl shadow-lg">M</div>
            <div>
              <h1 className="font-bold text-white text-sm tracking-wide">Marium Computer</h1>
              <p className="text-xs text-gray-300">POS & Inventory System</p>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto py-4 px-2">
            <nav className="space-y-1">
              <Link href="/dashboard" className="flex items-center gap-3 px-4 py-3 bg-blue-600/30 text-blue-300 font-medium rounded-lg border border-blue-500/40">
                <span className="text-lg">🏠</span> Dashboard
              </Link>
              <Link href="/sales" className="flex items-center gap-3 px-4 py-3 text-gray-200 hover:bg-white/10 hover:text-white rounded-lg transition-colors">
                <span className="text-lg">🧾</span> Sales History
              </Link>
              <Link href="/items" className="flex items-center gap-3 px-4 py-3 text-gray-200 hover:bg-white/10 hover:text-white rounded-lg transition-colors">
                <span className="text-lg">📋</span> Total Items
              </Link>
              <Link href="/stock" className="flex items-center gap-3 px-4 py-3 text-gray-200 hover:bg-white/10 hover:text-white rounded-lg transition-colors">
                <span className="text-lg">📦</span> Stock & Inventory
              </Link>
              <Link href="/customers" className="flex items-center gap-3 px-4 py-3 text-gray-200 hover:bg-white/10 hover:text-white rounded-lg transition-colors">
                <span className="text-lg">👥</span> Customer Ledger
              </Link>
            </nav>
          </div>
        </aside>

        {/* মেইন কন্টেন্ট */}
        <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
          {/* টপ বার */}
          <header className={`${glass} border-x-0 border-t-0 p-4 flex justify-between items-center`}>
            <div className="flex-1 max-w-2xl">
              <div className="relative">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => handleSearch(e.target.value)}
                  placeholder="ইনভয়েস নম্বর, কাস্টমার নাম বা বারকোড দিয়ে খুঁজুন..."
                  className="w-full bg-black/30 border border-white/15 rounded-lg py-2.5 px-4 pl-10 text-white placeholder-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <span className="absolute left-3 top-3 text-gray-300">🔍</span>
              </div>
            </div>
            <div className="flex items-center gap-4 ml-6">
              <div className="text-sm text-gray-100">{dateText}</div>
            </div>
          </header>

          {/* মেইন বডি */}
          <main className="flex-1 overflow-y-auto p-6">
            {/* টপ সামারি কার্ডস */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
              <Link href="/items" className={`${glass} rounded-xl p-5 shadow-xl hover:bg-black/40 transition-colors cursor-pointer flex items-center gap-4`}>
                <div className="w-12 h-12 bg-blue-500/30 rounded-full flex items-center justify-center text-blue-300 text-2xl">📦</div>
                <div>
                  <p className="text-sm text-gray-300">মোট স্টক / আইটেম</p>
                  <p className="text-2xl font-bold text-white">{totalStock} আইটেম</p>
                </div>
              </Link>

              <div className={`${glass} rounded-xl p-5 shadow-xl flex items-center gap-4`}>
                <div className="w-12 h-12 bg-green-500/30 rounded-full flex items-center justify-center text-green-300 text-2xl">💵</div>
                <div>
                  <p className="text-sm text-gray-300">আজকের মোট সেলস</p>
                  <p className="text-2xl font-bold text-white">৳ {todaySales}</p>
                </div>
              </div>

              <Link href="/customers" className={`${glass} !border-orange-500/40 rounded-xl p-5 shadow-xl hover:bg-black/40 transition-colors cursor-pointer flex items-center gap-4`}>
                <div className="w-12 h-12 bg-orange-500/30 rounded-full flex items-center justify-center text-orange-300 text-2xl">⚠️</div>
                <div>
                  <p className="text-sm text-gray-300">মোট বাকি</p>
                  <p className="text-2xl font-bold text-orange-400">৳ {totalDue}</p>
                </div>
              </Link>
            </div>

            {/* দুই কলাম লেআউট */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* বাম কলাম: প্রোডাক্ট সার্চ ও লিস্ট */}
              <div className="lg:col-span-7">
                <div className={`${glass} rounded-xl p-5 shadow-xl h-full flex flex-col`}>
                  <h2 className="font-bold text-lg text-white mb-4">পণ্য খুঁজুন বা বারকোড স্ক্যান করুন</h2>

                  {/* স্ক্যানার বাটন সহ সার্চ বার */}
                  <div className="flex gap-2 mb-4">
                    <div className="relative flex-1">
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => handleSearch(e.target.value)}
                        className="w-full bg-black/30 border border-white/15 p-3 pl-10 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-white placeholder-gray-300"
                        placeholder="পণ্যের নাম বা সিরিয়াল/বারকোড নম্বর লিখুন..."
                      />
                      <span className="absolute left-3 top-3.5 text-gray-300">🔍</span>
                    </div>
                    <button
                      type="button"
                      onClick={startScanner}
                      className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-3 rounded-lg flex items-center justify-center font-bold whitespace-nowrap shadow-lg shadow-blue-500/30"
                    >
                      📷 স্ক্যান
                    </button>
                  </div>

                  <div className="space-y-3 overflow-y-auto flex-1 pr-2">
                    {searchResults.map((res, index) => (
                      <div
                        key={`${res.type}-${res.serial_id ?? res.product_id}-${index}`}
                        className="flex items-center justify-between p-4 bg-black/30 border border-white/10 rounded-lg hover:bg-black/40 transition-colors"
                      >
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 bg-white/10 rounded-lg flex items-center justify-center text-xl">💻</div>
                          <div>
                            <p className="font-bold text-white">{res.name}</p>
                            <p className="text-xs text-gray-300">সিরিয়াল: {res.serial_no || 'N/A'}</p>
                            <p className="text-xs text-gray-300">স্টক: {res.stock_qty || 1} টি</p>
                          </div>
                        </div>
                        <div className="text-right flex items-center gap-4">
                          <p className="font-bold text-blue-300 text-lg">৳ {res.sell_price}</p>
                          <button
                            type="button"
                            onClick={() => addToCart(res)}
                            className="px-3 py-1.5 bg-blue-600/30 text-blue-200 border border-blue-500/40 rounded-lg text-sm font-semibold hover:bg-blue-600/50 active:scale-95 transition"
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
                <div className={`${glass} rounded-xl shadow-xl h-full flex flex-col`}>
                  <div className="p-5 border-b border-white/10 flex justify-between items-center">
                    <h2 className="font-bold text-lg text-white">শর্পিং কার্ট</h2>
                    <button type="button" onClick={() => setCart([])} className="text-red-400 hover:text-red-300 text-sm font-semibold">
                      🗑️ কার্ট খালি করুন
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto p-5">
                    {cart.length === 0 ? (
                      <div className="text-center py-12 text-gray-300">
                        <div className="text-5xl mb-4">🛒</div>
                        <p>কার্ট খালি</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {cart.map((item, index) => (
                          <div key={index} className="flex items-center justify-between border-b border-white/10 pb-3">
                            <div>
                              <p className="font-bold text-white text-sm">{item.name}</p>
                              <p className="text-xs text-gray-300">{item.serial_no || `৳ ${item.sell_price} x ${item.qty}`}</p>
                            </div>
                            <div className="text-right">
                              <p className="font-bold text-blue-300">৳ {item.sell_price * item.qty}</p>
                              <button type="button" onClick={() => removeFromCart(index)} className="text-xs text-red-400 hover:text-red-300">
                                মুছুন
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* কার্ট ফর্ম */}
                  <div className="p-5 bg-black/30 border-t border-white/10 rounded-b-xl">
                    <div className="grid grid-cols-2 gap-4 mb-4">
                      <div>
                        <label className="block text-xs font-semibold text-gray-200 mb-1">রনি ভাই কাস্টমারের নাম কি?</label>
                        <input type="text" value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="w-full bg-black/30 border border-white/15 p-2 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500" placeholder="যেমন: রাসেল" />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-200 mb-1">রনি ভাই কাস্টমারের মোবাইল নাম্বার?</label>
                        <input type="text" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} className="w-full bg-black/30 border border-white/15 p-2 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500" placeholder="017..." />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4 mb-4">
                      <div>
                        <label className="block text-xs font-semibold text-gray-200 mb-1">রনি ভাই কোনো ডিসকাউন্ট দিবেন কি?</label>
                        <input type="number" value={discount} onChange={(e) => setDiscount(e.target.value)} className="w-full bg-black/30 border border-white/15 p-2 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500" placeholder="৳ ০" />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-200 mb-1">ভাই পেমেন্টটা কিসে নিচ্ছেন?</label>
                        <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="w-full bg-black/30 border border-white/15 p-2 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500">
                          <option className="text-black" value="ক্যাশ">ক্যাশ</option>
                          <option className="text-black" value="বিকাশ">বিকাশ</option>
                          <option className="text-black" value="নগদ">নগদ</option>
                          <option className="text-black" value="ব্যাংক">ব্যাংক</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4 mb-4">
                      <div>
                        <label className="block text-xs font-semibold text-gray-200 mb-1">ওয়ারেন্টি / গ্যারান্টি</label>
                        <input type="text" value={warranty} onChange={(e) => setWarranty(e.target.value)} className="w-full bg-black/30 border border-white/15 p-2 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500" placeholder="1 Year..." />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-200 mb-1">কাস্টমার কত টাকা জমা দিচ্ছে?</label>
                        <input type="number" value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)} className="w-full bg-black/30 border border-white/15 p-2 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500" placeholder="৳ ০" />
                      </div>
                    </div>

                    {/* বাকির তারিখ */}
                    {due > 0 && (
                      <div className="mb-4 p-3 bg-red-500/15 border border-red-500/40 rounded-lg">
                        <label className="block text-xs font-bold text-red-300 mb-1">বাকি পরিশোধের তারিখ (আবশ্যক)</label>
                        <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="w-full bg-black/30 border border-red-500/40 p-2 rounded-lg text-sm text-white focus:outline-none" required />
                      </div>
                    )}

                    {/* নোট */}
                    <div className="mb-4">
                      <label className="block text-xs font-semibold text-gray-200 mb-1">বিশেষ নোট</label>
                      <input type="text" value={specialNote} onChange={(e) => setSpecialNote(e.target.value)} className="w-full bg-black/30 border border-white/15 p-2 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500" placeholder="যেমন:..." />
                    </div>

                    {/* বিল সামারি */}
                    <div className="mt-4 p-4 bg-red-900/50 rounded-xl border border-red-500/40 text-white shadow-inner">
                      <div className="flex justify-between text-sm mb-1 text-gray-200">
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

                    <button
                      type="submit"
                      disabled={loading || cart.length === 0}
                      onClick={handleSale}
                      className={`w-full mt-4 font-bold py-3 rounded-xl transition ${
                        loading || cart.length === 0
                          ? 'bg-gray-600 text-gray-400'
                          : 'bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-500/30'
                      }`}
                    >
                      {loading ? 'প্রসেস হচ্ছে...' : '✔️ বিক্রয় সম্পন্ন করুন'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </main>
        </div>
      </div>

      {/* আলাদা ফাইল থেকে ফুটার কম্পোনেন্ট এখানে বসানো হলো */}
      <Footer />

      {showScanner && (
        <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center p-4 z-50">
          <div className="bg-white p-4 rounded-lg w-full max-w-md">
            <h3 className="text-lg font-bold mb-4 text-center text-black">স্ক্যান করুন</h3>
            <div id="reader" className="w-full"></div>
            <button type="button" onClick={() => setShowScanner(false)} className="w-full mt-4 bg-red-500 text-white py-2 rounded">
              বাতিল
            </button>
          </div>
        </div>
      )}
    </div>
  );
}'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { supabase } from '../supabase';
import Footer from '../components/Footer'; // ফুটার কম্পোনেন্ট ইমপোর্ট করা হলো

// গ্লাস ডিজাইনের কমন স্টাইল
const glass = 'bg-black/30 backdrop-blur-[3px] border border-white/15';

// বাংলাদেশের আজকের তারিখ
const getLocalDate = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export default function Dashboard() {
  const router = useRouter();
  const [showScanner, setShowScanner] = useState(false);
  const [loading, setLoading] = useState(false);

  // লাইভ তারিখ ও সময়
  const [now, setNow] = useState<Date | null>(null);

  // ড্যাশবোর্ড সামারি
  const [totalStock, setTotalStock] = useState(0);
  const [todaySales, setTodaySales] = useState(0);
  const [totalDue, setTotalDue] = useState(0);

  // সার্চ স্টেট
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);

  // কার্ট সিস্টেম স্টেট
  const [cart, setCart] = useState<any[]>([]);

  // পেমেন্ট ও কাস্টমার স্টেট
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [discount, setDiscount] = useState('0');
  const [paidAmount, setPaidAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('ক্যাশ');
  const [warranty, setWarranty] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [specialNote, setSpecialNote] = useState('');

  // ক্যালকুলেশন
  const subTotal = cart.reduce((sum, item) => sum + item.sell_price * item.qty, 0);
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

  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  const fetchDashboardData = async () => {
    const { data: stockData } = await supabase.from('products').select('stock_qty');
    if (stockData) {
      const total = stockData.reduce((sum, item) => sum + (item.stock_qty || 0), 0);
      setTotalStock(total);
    }

    const today = getLocalDate();
    const { data: salesData } = await supabase.from('sales').select('total_amount').eq('sale_date', today);
    if (salesData) {
      const totalSales = salesData.reduce((sum, sale) => sum + (sale.total_amount || 0), 0);
      setTodaySales(totalSales);
    }

    const { data: dueData } = await supabase.from('sales').select('due_amount');
    if (dueData) {
      const dueSum = dueData.reduce((sum, sale) => sum + (sale.due_amount || 0), 0);
      setTotalDue(dueSum);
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
      serials.forEach((s) => {
        defaultResults.push({
          type: 'serial',
          serial_id: s.id,
          serial_no: s.serial_no,
          product_id: (s.products as any).id,
          name: (s.products as any).name,
          sell_price: (s.products as any).sell_price,
          purchase_price: (s.products as any).purchase_price,
          status: s.status,
        });
      });
    }

    if (products) {
      products.forEach((p) => {
        defaultResults.push({
          type: 'quantity',
          product_id: p.id,
          name: p.name,
          sell_price: p.sell_price,
          purchase_price: p.purchase_price,
          stock_qty: p.stock_qty,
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
      .select(`id, name, sell_price, purchase_price, stock_qty, track_serial, product_serials ( id, serial_no, status )`)
      .ilike('name', `%${query}%`)
      .limit(5);

    const combinedResults: any[] = [];

    if (serials) {
      serials.forEach((s) => {
        combinedResults.push({
          type: 'serial',
          serial_id: s.id,
          serial_no: s.serial_no,
          product_id: (s.products as any).id,
          name: (s.products as any).name,
          sell_price: (s.products as any).sell_price,
          purchase_price: (s.products as any).purchase_price,
          status: s.status,
        });
      });
    }

    if (products) {
      products.forEach((p) => {
        if (p.track_serial) {
          p.product_serials.forEach((s: any) => {
            if (s.status === 'in_stock' && !combinedResults.find((r) => r.serial_no === s.serial_no)) {
              combinedResults.push({
                type: 'serial',
                serial_id: s.id,
                serial_no: s.serial_no,
                product_id: p.id,
                name: p.name,
                sell_price: p.sell_price,
                purchase_price: p.purchase_price,
                status: s.status,
              });
            }
          });
        } else {
          if (!combinedResults.find((r) => r.product_id === p.id && r.type === 'quantity')) {
            combinedResults.push({
              type: 'quantity',
              product_id: p.id,
              name: p.name,
              sell_price: p.sell_price,
              purchase_price: p.purchase_price,
              stock_qty: p.stock_qty,
            });
          }
        }
      });
    }

    setSearchResults(combinedResults);
  };

  const addToCart = (product: any) => {
    if (!product) return;

    if (product.type === 'serial') {
      if (product.status === 'sold') return alert('এই সিরিয়ালটি ইতিমধ্যে বিক্রি হয়ে গেছে!');
      if (cart.some((item) => item.serial_no === product.serial_no)) return alert('এই সিরিয়ালটি ইতিমধ্যে কার্টে আছে!');

      setCart((prev) => [
        ...prev,
        {
          type: 'serial',
          product_id: product.product_id,
          serial_id: product.serial_id,
          serial_no: product.serial_no,
          name: product.name,
          purchase_price: product.purchase_price,
          sell_price: product.sell_price,
          qty: 1,
        },
      ]);
      return;
    }

    const inCart = cart.find((item) => item.type === 'quantity' && item.product_id === product.product_id);
    const currentQty = inCart ? inCart.qty : 0;

    if (product.stock_qty !== undefined && currentQty + 1 > product.stock_qty) {
      return alert('স্টকে এর বেশি পণ্য নেই!');
    }

    if (inCart) {
      setCart((prev) =>
        prev.map((item) =>
          item.type === 'quantity' && item.product_id === product.product_id
            ? { ...item, qty: item.qty + 1 }
            : item
        )
      );
    } else {
      setCart((prev) => [
        ...prev,
        {
          type: 'quantity',
          product_id: product.product_id,
          name: product.name,
          purchase_price: product.purchase_price,
          sell_price: product.sell_price,
          qty: 1,
        },
      ]);
    }
  };

  const removeFromCart = (index: number) => {
    setCart((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return alert('কার্টে কোনো পণ্য নেই!');
    if (due > 0 && !dueDate) return alert('বাকি টাকা থাকলে পরিশোধের তারিখ দেওয়া বাধ্যতামূলক!');

    setLoading(true);

    try {
      let customerId = null;
      if (customerName.trim() !== '') {
        const { data: cData } = await supabase
          .from('customers')
          .insert([{ name: customerName, phone: customerPhone }])
          .select()
          .single();
        if (cData) customerId = cData.id;
      }

      const today = getLocalDate();

      const { data: saleData, error: saleError } = await supabase
        .from('sales')
        .insert([
          {
            customer_id: customerId,
            sale_date: today,
            total_amount: grandTotal,
            total_cost: cart.reduce((sum, item) => sum + item.purchase_price * item.qty, 0),
            discount_amount: discountAmount,
            paid_amount: paid,
            due_amount: due,
            due_date: due > 0 ? dueDate : null,
            note: specialNote,
          },
        ])
        .select()
        .single();

      if (saleError) throw saleError;

      const saleItems = cart.map((item) => ({
        sale_id: saleData.id,
        product_id: item.product_id,
        serial_id: item.type === 'serial' ? item.serial_id : null,
        qty: item.qty,
        unit_price: item.sell_price,
        total_price: item.sell_price * item.qty,
        unit_cost: item.purchase_price,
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

      alert('বিক্রয় সফলভাবে সম্পন্ন হয়েছে!');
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
    const scanner = new Html5QrcodeScanner('reader', { fps: 10, qrbox: { width: 250, height: 250 } }, false);
    scanner.render(
      (decodedText) => {
        handleSearch(decodedText);
        setShowScanner(false);
        scanner.clear();
      },
      (error) => {}
    );
  };

  const dateText = now
    ? `${now.toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Dhaka' })} | ${now.toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'Asia/Dhaka' })}`
    : '';

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-[#0f172a] text-white relative font-sans">
      {/* ব্যাকগ্রাউন্ড ছবি */}
      <div
        className="absolute inset-0 z-0"
        style={{ backgroundImage: "url('/bg-banner.jpg')", backgroundSize: 'cover', backgroundPosition: 'center', opacity: 0.6 }}
      ></div>
      <div
        className="absolute inset-0 z-0"
        style={{ background: 'linear-gradient(to bottom, rgba(15,23,42,0.30), rgba(15,23,42,0.05) 50%, rgba(15,23,42,0.50))' }}
      ></div>

      {/* সাইডবার + মেইন কন্টেন্ট */}
      <div className="relative z-10 flex flex-1 min-h-0">
        {/* সাইডবার */}
        <aside className={`w-64 ${glass} border-y-0 border-l-0 flex flex-col shadow-2xl`}>
          <div className="p-5 border-b border-white/10 flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center text-white font-bold text-xl shadow-lg">M</div>
            <div>
              <h1 className="font-bold text-white text-sm tracking-wide">Marium Computer</h1>
              <p className="text-xs text-gray-300">POS & Inventory System</p>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto py-4 px-2">
            <nav className="space-y-1">
              <Link href="/dashboard" className="flex items-center gap-3 px-4 py-3 bg-blue-600/30 text-blue-300 font-medium rounded-lg border border-blue-500/40">
                <span className="text-lg">🏠</span> Dashboard
              </Link>
              <Link href="/sales" className="flex items-center gap-3 px-4 py-3 text-gray-200 hover:bg-white/10 hover:text-white rounded-lg transition-colors">
                <span className="text-lg">🧾</span> Sales History
              </Link>
              <Link href="/items" className="flex items-center gap-3 px-4 py-3 text-gray-200 hover:bg-white/10 hover:text-white rounded-lg transition-colors">
                <span className="text-lg">📋</span> Total Items
              </Link>
              <Link href="/stock" className="flex items-center gap-3 px-4 py-3 text-gray-200 hover:bg-white/10 hover:text-white rounded-lg transition-colors">
                <span className="text-lg">📦</span> Stock & Inventory
              </Link>
              <Link href="/customers" className="flex items-center gap-3 px-4 py-3 text-gray-200 hover:bg-white/10 hover:text-white rounded-lg transition-colors">
                <span className="text-lg">👥</span> Customer Ledger
              </Link>
            </nav>
          </div>
        </aside>

        {/* মেইন কন্টেন্ট */}
        <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
          {/* টপ বার */}
          <header className={`${glass} border-x-0 border-t-0 p-4 flex justify-between items-center`}>
            <div className="flex-1 max-w-2xl">
              <div className="relative">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => handleSearch(e.target.value)}
                  placeholder="ইনভয়েস নম্বর, কাস্টমার নাম বা বারকোড দিয়ে খুঁজুন..."
                  className="w-full bg-black/30 border border-white/15 rounded-lg py-2.5 px-4 pl-10 text-white placeholder-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <span className="absolute left-3 top-3 text-gray-300">🔍</span>
              </div>
            </div>
            <div className="flex items-center gap-4 ml-6">
              <div className="text-sm text-gray-100">{dateText}</div>
            </div>
          </header>

          {/* মেইন বডি */}
          <main className="flex-1 overflow-y-auto p-6">
            {/* টপ সামারি কার্ডস */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
              <Link href="/items" className={`${glass} rounded-xl p-5 shadow-xl hover:bg-black/40 transition-colors cursor-pointer flex items-center gap-4`}>
                <div className="w-12 h-12 bg-blue-500/30 rounded-full flex items-center justify-center text-blue-300 text-2xl">📦</div>
                <div>
                  <p className="text-sm text-gray-300">মোট স্টক / আইটেম</p>
                  <p className="text-2xl font-bold text-white">{totalStock} আইটেম</p>
                </div>
              </Link>

              <div className={`${glass} rounded-xl p-5 shadow-xl flex items-center gap-4`}>
                <div className="w-12 h-12 bg-green-500/30 rounded-full flex items-center justify-center text-green-300 text-2xl">💵</div>
                <div>
                  <p className="text-sm text-gray-300">আজকের মোট সেলস</p>
                  <p className="text-2xl font-bold text-white">৳ {todaySales}</p>
                </div>
              </div>

              <Link href="/customers" className={`${glass} !border-orange-500/40 rounded-xl p-5 shadow-xl hover:bg-black/40 transition-colors cursor-pointer flex items-center gap-4`}>
                <div className="w-12 h-12 bg-orange-500/30 rounded-full flex items-center justify-center text-orange-300 text-2xl">⚠️</div>
                <div>
                  <p className="text-sm text-gray-300">মোট বাকি</p>
                  <p className="text-2xl font-bold text-orange-400">৳ {totalDue}</p>
                </div>
              </Link>
            </div>

            {/* দুই কলাম লেআউট */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* বাম কলাম: প্রোডাক্ট সার্চ ও লিস্ট */}
              <div className="lg:col-span-7">
                <div className={`${glass} rounded-xl p-5 shadow-xl h-full flex flex-col`}>
                  <h2 className="font-bold text-lg text-white mb-4">পণ্য খুঁজুন বা বারকোড স্ক্যান করুন</h2>

                  {/* স্ক্যানার বাটন সহ সার্চ বার */}
                  <div className="flex gap-2 mb-4">
                    <div className="relative flex-1">
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => handleSearch(e.target.value)}
                        className="w-full bg-black/30 border border-white/15 p-3 pl-10 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-white placeholder-gray-300"
                        placeholder="পণ্যের নাম বা সিরিয়াল/বারকোড নম্বর লিখুন..."
                      />
                      <span className="absolute left-3 top-3.5 text-gray-300">🔍</span>
                    </div>
                    <button
                      type="button"
                      onClick={startScanner}
                      className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-3 rounded-lg flex items-center justify-center font-bold whitespace-nowrap shadow-lg shadow-blue-500/30"
                    >
                      📷 স্ক্যান
                    </button>
                  </div>

                  <div className="space-y-3 overflow-y-auto flex-1 pr-2">
                    {searchResults.map((res, index) => (
                      <div
                        key={`${res.type}-${res.serial_id ?? res.product_id}-${index}`}
                        className="flex items-center justify-between p-4 bg-black/30 border border-white/10 rounded-lg hover:bg-black/40 transition-colors"
                      >
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 bg-white/10 rounded-lg flex items-center justify-center text-xl">💻</div>
                          <div>
                            <p className="font-bold text-white">{res.name}</p>
                            <p className="text-xs text-gray-300">সিরিয়াল: {res.serial_no || 'N/A'}</p>
                            <p className="text-xs text-gray-300">স্টক: {res.stock_qty || 1} টি</p>
                          </div>
                        </div>
                        <div className="text-right flex items-center gap-4">
                          <p className="font-bold text-blue-300 text-lg">৳ {res.sell_price}</p>
                          <button
                            type="button"
                            onClick={() => addToCart(res)}
                            className="px-3 py-1.5 bg-blue-600/30 text-blue-200 border border-blue-500/40 rounded-lg text-sm font-semibold hover:bg-blue-600/50 active:scale-95 transition"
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
                <div className={`${glass} rounded-xl shadow-xl h-full flex flex-col`}>
                  <div className="p-5 border-b border-white/10 flex justify-between items-center">
                    <h2 className="font-bold text-lg text-white">শর্পিং কার্ট</h2>
                    <button type="button" onClick={() => setCart([])} className="text-red-400 hover:text-red-300 text-sm font-semibold">
                      🗑️ কার্ট খালি করুন
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto p-5">
                    {cart.length === 0 ? (
                      <div className="text-center py-12 text-gray-300">
                        <div className="text-5xl mb-4">🛒</div>
                        <p>কার্ট খালি</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {cart.map((item, index) => (
                          <div key={index} className="flex items-center justify-between border-b border-white/10 pb-3">
                            <div>
                              <p className="font-bold text-white text-sm">{item.name}</p>
                              <p className="text-xs text-gray-300">{item.serial_no || `৳ ${item.sell_price} x ${item.qty}`}</p>
                            </div>
                            <div className="text-right">
                              <p className="font-bold text-blue-300">৳ {item.sell_price * item.qty}</p>
                              <button type="button" onClick={() => removeFromCart(index)} className="text-xs text-red-400 hover:text-red-300">
                                মুছুন
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* কার্ট ফর্ম */}
                  <div className="p-5 bg-black/30 border-t border-white/10 rounded-b-xl">
                    <div className="grid grid-cols-2 gap-4 mb-4">
                      <div>
                        <label className="block text-xs font-semibold text-gray-200 mb-1">রনি ভাই কাস্টমারের নাম কি?</label>
                        <input type="text" value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="w-full bg-black/30 border border-white/15 p-2 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500" placeholder="যেমন: রাসেল" />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-200 mb-1">রনি ভাই কাস্টমারের মোবাইল নাম্বার?</label>
                        <input type="text" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} className="w-full bg-black/30 border border-white/15 p-2 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500" placeholder="017..." />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4 mb-4">
                      <div>
                        <label className="block text-xs font-semibold text-gray-200 mb-1">রনি ভাই কোনো ডিসকাউন্ট দিবেন কি?</label>
                        <input type="number" value={discount} onChange={(e) => setDiscount(e.target.value)} className="w-full bg-black/30 border border-white/15 p-2 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500" placeholder="৳ ০" />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-200 mb-1">ভাই পেমেন্টটা কিসে নিচ্ছেন?</label>
                        <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="w-full bg-black/30 border border-white/15 p-2 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500">
                          <option className="text-black" value="ক্যাশ">ক্যাশ</option>
                          <option className="text-black" value="বিকাশ">বিকাশ</option>
                          <option className="text-black" value="নগদ">নগদ</option>
                          <option className="text-black" value="ব্যাংক">ব্যাংক</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4 mb-4">
                      <div>
                        <label className="block text-xs font-semibold text-gray-200 mb-1">ওয়ারেন্টি / গ্যারান্টি</label>
                        <input type="text" value={warranty} onChange={(e) => setWarranty(e.target.value)} className="w-full bg-black/30 border border-white/15 p-2 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500" placeholder="1 Year..." />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-200 mb-1">কাস্টমার কত টাকা জমা দিচ্ছে?</label>
                        <input type="number" value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)} className="w-full bg-black/30 border border-white/15 p-2 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500" placeholder="৳ ০" />
                      </div>
                    </div>

                    {/* বাকির তারিখ */}
                    {due > 0 && (
                      <div className="mb-4 p-3 bg-red-500/15 border border-red-500/40 rounded-lg">
                        <label className="block text-xs font-bold text-red-300 mb-1">বাকি পরিশোধের তারিখ (আবশ্যক)</label>
                        <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="w-full bg-black/30 border border-red-500/40 p-2 rounded-lg text-sm text-white focus:outline-none" required />
                      </div>
                    )}

                    {/* নোট */}
                    <div className="mb-4">
                      <label className="block text-xs font-semibold text-gray-200 mb-1">বিশেষ নোট</label>
                      <input type="text" value={specialNote} onChange={(e) => setSpecialNote(e.target.value)} className="w-full bg-black/30 border border-white/15 p-2 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500" placeholder="যেমন:..." />
                    </div>

                    {/* বিল সামারি */}
                    <div className="mt-4 p-4 bg-red-900/50 rounded-xl border border-red-500/40 text-white shadow-inner">
                      <div className="flex justify-between text-sm mb-1 text-gray-200">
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

                    <button
                      type="submit"
                      disabled={loading || cart.length === 0}
                      onClick={handleSale}
                      className={`w-full mt-4 font-bold py-3 rounded-xl transition ${
                        loading || cart.length === 0
                          ? 'bg-gray-600 text-gray-400'
                          : 'bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-500/30'
                      }`}
                    >
                      {loading ? 'প্রসেস হচ্ছে...' : '✔️ বিক্রয় সম্পন্ন করুন'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </main>
        </div>
      </div>

      {/* আলাদা ফাইল থেকে ফুটার কম্পোনেন্ট এখানে বসানো হলো */}
      <Footer />

      {showScanner && (
        <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center p-4 z-50">
          <div className="bg-white p-4 rounded-lg w-full max-w-md">
            <h3 className="text-lg font-bold mb-4 text-center text-black">স্ক্যান করুন</h3>
            <div id="reader" className="w-full"></div>
            <button type="button" onClick={() => setShowScanner(false)} className="w-full mt-4 bg-red-500 text-white py-2 rounded">
              বাতিল
            </button>
          </div>
        </div>
      )}
    </div>
  );
}