'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { supabase } from '../supabase';

// বাংলাদেশের আজকের তারিখ
const getToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' });

// পণ্যটি স্টকে নেই কিনা
const isOutOfStock = (p: any) => p.type === 'serial' ? p.status === 'sold' : (p.stock_qty ?? 0) <= 0;

// গ্লাস ডিজাইন
const glass = "bg-white/60 backdrop-blur-[2px] border border-white/90 rounded-xl shadow-sm";
const field = "w-full bg-white/80 border-2 border-slate-300 rounded-lg px-3 py-2.5 text-lg text-gray-900";
const label = "block text-lg font-semibold text-gray-900 mb-1";
const menu = "flex items-center gap-2 px-3 py-3 rounded-lg text-xl text-gray-900 hover:bg-white/60";

export default function Dashboard() {
  const router = useRouter();
  const [showScanner, setShowScanner] = useState(false);
  const [loading, setLoading] = useState(false);
  const [todayText, setTodayText] = useState('');

  const [totalStock, setTotalStock] = useState(0);
  const [todaySale, setTodaySale] = useState(0);
  const [todayProfit, setTodayProfit] = useState(0);
  const [totalDue, setTotalDue] = useState(0);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);

  const [cart, setCart] = useState<any[]>([]);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [discount, setDiscount] = useState('0');
  const [paidAmount, setPaidAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('ক্যাশ');
  const [warranty, setWarranty] = useState('');
  const [dueDate, setDueDate] = useState('');

  const subTotal = cart.reduce((sum, item) => sum + (item.sell_price * item.qty), 0);
  const discountAmount = Number(discount) || 0;
  const grandTotal = subTotal - discountAmount;
  const paid = Number(paidAmount) || 0;
  const due = grandTotal - paid;

  useEffect(() => {
    const savedCart = localStorage.getItem('marium_cart');
    if (savedCart) setCart(JSON.parse(savedCart));
    setTodayText(new Date().toLocaleDateString('bn-BD', { day: '2-digit', month: 'long', year: 'numeric', timeZone: 'Asia/Dhaka' }));
    fetchAvailableProducts();
    fetchDashboardData();
  }, []);

  useEffect(() => {
    localStorage.setItem('marium_cart', JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    if (!showScanner) return;
    const scanner = new Html5QrcodeScanner("reader", { fps: 10, qrbox: { width: 250, height: 250 } }, false);
    scanner.render(
      (decodedText) => {
        handleSearch(decodedText);
        setShowScanner(false);
      },
      () => {}
    );
    return () => {
      scanner.clear().catch(() => {});
    };
  }, [showScanner]);

  const fetchDashboardData = async () => {
    const { data: stockData } = await supabase.from('products').select('stock_qty');
    if (stockData) {
      setTotalStock(stockData.reduce((sum, item) => sum + (item.stock_qty || 0), 0));
    }

    const { data: salesData } = await supabase.from('sales').select('total_amount, total_cost').eq('sale_date', getToday());
    if (salesData) {
      setTodaySale(salesData.reduce((sum, sale) => sum + (sale.total_amount || 0), 0));
      setTodayProfit(salesData.reduce((sum, sale) => sum + (sale.total_amount - sale.total_cost), 0));
    }

    const { data: dueData } = await supabase.from('sales').select('due_amount');
    if (dueData) {
      setTotalDue(dueData.reduce((sum, sale) => sum + (sale.due_amount || 0), 0));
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
      .select(`id, name, sell_price, purchase_price, stock_qty, track_serial, product_serials ( id, serial_no, status )`)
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
                serial_id: s.id,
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

    // স্টকে থাকা পণ্য আগে, স্টক আউট পরে
    combinedResults.sort((a, b) => Number(isOutOfStock(a)) - Number(isOutOfStock(b)));
    setSearchResults(combinedResults);
  };

  const addToCart = (product: any) => {
    if (isOutOfStock(product)) return alert("এই পণ্যটি স্টক আউট!");

    if (product.type === 'serial') {
      if (cart.find(item => item.serial_no === product.serial_no)) return alert("এই সিরিয়ালটি ইতিমধ্যে কার্টে আছে!");

      setCart([...cart, {
        type: 'serial',
        product_id: product.product_id,
        serial_id: product.serial_id,
        serial_no: product.serial_no,
        name: product.name,
        purchase_price: product.purchase_price,
        sell_price: product.sell_price,
        qty: 1
      }]);
      return;
    }

    const index = cart.findIndex(item => item.type === 'quantity' && item.product_id === product.product_id);
    const newQty = index > -1 ? cart[index].qty + 1 : 1;

    if (newQty > product.stock_qty) {
      if (!confirm("স্টকে যতটুকু আছে তার চেয়ে বেশি বিক্রি করছেন। আপনি কি নিশ্চিত?")) return;
    }

    if (index > -1) {
      const newCart = [...cart];
      newCart[index] = { ...newCart[index], qty: newQty };
      setCart(newCart);
    } else {
      setCart([...cart, {
        type: 'quantity',
        product_id: product.product_id,
        name: product.name,
        purchase_price: product.purchase_price,
        sell_price: product.sell_price,
        qty: 1
      }]);
    }
  };

  const removeFromCart = (index: number) => {
    const newCart = [...cart];
    newCart.splice(index, 1);
    setCart(newCart);
  };

  const handleSale = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (cart.length === 0) return alert("কার্টে কোনো পণ্য নেই!");
    if (due > 0 && !dueDate) return alert("বাকি টাকা থাকলে পরিশোধের তারিখ দেওয়া বাধ্যতামূলক!");

    setLoading(true);

    try {
      let customerId = null;
      if (customerName.trim() !== '') {
        const { data: cData } = await supabase.from('customers').insert([{ name: customerName, phone: customerPhone }]).select().single();
        if (cData) customerId = cData.id;
      }

      const { data: saleData, error: saleError } = await supabase.from('sales').insert([{
        customer_id: customerId,
        sale_date: getToday(),
        total_amount: grandTotal,
        total_cost: cart.reduce((sum, item) => sum + (item.purchase_price * item.qty), 0),
        discount_amount: discountAmount,
        paid_amount: paid,
        due_amount: due,
        due_date: due > 0 ? dueDate : null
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

      const { error: itemsError } = await supabase.from('sale_items').insert(saleItems);
      if (itemsError) throw itemsError;

      for (const item of cart) {
        if (item.type === 'serial') {
          await supabase.from('product_serials').update({ status: 'sold', sale_id: saleData.id }).eq('id', item.serial_id);
        }

        const { data: product } = await supabase.from('products').select('stock_qty').eq('id', item.product_id).single();
        if (product) {
          await supabase.from('products').update({ stock_qty: product.stock_qty - item.qty }).eq('id', item.product_id);
        }
      }

      alert("বিক্রয় সফলভাবে সম্পন্ন হয়েছে!");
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

  return (
    <div className="flex flex-col h-screen overflow-hidden relative bg-[#a9dbe0] text-lg">
      {/* ব্যাকগ্রাউন্ড ছবি */}
      <div
        className="absolute inset-0 z-0"
        style={{ backgroundImage: "url('/bg-banner.jpg')", backgroundSize: "cover", backgroundPosition: "center" }}
      ></div>

      <div className="relative z-10 flex flex-col h-full p-2 gap-2">
        {/* টপ বার */}
        <header className={`${glass} p-3 flex items-center justify-between gap-3`}>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center text-white font-bold text-2xl">M</div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Marium Computer - POS</h1>
              <p className="text-base text-gray-800">Marium Computer hamar dokan 🥺</p>
            </div>
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => handleSearch(e.target.value)}
            placeholder="🔍 পণ্য বা সিরিয়াল খুঁজুন..."
            className={`${field} max-w-md`}
          />
          <div className="flex items-center gap-3">
            <span className="text-xl text-gray-900">{todayText}</span>
            <span className="bg-green-100/80 text-green-800 px-3 py-1 rounded-full font-semibold">● অনলাইন</span>
          </div>
        </header>

        <div className="flex flex-1 gap-2 min-h-0">
          {/* সাইডবার */}
          <aside className="w-52 shrink-0 bg-white/45 backdrop-blur-[2px] border border-white/90 rounded-xl p-2 overflow-y-auto">
            <nav className="space-y-2">
              <Link href="/dashboard" className="flex items-center gap-2 px-3 py-3 rounded-lg text-xl bg-blue-100/90 text-blue-800 font-bold">🏠 ড্যাশবোর্ড</Link>
              <Link href="#" className={menu}>🛒 পণ্য বিক্রয়</Link>
              <Link href="/stock" className={menu}>📦 নতুন স্টক</Link>
              <Link href="#" className={menu}>👥 কাস্টমার</Link>
              <Link href="/items" className={menu}>📋 মোট আইটেম</Link>
            </nav>
          </aside>

          <main className="flex-1 overflow-y-auto min-w-0">
            {/* তিনটি কার্ড */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
              <Link href="/items" className={`${glass} !border-blue-500 p-4 block hover:bg-white/85 cursor-pointer`}>
                <p className="text-xl text-gray-800">📦 মোট স্টক</p>
                <p className="text-4xl font-bold text-gray-900">{totalStock} আইটেম</p>
                <p className="text-lg text-blue-800">ক্লিক করে তালিকা দেখুন →</p>
              </Link>
              <div className={`${glass} !border-green-600 p-4`}>
                <p className="text-xl text-gray-800">💵 আজকের মোট সেলস</p>
                <p className="text-4xl font-bold text-gray-900">৳ {todaySale}</p>
                <p className="text-lg text-green-800">প্রফিট: ৳ {todayProfit}</p>
              </div>
              <div className={`${glass} !border-amber-600 p-4`}>
                <p className="text-xl text-gray-800">⚠️ মোট বাকি</p>
                <p className="text-4xl font-bold text-gray-900">৳ {totalDue}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
              {/* পণ্য তালিকা */}
              <section className={`${glass} p-4 self-start`}>
                <h2 className="text-2xl font-bold text-gray-900 mb-3">পণ্য খুঁজুন বা বারকোড স্ক্যান করুন</h2>
                <div className="flex gap-2 mb-3">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => handleSearch(e.target.value)}
                    className={field}
                    placeholder="🔍 পণ্যের নাম বা সিরিয়াল নম্বর..."
                  />
                  <button type="button" onClick={() => setShowScanner(true)} className="shrink-0 bg-blue-600 text-white text-xl px-5 rounded-lg font-semibold">স্ক্যান</button>
                </div>

                <div className="space-y-2">
                  {searchResults.map((res, index) => {
                    const out = isOutOfStock(res);
                    return (
                      <div key={index} className={`flex items-center justify-between gap-2 p-3 border-2 rounded-xl transition ${out ? 'bg-red-100/90 border-red-500' : 'bg-white/60 border-white hover:bg-white/85'}`}>
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="text-3xl">{out ? '❌' : '💻'}</span>
                          <div className="min-w-0">
                            <p className={`text-xl font-bold ${out ? 'text-red-800' : 'text-gray-900'}`}>{res.name}</p>
                            <p className="text-base text-gray-800">
                              সিরিয়াল: {res.serial_no || 'N/A'} | স্টক: {out ? 0 : res.type === 'serial' ? 1 : res.stock_qty} টি
                            </p>
                            {out && <p className="text-lg font-bold text-red-700">স্টক আউট! এই আইটেমটি আর নেই</p>}
                          </div>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <p className={`text-xl font-bold ${out ? 'text-red-800' : 'text-blue-800'}`}>৳ {res.sell_price}</p>
                          <button
                            type="button"
                            disabled={out}
                            onClick={() => addToCart(res)}
                            className={`px-3 py-2 rounded-lg font-bold ${out ? 'bg-red-600 text-white cursor-not-allowed' : 'bg-blue-100/90 text-blue-800 hover:bg-blue-200'}`}
                          >
                            {out ? 'স্টক আউট' : '+ কার্টে যোগ করুন'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* কার্ট */}
              <section className={`${glass} p-4 self-start`}>
                <div className="flex justify-between items-center border-b border-white pb-2">
                  <h2 className="text-2xl font-bold text-gray-900">শপিং কার্ট</h2>
                  <button type="button" onClick={() => setCart([])} className="text-red-700 font-bold">🗑️ কার্ট খালি করুন</button>
                </div>

                <div className="py-2 max-h-64 overflow-y-auto">
                  {cart.length === 0 ? (
                    <div className="text-center py-4 text-gray-700">
                      <div className="text-4xl">🛒</div>
                      <p className="text-xl">কার্ট খালি</p>
                    </div>
                  ) : (
                    cart.map((item, index) => (
                      <div key={index} className="flex items-center gap-2 border-b border-white py-2 text-gray-900">
                        <div className="flex-1 min-w-0">
                          <p className="text-xl font-bold">{item.name}</p>
                          <p className="text-base text-gray-800">{item.serial_no || 'N/A'}</p>
                        </div>
                        <span className="w-10 text-center text-xl font-semibold">{item.qty}</span>
                        <span className="w-28 text-right text-xl font-bold">৳ {item.sell_price * item.qty}</span>
                        <button type="button" onClick={() => removeFromCart(index)} className="text-2xl">🗑️</button>
                      </div>
                    ))
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3 items-end">
                  <div>
                    <label className={label}>রনি ভাই কাস্টমারের নাম কি?</label>
                    <input type="text" value={customerName} onChange={(e) => setCustomerName(e.target.value)} className={field} placeholder="যেমন: রাসেল" />
                  </div>
                  <div>
                    <label className={label}>রনি ভাই কাস্টমারের মোবাইল নাম্বার?</label>
                    <input type="text" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} className={field} placeholder="017..." />
                  </div>
                  <div>
                    <label className={label}>রনি ভাই কোনো ডিসকাউন্ট দিবেন কি?</label>
                    <input type="number" value={discount} onChange={(e) => setDiscount(e.target.value)} className={field} placeholder="৳ ০" />
                  </div>
                  <div>
                    <label className={label}>ভাই পেমেন্টটা কিসে নিচ্ছেন?</label>
                    <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className={field}>
                      <option value="ক্যাশ">ক্যাশ</option>
                      <option value="বিকাশ">বিকাশ</option>
                      <option value="নগদ">নগদ</option>
                      <option value="ব্যাংক">ব্যাংক</option>
                    </select>
                  </div>
                  <div>
                    <label className={label}>ওয়ারেন্টি / গ্যারান্টি (ম্যানুয়ালি লিখুন)</label>
                    <input type="text" value={warranty} onChange={(e) => setWarranty(e.target.value)} className={field} placeholder="যেমন: 1 Year" />
                  </div>
                  <div>
                    <label className={label}>রনি ভাই কাস্টমার কত টাকা জমা দিচ্ছে?</label>
                    <input type="number" value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)} className={field} placeholder="৳ ০" />
                  </div>
                </div>

                {due > 0 && (
                  <div className="mt-3 p-3 bg-red-50/85 border border-red-300 rounded-lg">
                    <label className="block font-bold text-red-700 mb-1">বাকি পরিশোধের তারিখ (আবশ্যক)</label>
                    <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={field} required />
                  </div>
                )}

                <div className="mt-3 p-4 bg-red-800/90 rounded-xl text-xl text-white">
                  <div className="flex justify-between"><span>সাব-টোটাল:</span><span>৳ {subTotal}</span></div>
                  <div className="flex justify-between text-yellow-300"><span>ডিসকাউন্ট:</span><span>- ৳ {discountAmount}</span></div>
                  <div className="flex justify-between font-bold text-3xl border-t border-red-500 pt-2 mt-2"><span>সর্বমোট:</span><span>৳ {grandTotal}</span></div>
                  <div className="flex justify-between text-green-300"><span>জমা:</span><span>৳ {paid}</span></div>
                  <div className="flex justify-between text-red-200 font-bold"><span>বাকি:</span><span>৳ {due}</span></div>
                </div>

                <button type="button" disabled={loading || cart.length === 0} onClick={handleSale} className={`w-full mt-3 text-2xl font-bold py-3 rounded-lg ${loading || cart.length === 0 ? 'bg-gray-400/90 text-gray-800' : 'bg-blue-700 hover:bg-blue-800 text-white'}`}>
                  {loading ? 'প্রসেস হচ্ছে...' : '✔️ বিক্রয় সম্পন্ন করুন'}
                </button>
              </section>
            </div>
          </main>
        </div>

        {/* চলমান ফুটার */}
        <footer className={`${glass} overflow-hidden py-1`}>
          <p className="footer-marquee">
            <span className="footer-rgb-text">Marium Computer hamar dokan 🥺</span>
          </p>
        </footer>
      </div>

      {showScanner && (
        <div className="fixed inset-0 bg-black/75 flex items-center justify-center p-4 z-50">
          <div className="bg-white p-4 rounded-lg w-full max-w-md text-gray-900">
            <h3 className="text-2xl font-bold mb-3 text-center">স্ক্যান করুন</h3>
            <div id="reader" className="w-full"></div>
            <button type="button" onClick={() => setShowScanner(false)} className="w-full mt-3 bg-red-500 text-white text-xl py-3 rounded-lg">বাতিল</button>
          </div>
        </div>
      )}
    </div>
  );
}