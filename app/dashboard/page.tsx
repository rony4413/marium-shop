'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { supabase } from '../supabase';
import Footer from '../components/Footer';

const glass = 'bg-black/30 backdrop-blur-[3px] border border-white/15';
const menuItem =
  'flex items-center gap-3 px-4 py-3 text-gray-200 hover:bg-white/10 hover:text-white rounded-lg transition-colors';

const PASS_KEY = 'marium_pos_pass';
const AUTH_KEY = 'marium_pos_auth';
const SECRET_KEY = 'marium_pos_secret';

const makeCode = (text: string) => {
  let h = 0;
  for (let i = 0; i < text.length; i += 1) {
    h = (h << 5) - h + text.charCodeAt(i);
    h |= 0;
  }
  return `k_${Math.abs(h)}_${text.length}`;
};

const getLocalDate = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export default function Dashboard() {
  const router = useRouter();

  // লগইন ও পাসওয়ার্ড স্টেট
  const [authChecked, setAuthChecked] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [authMode, setAuthMode] = useState<'create' | 'login' | 'forgot'>('login');
  const [passInput, setPassInput] = useState('');
  const [passConfirm, setPassConfirm] = useState('');
  const [secretInput, setSecretInput] = useState('');
  const [newPassInput, setNewPassInput] = useState('');
  const [authMsg, setAuthMsg] = useState('');

  // মোবাইল মেনু স্টেট
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [showScanner, setShowScanner] = useState(false);
  const [loading, setLoading] = useState(false);

  const [now, setNow] = useState<Date | null>(null);

  const [totalStock, setTotalStock] = useState(0);
  const [todaySales, setTodaySales] = useState(0);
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
  const [specialNote, setSpecialNote] = useState('');

  // পেজ খোলার সময় লগইন চেক
  useEffect(() => {
    const initAuth = async () => {
      const isLoggedIn = localStorage.getItem(AUTH_KEY) === 'yes';
      if (isLoggedIn) {
        setUnlocked(true);
        setAuthChecked(true);
        return;
      }

      const { data } = await supabase
        .from('app_settings')
        .select('pass_hash, secret')
        .eq('id', 1)
        .maybeSingle();

      if (data && data.pass_hash) {
        localStorage.setItem(PASS_KEY, data.pass_hash);
        localStorage.setItem(SECRET_KEY, data.secret || '');
        setAuthMode('login');
      } else {
        const localPass = localStorage.getItem(PASS_KEY);
        const localSecret = localStorage.getItem(SECRET_KEY);
        if (localPass) {
          await supabase
            .from('app_settings')
            .upsert({ id: 1, pass_hash: localPass, secret: localSecret || '' });
          setAuthMode('login');
        } else {
          setAuthMode('create');
        }
      }
      setAuthChecked(true);
    };

    initAuth();
  }, []);

  const handleCreatePass = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthMsg('');
    if (passInput.trim().length < 4) {
      setAuthMsg('পাসওয়ার্ড অন্তত ৪ অক্ষরের দিন।');
      return;
    }
    if (passInput !== passConfirm) {
      setAuthMsg('দুটি পাসওয়ার্ড এক হয়নি।');
      return;
    }
    if (!secretInput.trim()) {
      setAuthMsg('ভুলে গেলে রিসেটের জন্য একটি সিক্রেট শব্দ দিন (যেমন: Joypurhat)।');
      return;
    }

    const passHash = makeCode(passInput.trim());
    const secret = secretInput.trim().toLowerCase();

    const { error } = await supabase
      .from('app_settings')
      .upsert({ id: 1, pass_hash: passHash, secret });

    if (error) {
      setAuthMsg(`সার্ভারে সেভ করা যায়নি: ${error.message}`);
      return;
    }

    localStorage.setItem(PASS_KEY, passHash);
    localStorage.setItem(SECRET_KEY, secret);
    localStorage.setItem(AUTH_KEY, 'yes');
    setUnlocked(true);
    setPassInput('');
    setPassConfirm('');
    setSecretInput('');
  };

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthMsg('');
    const saved = localStorage.getItem(PASS_KEY);
    if (!saved) {
      setAuthMode('create');
      return;
    }
    if (makeCode(passInput.trim()) === saved) {
      localStorage.setItem(AUTH_KEY, 'yes');
      setUnlocked(true);
      setPassInput('');
    } else {
      setAuthMsg('পাসওয়ার্ড ভুল হয়েছে!');
    }
  };

  const handleResetPass = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthMsg('');
    const savedSecret = localStorage.getItem(SECRET_KEY);
    if (!savedSecret || secretInput.trim().toLowerCase() !== savedSecret) {
      setAuthMsg('সিক্রেট শব্দ মিলছে না!');
      return;
    }
    if (newPassInput.trim().length < 4) {
      setAuthMsg('নতুন পাসওয়ার্ড অন্তত ৪ অক্ষরের দিন।');
      return;
    }

    const passHash = makeCode(newPassInput.trim());

    const { error } = await supabase
      .from('app_settings')
      .upsert({ id: 1, pass_hash: passHash, secret: savedSecret });

    if (error) {
      setAuthMsg(`সার্ভারে সেভ করা যায়নি: ${error.message}`);
      return;
    }

    localStorage.setItem(PASS_KEY, passHash);
    localStorage.setItem(AUTH_KEY, 'yes');
    setUnlocked(true);
    setSecretInput('');
    setNewPassInput('');
    setAuthMsg('');
  };

  const handleLockApp = () => {
    localStorage.setItem(AUTH_KEY, 'no');
    setUnlocked(false);
    setAuthMode('login');
    setPassInput('');
    setAuthMsg('');
  };

  const subTotal = cart.reduce((sum, item) => sum + Number(item.sell_price || 0) * Number(item.qty || 1), 0);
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
      const total = stockData.reduce((sum, item) => sum + (Number(item.stock_qty) || 0), 0);
      setTotalStock(total);
    }

    const today = getLocalDate();
    const { data: salesData } = await supabase.from('sales').select('total_amount').eq('sale_date', today);
    if (salesData) {
      const totalSales = salesData.reduce((sum, sale) => sum + (Number(sale.total_amount) || 0), 0);
      setTodaySales(totalSales);
    }

    const { data: dueData } = await supabase.from('sales').select('due_amount');
    if (dueData) {
      const dueSum = dueData.reduce((sum, sale) => sum + (Number(sale.due_amount) || 0), 0);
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
        if (!s.products) return;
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
        if (!s.products) return;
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
          (p.product_serials || []).forEach((s: any) => {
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
      if (cart.some((item) => item.serial_no === product.serial_no))
        return alert('এই সিরিয়ালটি ইতিমধ্যে কার্টে আছে!');

      setCart((prev) => [
        ...prev,
        {
          type: 'serial',
          product_id: product.product_id,
          serial_id: product.serial_id,
          serial_no: product.serial_no,
          name: product.name,
          purchase_price: Number(product.purchase_price || 0),
          sell_price: Number(product.sell_price || 0),
          qty: 1,
        },
      ]);
      return;
    }

    const inCart = cart.find((item) => item.type === 'quantity' && item.product_id === product.product_id);
    const currentQty = inCart ? Number(inCart.qty || 0) : 0;

    if (product.stock_qty !== undefined && currentQty + 1 > Number(product.stock_qty)) {
      return alert('স্টকে এর বেশি পণ্য নেই!');
    }

    if (inCart) {
      setCart((prev) =>
        prev.map((item) =>
          item.type === 'quantity' && item.product_id === product.product_id
            ? { ...item, qty: Number(item.qty || 1) + 1 }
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
          purchase_price: Number(product.purchase_price || 0),
          sell_price: Number(product.sell_price || 0),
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
        const { data: cData, error: custError } = await supabase
          .from('customers')
          .insert([{ name: customerName.trim(), phone: customerPhone.trim() }])
          .select()
          .single();
        if (custError) throw custError;
        if (cData) customerId = cData.id;
      }

      const today = getLocalDate();
      const noteWithMethod = paymentMethod
        ? specialNote.trim()
          ? `[পেমেন্ট: ${paymentMethod}] ${specialNote.trim()}`
          : `[পেমেন্ট: ${paymentMethod}]`
        : specialNote.trim();

      const { data: saleData, error: saleError } = await supabase
        .from('sales')
        .insert([
          {
            customer_id: customerId,
            sale_date: today,
            total_amount: grandTotal,
            total_cost: cart.reduce(
              (sum, item) => sum + Number(item.purchase_price || 0) * Number(item.qty || 1),
              0
            ),
            discount_amount: discountAmount,
            paid_amount: paid,
            due_amount: due,
            due_date: due > 0 ? dueDate : null,
            note: noteWithMethod,
          },
        ])
        .select()
        .single();

      if (saleError) throw saleError;

      const saleItems = cart.map((item) => {
        const qty = Number(item.qty || 1);
        const unitPrice = Number(item.sell_price || 0);
        const unitCost = Number(item.purchase_price || 0);
        return {
          sale_id: saleData.id,
          product_id: Number(item.product_id),
          serial_id: item.type === 'serial' && item.serial_id ? Number(item.serial_id) : null,
          qty,
          unit_price: unitPrice,
          total_price: unitPrice * qty,
          unit_cost: unitCost,
        };
      });

      const { error: itemsError } = await supabase.from('sale_items').insert(saleItems);
      if (itemsError) throw itemsError;

      for (const item of cart) {
        if (item.type === 'serial' && item.serial_id) {
          const { error: serError } = await supabase
            .from('product_serials')
            .update({ status: 'sold', sale_id: saleData.id })
            .eq('id', item.serial_id);
          if (serError) throw serError;
        }

        const { data: product } = await supabase
          .from('products')
          .select('stock_qty')
          .eq('id', item.product_id)
          .single();
        if (product) {
          const nextStock = Math.max(0, Number(product.stock_qty || 0) - Number(item.qty || 1));
          await supabase
            .from('products')
            .update({ stock_qty: nextStock })
            .eq('id', item.product_id);
        }
      }

      alert('Rony ভাই, বিক্রয় সফলভাবে সম্পন্ন হয়েছে!');
      localStorage.removeItem('marium_cart');
      localStorage.setItem('warranty', warranty);
      localStorage.setItem('payment_method', paymentMethod);
      localStorage.setItem('last_sale_id', String(saleData.id));
      setCart([]);

      fetchDashboardData();
      fetchAvailableProducts();
      router.push(`/receipt?id=${saleData.id}`);
    } catch (error: any) {
      alert(`বিক্রয় সেভ করতে সমস্যা হয়েছে: ${error.message}`);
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
      () => {}
    );
  };

  const dateText = now
    ? `${now.toLocaleDateString('bn-BD', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'Asia/Dhaka',
      })} | ${now.toLocaleTimeString('bn-BD', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
        timeZone: 'Asia/Dhaka',
      })}`
    : '';

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#0f172a] text-white flex items-center justify-center">
        লোড হচ্ছে...
      </div>
    );
  }

  if (!unlocked) {
    return (
      <div className="min-h-screen bg-[#0f172a] text-white flex items-center justify-center p-4 relative font-sans">
        <div
          className="fixed inset-0 z-0"
          style={{
            backgroundImage: "url('/bg-banner.jpg')",
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            opacity: 0.35,
          }}
        ></div>
        <div className="relative z-10 w-full max-w-md bg-black/55 backdrop-blur-md border border-white/15 rounded-2xl p-6 shadow-2xl">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center font-bold text-xl">
              M
            </div>
            <div>
              <h1 className="font-bold text-lg">Marium Computer</h1>
              <p className="text-xs text-gray-300">POS & Inventory Login</p>
            </div>
          </div>

          {authMsg && (
            <div className="mb-4 p-3 rounded-lg bg-red-500/20 border border-red-400/40 text-red-200 text-xs">
              {authMsg}
            </div>
          )}

          {authMode === 'create' && (
            <form onSubmit={handleCreatePass} className="space-y-3">
              <h2 className="font-bold text-blue-300 text-base">নতুন পাসওয়ার্ড তৈরি করুন</h2>
              <input
                type="password"
                value={passInput}
                onChange={(e) => setPassInput(e.target.value)}
                placeholder="পাসওয়ার্ড (কমপক্ষে ৪ অক্ষর)"
                className="w-full bg-black/40 border border-white/15 rounded-lg px-3 py-2.5 text-sm text-white"
              />
              <input
                type="password"
                value={passConfirm}
                onChange={(e) => setPassConfirm(e.target.value)}
                placeholder="পাসওয়ার্ড আবার লিখুন"
                className="w-full bg-black/40 border border-white/15 rounded-lg px-3 py-2.5 text-sm text-white"
              />
              <input
                type="text"
                value={secretInput}
                onChange={(e) => setSecretInput(e.target.value)}
                placeholder="রিকভারি শব্দ (যেমন: Joypurhat)"
                className="w-full bg-black/40 border border-white/15 rounded-lg px-3 py-2.5 text-sm text-white"
              />
              <button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 py-2.5 rounded-lg font-bold text-sm">
                সেভ করে ঢুকুন
              </button>
            </form>
          )}

          {authMode === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-3">
              <h2 className="font-bold text-white text-base">পাসওয়ার্ড দিন</h2>
              <input
                type="password"
                value={passInput}
                onChange={(e) => setPassInput(e.target.value)}
                placeholder="আপনার পাসওয়ার্ড লিখুন"
                className="w-full bg-black/40 border border-white/15 rounded-lg px-3 py-2.5 text-sm text-white"
              />
              <button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 py-2.5 rounded-lg font-bold text-sm">
                লগইন
              </button>
              <div className="pt-1 text-right">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMsg('');
                    setAuthMode('forgot');
                  }}
                  className="text-xs text-yellow-300 hover:underline"
                >
                  Forgot Password?
                </button>
              </div>
            </form>
          )}

          {authMode === 'forgot' && (
            <form onSubmit={handleResetPass} className="space-y-3">
              <h2 className="font-bold text-yellow-300 text-base">পাসওয়ার্ড রিসেট</h2>
              <input
                type="text"
                value={secretInput}
                onChange={(e) => setSecretInput(e.target.value)}
                placeholder="আগের রিকভারি শব্দ লিখুন"
                className="w-full bg-black/40 border border-white/15 rounded-lg px-3 py-2.5 text-sm text-white"
              />
              <input
                type="password"
                value={newPassInput}
                onChange={(e) => setNewPassInput(e.target.value)}
                placeholder="নতুন পাসওয়ার্ড দিন"
                className="w-full bg-black/40 border border-white/15 rounded-lg px-3 py-2.5 text-sm text-white"
              />
              <button type="submit" className="w-full bg-green-600 hover:bg-green-700 py-2.5 rounded-lg font-bold text-sm">
                রিসেট ও লগইন
              </button>
              <div className="pt-1 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMsg('');
                    setAuthMode('login');
                  }}
                  className="text-xs text-gray-300 hover:underline"
                >
                  ← লগইনে ফিরুন
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen md:h-screen flex flex-col md:overflow-hidden bg-[#0f172a] text-white relative font-sans">
      <div
        className="fixed inset-0 z-0"
        style={{
          backgroundImage: "url('/bg-banner.jpg')",
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          opacity: 0.6,
        }}
      ></div>
      <div
        className="fixed inset-0 z-0"
        style={{
          background: 'linear-gradient(to bottom, rgba(15,23,42,0.30), rgba(15,23,42,0.05) 50%, rgba(15,23,42,0.50))',
        }}
      ></div>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 md:hidden flex">
          <div className="fixed inset-0 bg-black/60" onClick={() => setMobileMenuOpen(false)}></div>
          <aside className={`relative z-50 w-64 ${glass} h-full flex flex-col shadow-2xl`}>
            <div className="p-4 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 bg-blue-600 rounded-lg flex items-center justify-center text-white font-bold text-lg">
                  M
                </div>
                <div>
                  <h1 className="font-bold text-white text-sm">Marium Computer</h1>
                  <p className="text-xs text-gray-300">POS & Inventory</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="px-2 py-1 rounded bg-white/10 text-xs"
              >
                ✕
              </button>
            </div>
            <div className="flex-1 overflow-y-auto py-4 px-2">
              <nav className="space-y-1">
                <Link
                  href="/dashboard"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 px-4 py-3 bg-blue-600/30 text-blue-300 font-medium rounded-lg border border-blue-500/40"
                >
                  <span className="text-lg">🏠</span> Dashboard
                </Link>
                <Link href="/sales" onClick={() => setMobileMenuOpen(false)} className={menuItem}>
                  <span className="text-lg">🧾</span> Sales History
                </Link>
                <Link href="/items" onClick={() => setMobileMenuOpen(false)} className={menuItem}>
                  <span className="text-lg">📋</span> Total Items
                </Link>
                <Link href="/stock" onClick={() => setMobileMenuOpen(false)} className={menuItem}>
                  <span className="text-lg">📦</span> Stock & Inventory
                </Link>
                <Link href="/customers" onClick={() => setMobileMenuOpen(false)} className={menuItem}>
                  <span className="text-lg">👥</span> Customer Ledger
                </Link>
                <Link href="/profit" onClick={() => setMobileMenuOpen(false)} className={menuItem}>
                  <span className="text-lg">📊</span> Profit
                </Link>
              </nav>
            </div>
          </aside>
        </div>
      )}

      <div className="relative z-10 flex flex-1 min-h-0">
        <aside className={`hidden md:flex w-64 ${glass} border-y-0 border-l-0 flex-col shadow-2xl shrink-0`}>
          <div className="p-5 border-b border-white/10 flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center text-white font-bold text-xl shadow-lg">
              M
            </div>
            <div>
              <h1 className="font-bold text-white text-sm tracking-wide">Marium Computer</h1>
              <p className="text-xs text-gray-300">POS & Inventory System</p>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto py-4 px-2">
            <nav className="space-y-1">
              <Link
                href="/dashboard"
                className="flex items-center gap-3 px-4 py-3 bg-blue-600/30 text-blue-300 font-medium rounded-lg border border-blue-500/40"
              >
                <span className="text-lg">🏠</span> Dashboard
              </Link>
              <Link href="/sales" className={menuItem}>
                <span className="text-lg">🧾</span> Sales History
              </Link>
              <Link href="/items" className={menuItem}>
                <span className="text-lg">📋</span> Total Items
              </Link>
              <Link href="/stock" className={menuItem}>
                <span className="text-lg">📦</span> Stock & Inventory
              </Link>
              <Link href="/customers" className={menuItem}>
                <span className="text-lg">👥</span> Customer Ledger
              </Link>
              <Link href="/profit" className={menuItem}>
                <span className="text-lg">📊</span> Profit
              </Link>
            </nav>
          </div>
        </aside>

        <div className="flex-1 flex flex-col min-w-0 h-full md:overflow-hidden">
          <header className={`${glass} border-x-0 border-t-0 p-3 sm:p-4 flex flex-wrap justify-between items-center gap-2`}>
            <div className="flex items-center gap-2 flex-1 min-w-[220px] max-w-2xl">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="md:hidden bg-white/10 hover:bg-white/20 border border-white/15 px-3 py-2 rounded-lg text-sm font-bold"
              >
                ☰
              </button>
              <div className="relative flex-1">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => handleSearch(e.target.value)}
                  placeholder="ইনভয়েস নম্বর, কাস্টমার নাম বা বারকোড দিয়ে খুঁজুন..."
                  className="w-full bg-black/30 border border-white/15 rounded-lg py-2 sm:py-2.5 px-4 pl-10 text-sm sm:text-base text-white placeholder-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <span className="absolute left-3 top-2.5 sm:top-3 text-gray-300">🔍</span>
              </div>
            </div>
            <div className="flex items-center gap-3 ml-auto">
              <div className="hidden sm:block text-sm text-gray-100">{dateText}</div>
              <button
                type="button"
                onClick={handleLockApp}
                className="bg-red-600/30 hover:bg-red-600/50 border border-red-400/40 text-red-200 px-3 py-1.5 rounded-lg text-xs font-semibold"
              >
                🔒 Lock
              </button>
            </div>
          </header>

          <main className="flex-1 md:overflow-y-auto p-3 sm:p-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 mb-6 sm:mb-8">
              <Link
                href="/items"
                className={`${glass} rounded-xl p-4 sm:p-5 shadow-xl hover:bg-black/40 transition-colors cursor-pointer flex items-center gap-4`}
              >
                <div className="w-12 h-12 bg-blue-500/30 rounded-full flex items-center justify-center text-blue-300 text-2xl shrink-0">
                  📦
                </div>
                <div>
                  <p className="text-sm text-gray-300">মোট স্টক / আইটেম</p>
                  <p className="text-xl sm:text-2xl font-bold text-white">{totalStock} আইটেম</p>
                </div>
              </Link>
              <div className={`${glass} rounded-xl p-4 sm:p-5 shadow-xl flex items-center gap-4`}>
                <div className="w-12 h-12 bg-green-500/30 rounded-full flex items-center justify-center text-green-300 text-2xl shrink-0">
                  💵
                </div>
                <div>
                  <p className="text-sm text-gray-300">আজকের মোট সেলস</p>
                  <p className="text-xl sm:text-2xl font-bold text-white">৳ {todaySales}</p>
                </div>
              </div>
              <Link
                href="/customers"
                className={`${glass} !border-orange-500/40 rounded-xl p-4 sm:p-5 shadow-xl hover:bg-black/40 transition-colors cursor-pointer flex items-center gap-4`}
              >
                <div className="w-12 h-12 bg-orange-500/30 rounded-full flex items-center justify-center text-orange-300 text-2xl shrink-0">
                  ⚠️
                </div>
                <div>
                  <p className="text-sm text-gray-300">মোট বাকি</p>
                  <p className="text-xl sm:text-2xl font-bold text-orange-400">৳ {totalDue}</p>
                </div>
              </Link>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7">
                <div className={`${glass} rounded-xl p-4 sm:p-5 shadow-xl h-full flex flex-col`}>
                  <h2 className="font-bold text-base sm:text-lg text-white mb-4">
                    পণ্য খুঁজুন বা বারকোড স্ক্যান করুন
                  </h2>
                  <div className="flex flex-col sm:flex-row gap-2 mb-4">
                    <div className="relative flex-1">
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => handleSearch(e.target.value)}
                        className="w-full bg-black/30 border border-white/15 p-3 pl-10 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-white placeholder-gray-300 text-sm sm:text-base"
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

                  {showScanner && (
                    <div className="mb-4 p-3 bg-black/40 border border-white/15 rounded-lg">
                      <div id="reader"></div>
                      <button
                        type="button"
                        onClick={() => setShowScanner(false)}
                        className="mt-2 bg-red-600/40 hover:bg-red-600/60 px-3 py-1 rounded text-xs font-semibold"
                      >
                        স্ক্যানার বন্ধ করুন
                      </button>
                    </div>
                  )}

                  <div className="space-y-3 overflow-y-auto flex-1 pr-1 sm:pr-2">
                    {searchResults.map((res, index) => (
                      <div
                        key={`${res.type}-${res.serial_id ?? res.product_id}-${index}`}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 sm:p-4 bg-black/30 border border-white/10 rounded-lg hover:bg-black/40 transition-colors"
                      >
                        <div className="flex items-center gap-3 sm:gap-4">
                          <div className="w-10 h-10 bg-white/10 rounded-lg flex items-center justify-center text-xl shrink-0">
                            💻
                          </div>
                          <div>
                            <p className="font-bold text-white text-sm sm:text-base">{res.name}</p>
                            <p className="text-xs text-gray-300">সিরিয়াল: {res.serial_no || 'N/A'}</p>
                            <p className="text-xs text-gray-300">স্টক: {res.stock_qty || 1} টি</p>
                          </div>
                        </div>
                        <div className="flex items-center justify-between sm:justify-end gap-4">
                          <p className="font-bold text-blue-300 text-base sm:text-lg">৳ {res.sell_price}</p>
                          <button
                            type="button"
                            onClick={() => addToCart(res)}
                            className="px-3 py-1.5 bg-blue-600/30 text-blue-200 border border-blue-500/40 rounded-lg text-xs sm:text-sm font-semibold hover:bg-blue-600/50 active:scale-95 transition"
                          >
                            + কার্টে যোগ করুন
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5">
                <form onSubmit={handleSale} className={`${glass} rounded-xl p-4 sm:p-5 shadow-xl space-y-4`}>
                  <h2 className="font-bold text-base sm:text-lg text-white">কার্ট ও বিক্রয় চেকআউট</h2>

                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {cart.length === 0 ? (
                      <p className="text-xs text-gray-300 bg-black/25 p-3 rounded-lg border border-white/10">
                        Rony ভাই, কার্টে এখনো কোনো পণ্য যোগ করা হয়নি।
                      </p>
                    ) : (
                      cart.map((item, idx) => (
                        <div
                          key={`${item.product_id}-${item.serial_no || idx}`}
                          className="flex items-center justify-between gap-2 bg-black/30 border border-white/10 rounded-lg p-2.5 text-xs sm:text-sm"
                        >
                          <div>
                            <p className="font-semibold text-white">{item.name}</p>
                            <p className="text-xs text-gray-300">
                              {item.serial_no ? `SN: ${item.serial_no} | ` : ''}
                              {item.qty} × ৳{item.sell_price} = ৳{Number(item.sell_price) * Number(item.qty)}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeFromCart(idx)}
                            className="text-red-300 hover:text-red-200 bg-red-600/20 px-2 py-1 rounded text-xs"
                          >
                            ✕
                          </button>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-sky-200 font-medium mb-1">
                        Rony ভাই, কাস্টমারের নাম কী?
                      </label>
                      <input
                        type="text"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="কাস্টমারের নাম লিখুন..."
                        className="w-full bg-black/30 border border-white/15 rounded-lg px-3 py-2 text-xs sm:text-sm text-white placeholder-gray-400"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-sky-200 font-medium mb-1">
                        Rony ভাই, মোবাইল নম্বর কত?
                      </label>
                      <input
                        type="text"
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="01XXXXXXXXX"
                        className="w-full bg-black/30 border border-white/15 rounded-lg px-3 py-2 text-xs sm:text-sm text-white placeholder-gray-400"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs text-amber-200 font-medium mb-1">
                        Rony ভাই, কোনো ডিসকাউন্ট দিবেন কি?
                      </label>
                      <input
                        type="number"
                        value={discount}
                        onChange={(e) => setDiscount(e.target.value)}
                        placeholder="0"
                        className="w-full bg-black/30 border border-white/15 rounded-lg px-3 py-2 text-xs sm:text-sm text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-emerald-200 font-medium mb-1">
                        Rony ভাই, কত টাকা দিলো?
                      </label>
                      <input
                        type="number"
                        value={paidAmount}
                        onChange={(e) => setPaidAmount(e.target.value)}
                        placeholder="0"
                        className="w-full bg-black/30 border border-white/15 rounded-lg px-3 py-2 text-xs sm:text-sm text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-cyan-200 font-medium mb-1">
                        Rony ভাই, কিসে পেমেন্ট দিলো?
                      </label>
                      <select
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                        className="w-full bg-black/30 border border-white/15 rounded-lg px-2.5 py-2 text-xs sm:text-sm text-white"
                      >
                        <option value="ক্যাশ" className="bg-slate-900">ক্যাশ</option>
                        <option value="বিকাশ" className="bg-slate-900">বিকাশ</option>
                        <option value="নগদ" className="bg-slate-900">নগদ</option>
                        <option value="ব্যাংক" className="bg-slate-900">ব্যাংক</option>
                      </select>
                    </div>
                  </div>

                  {due > 0 && (
                    <div>
                      <label className="block text-xs text-orange-300 font-medium mb-1">
                        Rony ভাই, বাকি টাকা কবে দিবে? *
                      </label>
                      <input
                        type="date"
                        value={dueDate}
                        onChange={(e) => setDueDate(e.target.value)}
                        className="w-full bg-black/30 border border-orange-400/40 rounded-lg px-3 py-2 text-xs sm:text-sm text-white"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-purple-200 font-medium mb-1">
                        Rony ভাই, কতদিনের ওয়ারেন্টি দিবেন?
                      </label>
                      <input
                        type="text"
                        value={warranty}
                        onChange={(e) => setWarranty(e.target.value)}
                        placeholder="যেমন: ১ মাস / ১ বছর"
                        className="w-full bg-black/30 border border-white/15 rounded-lg px-3 py-2 text-xs sm:text-sm text-white placeholder-gray-400"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-gray-200 font-medium mb-1">
                        Rony ভাই, বিশেষ কোনো নোট লিখবেন?
                      </label>
                      <input
                        type="text"
                        value={specialNote}
                        onChange={(e) => setSpecialNote(e.target.value)}
                        placeholder="ঐচ্ছিক নোট লিখুন..."
                        className="w-full bg-black/30 border border-white/15 rounded-lg px-3 py-2 text-xs sm:text-sm text-white placeholder-gray-400"
                      />
                    </div>
                  </div>

                  <div className="bg-black/35 border border-white/10 rounded-lg p-3 space-y-1 text-xs sm:text-sm">
                    <div className="flex justify-between text-gray-300">
                      <span>সাব-টোটাল:</span>
                      <span>৳ {subTotal.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between text-gray-300">
                      <span>ডিসকাউন্ট:</span>
                      <span>- ৳ {discountAmount.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between font-bold text-white text-sm sm:text-base pt-1 border-t border-white/10">
                      <span>সর্বমোট বিল:</span>
                      <span>৳ {grandTotal.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between font-bold text-orange-300">
                      <span>বাকি:</span>
                      <span>৳ {due.toLocaleString()}</span>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-green-600 hover:bg-green-700 disabled:opacity-60 text-white py-3 rounded-lg font-bold text-sm transition shadow-lg"
                  >
                    {loading ? 'সেভ হচ্ছে...' : '✅ Rony ভাই, বিক্রয় সম্পন্ন করুন'}
                  </button>
                </form>
              </div>
            </div>
          </main>

          <Footer />
        </div>
      </div>
    </div>
  );
}