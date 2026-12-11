'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { supabase } from '../supabase';
import Footer from '../components/Footer';

const glass = 'bg-black/30 backdrop-blur-[3px] border border-white/15';
const menuItem = 'flex items-center gap-3 px-4 py-3 text-gray-200 hover:bg-white/10 hover:text-white rounded-lg transition-colors';

export default function ProfitReport() {
  const [customers, setCustomers] = useState<any[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);
  const [customerSales, setCustomerSales] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingCustomers, setLoadingCustomers] = useState(true);

  useEffect(() => {
    fetchCustomers();
  }, []);

  const fetchCustomers = async () => {
    const { data, error } = await supabase
      .from('customers')
      .select('*')
      .order('name', { ascending: true });
    
    if (data) {
      setCustomers(data);
      if (data.length > 0) {
        handleCustomerSelect(data[0]);
      }
    }
    setLoadingCustomers(false);
  };

  const handleCustomerSelect = async (customer: any) => {
    setSelectedCustomer(customer);
    setLoading(true);

    // কাস্টমারের সব সেল এবং তার আইটেমগুলো আনা
    const { data, error } = await supabase
      .from('sales')
      .select(`
        id, sale_date,
        sale_items (
          qty, unit_price, unit_cost,
          products ( name )
        )
      `)
      .eq('customer_id', customer.id);

    if (data) {
      // সব সেলের আইটেম একসাথে ফ্ল্যাট করা
      const allItems: any[] = [];
      data.forEach((sale: any) => {
        sale.sale_items.forEach((item: any) => {
          const profit = (item.unit_price - item.unit_cost) * item.qty;
          allItems.push({
            productName: item.products?.name,
            qty: item.qty,
            unitCost: item.unit_cost,
            unitPrice: item.unit_price,
            profit: profit,
          });
        });
      });
      setCustomerSales(allItems);
    }
    setLoading(false);
  };

  const filteredCustomers = customers.filter((c) => 
    c.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // মোট হিসাব
  const totalItems = customerSales.reduce((sum, item) => sum + item.qty, 0);
  const totalInvoices = new Set(customerSales.map(item => item.sale_id)).size; // Invoice count
  const totalCost = customerSales.reduce((sum, item) => sum + (item.unitCost * item.qty), 0);
  const totalSell = customerSales.reduce((sum, item) => sum + (item.unitPrice * item.qty), 0);
  const totalProfit = totalSell - totalCost;

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-[#0f172a] text-white relative font-sans">
      {/* ব্যাকগ্রাউন্ড */}
      <div className="absolute inset-0 z-0" style={{ backgroundImage: "url('/bg-banner.jpg')", backgroundSize: 'cover', backgroundPosition: 'center', opacity: 0.6 }}></div>
      <div className="absolute inset-0 z-0" style={{ background: 'linear-gradient(to bottom, rgba(15,23,42,0.30), rgba(15,23,42,0.05) 50%, rgba(15,23,42,0.50))' }}></div>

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
              <Link href="/dashboard" className={menuItem}><span className="text-lg">🏠</span> Dashboard</Link>
              <Link href="/sales" className={menuItem}><span className="text-lg">🧾</span> Sales History</Link>
              <Link href="/items" className={menuItem}><span className="text-lg">📋</span> Total Items</Link>
              <Link href="/stock" className={menuItem}><span className="text-lg">📦</span> Stock & Inventory</Link>
              <Link href="/customers" className={menuItem}><span className="text-lg">👥</span> Customer Ledger</Link>
              <Link href="/reports" className="flex items-center gap-3 px-4 py-3 bg-blue-600/30 text-blue-300 font-medium rounded-lg border border-blue-500/40">
                <span className="text-lg">📊</span> Profit Report
              </Link>
            </nav>
          </div>
        </aside>

        {/* মেইন কন্টেন্ট */}
        <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
          <header className={`${glass} border-x-0 border-t-0 p-4 flex justify-between items-center`}>
            <div>
              <h2 className="text-xl font-bold text-white">Profit Report</h2>
              <p className="text-sm text-gray-300">কাস্টমার ভিত্তিক লাভ-ক্ষতির হিসাব</p>
            </div>
          </header>

          <main className="flex-1 overflow-y-auto p-6 flex gap-6">
            {/* বাম দিকের প্যানেল: কাস্টমার লিস্ট */}
            <div className={`w-72 flex-shrink-0 ${glass} rounded-xl shadow-xl p-4 flex flex-col h-full`}>
              <h3 className="font-bold text-lg mb-4 text-white">কাস্টমার তালিকা</h3>
              <div className="relative mb-4">
                <input
                  type="text"
                  placeholder="কাস্টমারের নাম খুঁজুন..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-black/30 border border-white/15 rounded-lg py-2 px-3 pl-9 text-sm text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <span className="absolute left-2.5 top-2 text-gray-400">🔍</span>
              </div>
              <div className="flex-1 overflow-y-auto space-y-1">
                {loadingCustomers ? (
                  <p className="text-gray-400 text-sm text-center">লোড হচ্ছে...</p>
                ) : filteredCustomers.length === 0 ? (
                  <p className="text-gray-400 text-sm text-center">কোনো কাস্টমার নেই</p>
                ) : (
                  filteredCustomers.map((customer) => (
                    <button
                      key={customer.id}
                      onClick={() => handleCustomerSelect(customer)}
                      className={`w-full text-left px-3 py-2.5 rounded-lg text-sm transition-colors ${
                        selectedCustomer?.id === customer.id
                          ? 'bg-blue-600/40 text-white border border-blue-400/50'
                          : 'text-gray-300 hover:bg-white/10'
                      }`}
                    >
                      <span className="mr-2">👤</span> {customer.name}
                    </button>
                  ))
                )}
              </div>
            </div>

            {/* ডান দিকের প্যানেল: কাস্টমারের বিক্রয় ও লাভ */}
            <div className={`flex-1 ${glass} rounded-xl shadow-xl p-6 flex flex-col h-full`}>
              {selectedCustomer ? (
                <>
                  <div className="flex justify-between items-center mb-6 pb-4 border-b border-white/10">
                    <h3 className="text-xl font-bold text-white">
                      কাস্টমার: <span className="text-blue-400">{selectedCustomer.name}</span>
                    </h3>
                    <div className="flex gap-4 text-sm text-gray-300">
                      <span className="bg-black/40 px-3 py-1 rounded-full border border-white/10">📦 মোট আইটেম: {totalItems} টি</span>
                      <span className="bg-black/40 px-3 py-1 rounded-full border border-white/10">🧾 মোট ইনভয়েস: {totalInvoices} টি</span>
                    </div>
                  </div>

                  {loading ? (
                    <div className="flex-1 flex items-center justify-center text-gray-400">হিসাব করা হচ্ছে...</div>
                  ) : customerSales.length === 0 ? (
                    <div className="flex-1 flex items-center justify-center text-gray-400">এই কাস্টমারের কোনো কেনাকাটা নেই।</div>
                  ) : (
                    <div className="flex-1 overflow-y-auto space-y-3 pr-2">
                      {customerSales.map((item, index) => (
                        <div key={index} className="bg-black/30 border border-white/10 rounded-lg p-4 flex flex-col gap-2 hover:bg-black/40 transition">
                          <div className="flex justify-between items-start">
                            <p className="font-bold text-white text-lg">{item.productName} ({item.qty} Pcs)</p>
                            <span className="bg-green-500/20 text-green-400 px-3 py-1 rounded-full text-xs font-bold border border-green-500/30">
                              লাভ (Profit): + ৳ {item.profit}
                            </span>
                          </div>
                          <div className="flex gap-6 text-sm mt-1">
                            <p className="text-gray-400">Product Cost: <span className="text-orange-400 font-semibold">৳ {item.unitCost}</span></p>
                            <p className="text-gray-400">Product Sell: <span className="text-blue-400 font-semibold">৳ {item.unitPrice}</span></p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* নিচের মোট হিসাব */}
                  {customerSales.length > 0 && !loading && (
                    <div className="mt-6 pt-4 border-t border-white/10 grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="bg-orange-500/10 border border-orange-500/30 p-4 rounded-xl text-center">
                        <p className="text-sm text-orange-300 font-semibold mb-1">Total Cost</p>
                        <p className="text-2xl font-bold text-orange-400">৳ {totalCost}</p>
                      </div>
                      <div className="bg-blue-500/10 border border-blue-500/30 p-4 rounded-xl text-center">
                        <p className="text-sm text-blue-300 font-semibold mb-1">Total Sell</p>
                        <p className="text-2xl font-bold text-blue-400">৳ {totalSell}</p>
                      </div>
                      <div className="bg-green-500/10 border border-green-500/30 p-4 rounded-xl text-center">
                        <p className="text-sm text-green-300 font-semibold mb-1">Total Profit</p>
                        <p className="text-2xl font-bold text-green-400">৳ {totalProfit}</p>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="flex-1 flex items-center justify-center text-gray-400">
                  বাম দিক থেকে একজন কাস্টমার সিলেক্ট করুন।
                </div>
              )}
            </div>
          </main>
        </div>
      </div>
      <Footer />
    </div>
  );
}