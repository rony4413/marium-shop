'use client';

import { useState, useEffect } from 'react';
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

  // কার্ট সিস্টেম স্টেট
  const [cart, setCart] = useState<any[]>([]);
  
  // সিলেক্টেড প্রোডাক্টের স্টেট (Add to Cart এর আগে)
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

  // কার্ট রিকভারি (Local Storage)
  useEffect(() => {
    const savedCart = localStorage.getItem('marium_cart');
    if (savedCart) {
      setCart(JSON.parse(savedCart));
    }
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

  // সার্চ ফাংশন
  const handleSearch = async (query: string) => {
    setSearchQuery(query);
    if (query.length < 2) {
      setSearchResults([]);
      return;
    }

    // সিরিয়াল ভিত্তিক সার্চ
    const { data: serials } = await supabase
      .from('product_serials')
      .select(`id, serial_no, status, products ( id, name, sell_price, purchase_price, track_serial )`)
      .ilike('serial_no', `%${query}%`)
      .limit(5);

    // কোয়ান্টিটি ভিত্তিক সার্চ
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
          // যদি সিরিয়াল ভিত্তিক হয়, তবে সিরিয়ালগুলো আলাদা করে দেখাবে
          p.product_serials.forEach((s: any) => {
            if (!combinedResults.find(r => r.serial_no === s.serial_no)) {
              combinedResults.push({
                type: 'serial',
                serial_id: s.serial_no, // এখানে সিরিয়াল নাম্বার টেক্সট হিসেবে ধরছি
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
          // কোয়ান্টিটি ভিত্তিক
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

  // সার্চ থেকে প্রোডাক্ট সিলেক্ট করা
  const selectProduct = (result: any) => {
    setSelectedProduct(result);
    setQty('1');
    setSearchQuery('');
    setSearchResults([]);
  };

  // কার্টে অ্যাড করা
  const addToCart = () => {
    if (!selectedProduct) return;

    // সিরিয়াল ভিত্তিক চেক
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
    // কোয়ান্টিটি ভিত্তিক চেক
    else {
      const requestedQty = Number(qty);
      if (requestedQty <= 0) return alert("সঠিক পরিমাণ দিন!");
      
      const existingIndex = cart.findIndex(item => item.type === 'quantity' && item.product_id === selectedProduct.product_id);
      
      if (existingIndex > -1) {
        // যদি আগে থেকেই থাকে, তবে কোয়ান্টিটি বাড়ানো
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

  // লাইভ হিসাব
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
      // ১. কাস্টমার তৈরি (যদি নাম থাকে)
      let customerId = null;
      if (customerName.trim() !== '') {
        const { data: cData } = await supabase.from('customers').insert([{ name: customerName, phone: customerPhone }]).select().single();
        if (cData) customerId = cData.id;
      }

      const today = new Date().toISOString().split('T')[0];
      
      // ২. সেল তৈরি
      const { data: saleData, error: saleError } = await supabase.from('sales').insert([{
        customer_id: customerId,
        sale_date: today,
        total_amount: grandTotal,
        total_cost: cart.reduce((sum, item) => sum + (item.purchase_price * item.qty), 0), // মোট ক্রয়মূল্য
        discount_amount: discountAmount,
        paid_amount: paid,
        due_amount: due,
        due_date: showDueDate ? dueDate : null
      }]).select().single();

      if (saleError) throw saleError;

      // ৩. সেল আইটেম তৈরি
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

      // ৪. সিরিয়াল আপডেট ও স্টক কমানো
      for (const item of cart) {
        if (item.type === 'serial') {
          await supabase.from('product_serials').update({ status: 'sold', sale_id: saleData.id }).eq('id', item.serial_id);
        }
        
        // স্টক আপডেট (সব ধরনের পণ্যের জন্যই)
        const { data: product } = await supabase.from('products').select('stock_qty').eq('id', item.product_id).single();
        if (product) {
          await supabase.from('products').update({ stock_qty: product.stock_qty - item.qty }).eq('id', item.product_id);
        }
      }

      alert("বিক্রয় সফলভাবে সম্পন্ন হয়েছে!");
      localStorage.removeItem('marium_cart'); // কার্ট খালি করা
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
    <div 
      className="min-h-screen p-4 relative"
      style={{
        backgroundImage: "url('/bg-banner.jpg')",
        backgroundSize: "cover",
        backgroundPosition: "center",
        backgroundAttachment: "fixed",
      }}
    >
      {/* ব্যাকগ্রাউন্ড ইমেজের ওপর হালকা আস্তরণ */}
      <div className="absolute inset-0 bg-gray-900/80 z-0"></div>

      <div className="max-w-6xl mx-auto relative z-10 flex flex-col min-h-screen">
        <div className="flex justify-between items-center mb-6 bg-white p-4 rounded-lg shadow">
          <h1 className="text-2xl font-bold text-gray-800">ড্যাশবোর্ড</h1>
        </div>

        {/* সামারি */}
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

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          
          {/* বাম দিক: প্রোডাক্ট সার্চ ও অ্যাড */}
          <div>
            <div className="bg-white p-4 rounded-lg shadow mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">প্রোডাক্ট সার্চ</label>
              <div className="relative">
                <input 
                  type="text" 
                  value={searchQuery}
                  onChange={(e) => handleSearch(e.target.value)}
                  className="w-full border p-2 rounded focus:outline-blue-500" 
                  placeholder="নাম বা সিরিয়াল নম্বর..." 
                />
                <button type="button" onClick={startScanner} className="absolute right-2 top-2 text-blue-600">স্ক্যান</button>
                {searchResults.length > 0 && (
                  <div className="absolute top-full left-0 right-0 bg-white border mt-1 rounded shadow-lg max-h-60 overflow-y-auto z-10">
                    {searchResults.map((res, index) => (
                      <div key={index} onClick={() => selectProduct(res)} className="p-3 border-b hover:bg-blue-50 cursor-pointer flex justify-between items-center">
                        <div>
                          <p className="font-semibold">{res.name}</p>
                          <p className="text-xs text-gray-500">{res.type === 'serial' ? `সিরিয়াল: ${res.serial_no}` : `স্টক: ${res.stock_qty}`}</p>
                        </div>
                        <span className={`text-xs px-2 py-1 rounded ${res.status === 'in_stock' || res.stock_qty > 0 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                          {res.status === 'sold' ? 'বিক্রি হয়েছে' : 'স্টকে আছে'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {selectedProduct && (
              <div className="bg-white p-4 rounded-lg shadow mb-4 border-l-4 border-blue-500">
                <h3 className="font-bold text-lg mb-2">{selectedProduct.name}</h3>
                <div className="grid grid-cols-2 gap-2 text-sm mb-4">
                  <div>
                    <span className="text-gray-500">বিক্রয় মূল্য: </span>
                    <span className="font-bold">৳ {selectedProduct.sell_price}</span>
                  </div>
                  <div>
                    <span className="text-gray-500">ক্রয় মূল্য: </span>
                    <span className="font-bold">৳ {selectedProduct.purchase_price}</span>
                  </div>
                  {selectedProduct.type === 'serial' && (
                     <div className="col-span-2">
                        <span className="text-gray-500">সিরিয়াল: </span>
                        <span className="font-bold">{selectedProduct.serial_no}</span>
                     </div>
                  )}
                  {selectedProduct.type === 'quantity' && (
                     <div className="col-span-2">
                        <span className="text-gray-500">স্টকে আছে: </span>
                        <span className="font-bold">{selectedProduct.stock_qty} পিস</span>
                     </div>
                  )}
                </div>
                
                {selectedProduct.type === 'quantity' && (
                  <div className="mb-4">
                    <label className="block text-sm text-gray-700 mb-1">পরিমাণ</label>
                    <input type="number" value={qty} onChange={(e) => setQty(e.target.value)} className="w-full border p-2 rounded" min="1" />
                  </div>
                )}

                <button type="button" onClick={addToCart} className="w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-700">
                  কার্টে যোগ করুন
                </button>
              </div>
            )}
          </div>

          {/* ডান দিক: কার্ট ও পেমেন্ট */}
          <div>
            <form onSubmit={handleSale} className="bg-white p-6 rounded-lg shadow">
              <h2 className="text-xl font-bold mb-4 text-gray-800 border-b pb-2">কার্ট</h2>
              
              {cart.length === 0 ? (
                <p className="text-gray-500 text-center py-4">কার্ট খালি</p>
              ) : (
                <div className="mb-4 max-h-60 overflow-y-auto">
                  {cart.map((item, index) => (
                    <div key={index} className="flex justify-between items-center border-b py-2">
                      <div>
                        <p className="font-semibold">{item.name}</p>
                        <p className="text-xs text-gray-500">
                          {item.type === 'serial' ? `সিরিয়াল: ${item.serial_no}` : `৳ ${item.sell_price} x ${item.qty}`}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold">৳ {item.sell_price * item.qty}</p>
                        <button type="button" onClick={() => removeFromCart(index)} className="text-xs text-red-500 hover:underline">মুছুন</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* কাস্টমার ও পেমেন্ট ফর্ম */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">কাস্টমারের নাম</label>
                  <input type="text" value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="w-full border p-2 rounded" placeholder="নাম..." />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">মোবাইল</label>
                  <input type="text" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} className="w-full border p-2 rounded" placeholder="মোবাইল..." />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">ডিসকাউন্ট (৳)</label>
                  <input type="number" value={discount} onChange={(e) => setDiscount(e.target.value)} className="w-full border p-2 rounded" placeholder="ছাড়..." />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">পেমেন্ট মেথড</label>
                  <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="w-full border p-2 rounded">
                    <option value="ক্যাশ">ক্যাশ</option>
                    <option value="বিকাশ">বিকাশ</option>
                    <option value="নগদ">নগদ</option>
                    <option value="ব্যাংক">ব্যাংক</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">জমা টাকা (৳)</label>
                  <input type="number" value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)} className="w-full border p-2 rounded" placeholder="জমা..." />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">ওয়ারেন্টি</label>
                  <input type="text" value={warranty} onChange={(e) => setWarranty(e.target.value)} className="w-full border p-2 rounded" placeholder="যেমন: 1 Year" />
                </div>
                <div className="md:col-span-2 mt-2">
                  <button type="button" onClick={() => setShowDueDate(!showDueDate)} className="text-sm text-blue-600 hover:underline">
                    {showDueDate ? '- বাকির তারিখ লুকান' : '+ বাকির তারিখ যোগ করুন'}
                  </button>
                  {showDueDate && (
                    <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="w-full border p-2 rounded mt-2" />
                  )}
                </div>
              </div>

              {/* হিসাব */}
              <div className="mt-6 p-4 bg-gray-50 rounded border">
                <div className="flex justify-between text-sm mb-1">
                  <span>সাবটোটাল:</span>
                  <span>৳ {subTotal}</span>
                </div>
                <div className="flex justify-between text-sm mb-1 text-red-600">
                  <span>ডিসকাউন্ট:</span>
                  <span>- ৳ {discountAmount}</span>
                </div>
                <div className="flex justify-between font-bold text-lg border-t pt-2 mt-2">
                  <span>সর্বমোট:</span>
                  <span>৳ {grandTotal}</span>
                </div>
                <div className="flex justify-between text-sm mt-1 text-green-600">
                  <span>জমা:</span>
                  <span>৳ {paid}</span>
                </div>
                <div className="flex justify-between text-sm mt-1 text-red-600 font-bold">
                  <span>বাকি:</span>
                  <span>৳ {due}</span>
                </div>
              </div>

              <button type="submit" disabled={loading || cart.length === 0} className={`w-full mt-6 font-bold py-3 rounded transition ${loading || cart.length === 0 ? 'bg-gray-400' : 'bg-green-600 hover:bg-green-700 text-white'}`}>
                {loading ? 'প্রসেস হচ্ছে...' : 'বিক্রয় সম্পন্ন করুন'}
              </button>
            </form>
          </div>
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
                {/* ফুটার */}
        <footer className="mt-auto py-6 text-center border-t border-gray-500 mt-8 flex justify-between items-center px-4 text-gray-200">
          <span className="flex-1 border-t border-gray-500"></span>
          <p className="px-4 text-sm font-semibold">Marium Computer hamar dokan🥺</p>
          <span className="flex-1 border-t border-gray-500"></span>
        </footer>
      </div>
    </div>
  );
}