'use client';
import { fetchReturnAdjustmentsBySaleIds } from '../../lib/returnAdjustments';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { supabase } from '../supabase';
import Footer from '../components/Footer';

const glass = 'bg-black/30 backdrop-blur-[3px] border border-white/15';
const menuItem =
  'flex items-center gap-3 px-4 py-3 text-gray-200 hover:bg-white/10 hover:text-white rounded-lg transition-colors';
const noSpinnerClass =
  '[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none';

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

  // à¦²à¦—à¦‡à¦¨ à¦“ à¦ªà¦¾à¦¸à¦“à¦¯à¦¼à¦¾à¦°à§à¦¡ à¦¸à§à¦Ÿà§‡à¦Ÿ
  const [authChecked, setAuthChecked] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [authMode, setAuthMode] = useState<'create' | 'login' | 'forgot'>('login');
  const [passInput, setPassInput] = useState('');
  const [passConfirm, setPassConfirm] = useState('');
  const [secretInput, setSecretInput] = useState('');
  const [newPassInput, setNewPassInput] = useState('');
  const [authMsg, setAuthMsg] = useState('');

  // à¦®à§‹à¦¬à¦¾à¦‡à¦² à¦®à§‡à¦¨à§ à¦¸à§à¦Ÿà§‡à¦Ÿ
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
  const [customerAddress, setCustomerAddress] = useState('');
  const [discount, setDiscount] = useState('0');
  const [extraChargeLabel, setExtraChargeLabel] = useState('');
  const [extraChargeAmount, setExtraChargeAmount] = useState('0');
  const [extraLines, setExtraLines] = useState<Array<{ label: string; amount: string }>>([]);
  const [saleStatus, setSaleStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  // Disable mouse-wheel value change on all number inputs
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && el.tagName === 'INPUT' && (el as HTMLInputElement).type === 'number') {
        e.preventDefault();
        (el as HTMLInputElement).blur();
      }
    };
    document.addEventListener('wheel', onWheel, { passive: false });
    return () => document.removeEventListener('wheel', onWheel);
  }, []);
  const [paidAmount, setPaidAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('à¦•à§à¦¯à¦¾à¦¶');
  const [warranty, setWarranty] = useState('');
  const [itemWarranties, setItemWarranties] = useState<Record<string, string>>({});
  const [selectedWarrantyKey, setSelectedWarrantyKey] = useState<string>('');
  const [warrantyInput, setWarrantyInput] = useState<string>('');

  const getWarrantyItemKey = (item: any, idx: number) =>
    String(item?.serial_no ?? item?.serial_id ?? item?.product_id ?? item?.id ?? idx);

  const availableWarrantyItems = (cart || []).filter((item: any, idx: number) => {
    const key = getWarrantyItemKey(item, idx);
    return !Object.prototype.hasOwnProperty.call(itemWarranties, key);
  });

  const handleAddItemWarranty = () => {
    const trimmed = warrantyInput.trim();
    if (!selectedWarrantyKey || !trimmed) return;
    setItemWarranties(prev => ({ ...prev, [selectedWarrantyKey]: trimmed }));
    setWarrantyInput('');
    const nextEntry = (cart || []).map((item: any, idx: number) => ({ item, idx })).find(({ item, idx }) => {
      const k = getWarrantyItemKey(item, idx);
      return k !== selectedWarrantyKey && !Object.prototype.hasOwnProperty.call(itemWarranties, k);
    });
    setSelectedWarrantyKey(nextEntry ? getWarrantyItemKey(nextEntry.item, nextEntry.idx) : '');
  };

  const handleRemoveItemWarranty = (key: string) => {
    setItemWarranties(prev => {
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
    setSelectedWarrantyKey(key);
  };
  const [dueDate, setDueDate] = useState('');
  const [specialNote, setSpecialNote] = useState('');

  // à¦ªà§‡à¦œ à¦–à§‹à¦²à¦¾à¦° à¦¸à¦®à¦¯à¦¼ à¦²à¦—à¦‡à¦¨ à¦šà§‡à¦•: à¦†à¦—à§‡ à¦²à¦—à¦‡à¦¨ à¦•à¦°à¦¾ à¦¥à¦¾à¦•à¦²à§‡ à¦¸à¦°à¦¾à¦¸à¦°à¦¿ à¦¢à§à¦•à¦¬à§‡,
  // à¦¨à¦¾ à¦¥à¦¾à¦•à¦²à§‡ Supabase à¦¥à§‡à¦•à§‡ à¦ªà¦¾à¦¸à¦“à¦¯à¦¼à¦¾à¦°à§à¦¡ à¦†à¦›à§‡ à¦•à¦¿à¦¨à¦¾ à¦¦à§‡à¦–à¦¬à§‡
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
          // à¦à¦‡ à¦¬à§à¦°à¦¾à¦‰à¦œà¦¾à¦°à§‡ à¦†à¦—à§‡à¦° à¦ªà¦¾à¦¸à¦“à¦¯à¦¼à¦¾à¦°à§à¦¡ à¦¥à¦¾à¦•à¦²à§‡ à¦¸à§‡à¦Ÿà¦¾ Supabase-à¦ à¦¤à§à¦²à§‡ à¦¦à¦¿à¦šà§à¦›à¦¿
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
      setAuthMsg('à¦ªà¦¾à¦¸à¦“à¦¯à¦¼à¦¾à¦°à§à¦¡ à¦…à¦¨à§à¦¤à¦¤ à§ª à¦…à¦•à§à¦·à¦°à§‡à¦° à¦¦à¦¿à¦¨à¥¤');
      return;
    }
    if (passInput !== passConfirm) {
      setAuthMsg('à¦¦à§à¦Ÿà¦¿ à¦ªà¦¾à¦¸à¦“à¦¯à¦¼à¦¾à¦°à§à¦¡ à¦à¦• à¦¹à¦¯à¦¼à¦¨à¦¿à¥¤');
      return;
    }
    if (!secretInput.trim()) {
      setAuthMsg('à¦­à§à¦²à§‡ à¦—à§‡à¦²à§‡ à¦°à¦¿à¦¸à§‡à¦Ÿà§‡à¦° à¦œà¦¨à§à¦¯ à¦à¦•à¦Ÿà¦¿ à¦¸à¦¿à¦•à§à¦°à§‡à¦Ÿ à¦¶à¦¬à§à¦¦ à¦¦à¦¿à¦¨ (à¦¯à§‡à¦®à¦¨: Joypurhat)à¥¤');
      return;
    }

    const passHash = makeCode(passInput.trim());
    const secret = secretInput.trim().toLowerCase();

    const { error } = await supabase
      .from('app_settings')
      .upsert({ id: 1, pass_hash: passHash, secret });

    if (error) {
      setAuthMsg(`à¦¸à¦¾à¦°à§à¦­à¦¾à¦°à§‡ à¦¸à§‡à¦­ à¦•à¦°à¦¾ à¦¯à¦¾à¦¯à¦¼à¦¨à¦¿: ${error.message}`);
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
      setAuthMsg('à¦ªà¦¾à¦¸à¦“à¦¯à¦¼à¦¾à¦°à§à¦¡ à¦­à§à¦² à¦¹à¦¯à¦¼à§‡à¦›à§‡!');
    }
  };

  const handleResetPass = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthMsg('');
    const savedSecret = localStorage.getItem(SECRET_KEY);
    if (!savedSecret || secretInput.trim().toLowerCase() !== savedSecret) {
      setAuthMsg('à¦¸à¦¿à¦•à§à¦°à§‡à¦Ÿ à¦¶à¦¬à§à¦¦ à¦®à¦¿à¦²à¦›à§‡ à¦¨à¦¾!');
      return;
    }
    if (newPassInput.trim().length < 4) {
      setAuthMsg('à¦¨à¦¤à§à¦¨ à¦ªà¦¾à¦¸à¦“à¦¯à¦¼à¦¾à¦°à§à¦¡ à¦…à¦¨à§à¦¤à¦¤ à§ª à¦…à¦•à§à¦·à¦°à§‡à¦° à¦¦à¦¿à¦¨à¥¤');
      return;
    }

    const passHash = makeCode(newPassInput.trim());

    const { error } = await supabase
      .from('app_settings')
      .upsert({ id: 1, pass_hash: passHash, secret: savedSecret });

    if (error) {
      setAuthMsg(`à¦¸à¦¾à¦°à§à¦­à¦¾à¦°à§‡ à¦¸à§‡à¦­ à¦•à¦°à¦¾ à¦¯à¦¾à¦¯à¦¼à¦¨à¦¿: ${error.message}`);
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

  const subTotal = cart.reduce((sum, item) => sum + item.sell_price * item.qty, 0);
  const discountAmount = Math.max(0, Number(discount) || 0);
  const extraChargeNum = Math.max(0, Number(extraChargeAmount) || 0) + extraLines.reduce((s, l) => s + Math.max(0, Number(l.amount) || 0), 0);

    const allExtraLines = [
      { label: extraChargeLabel.trim() || 'Service Charge', amount: Math.max(0, Number(extraChargeAmount) || 0) },
      ...extraLines.map((l) => ({
        label: (l.label || '').trim() || 'Service Charge',
        amount: Math.max(0, Number(l.amount) || 0),
      })),
    ].filter((l) => l.amount > 0);

    const firstExtraLabel = allExtraLines[0]?.label || 'Service Charge';

  const grandTotal = subTotal - discountAmount + extraChargeNum;
  const paid = Math.max(0, Number(paidAmount) || 0);
  const due = grandTotal - paid;

  useEffect(() => {
    const savedCart = localStorage.getItem('marium_cart');
    if (savedCart) {
      try {
        setCart(JSON.parse(savedCart));
      } catch {
        setCart([]);
      }
    }
    setSearchResults([]);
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
      const total = stockData.length; // à¦®à§‹à¦Ÿ à¦ªà¦£à§à¦¯ à¦¸à¦‚à¦–à§à¦¯à¦¾ (products COUNT)
      setTotalStock(total);
    }

    const today = getLocalDate();
    const { data: salesData } = await supabase.from('sales').select('id, total_amount').eq('sale_date', today);
    if (salesData) {
      const totalSales = salesData.reduce((sum, sale) => sum + (sale.total_amount || 0), 0);
      const todayIds = salesData.map((s: any) => s.id).filter(Boolean);
      const retMap = await fetchReturnAdjustmentsBySaleIds(todayIds);
      const adjSales = salesData.reduce((sum: number, s: any) => { const a = retMap[String(s.id)]; return sum + Number(s.total_amount || 0) - Number(a?.refundTotal || 0) + Number(a?.extraAmountTotal || 0); }, 0);
      setTodaySales(Math.max(0, adjSales));
    }

    const { data: dueData } = await supabase.from('sales').select('id, due_amount');
    if (dueData) {
      const dueSum = dueData.reduce((sum, sale) => sum + (sale.due_amount || 0), 0);
      const dueIds = dueData.map((s: any) => s.id).filter(Boolean);
      const dueRetMap = await fetchReturnAdjustmentsBySaleIds(dueIds);
      const adjDue = dueData.reduce((sum: number, s: any) => { const a = dueRetMap[String(s.id)]; return sum + Math.max(0, Number(s.due_amount || 0) - Number(a?.refundTotal || 0)); }, 0);
      setTotalDue(adjDue);
    }
  };

  const handleSearch = async (query: string) => {
    setSearchQuery(query);
    const trimmed = query.trim();
    if (!trimmed) {
      setSearchResults([]);
      return;
    }

    const { data: serials } = await supabase
      .from('product_serials')
      .select(`id, serial_no, status, products ( id, name, sell_price, purchase_price, stock_qty, track_serial )`)
      .ilike('serial_no', `%${trimmed}%`)
      .neq('status', 'sold')
      .limit(10);

    const { data: products } = await supabase
      .from('products')
      .select(`id, name, sell_price, purchase_price, stock_qty, track_serial, product_serials ( id, serial_no, status )`)
      .ilike('name', `%${trimmed}%`)
      .gt('stock_qty', 0)
      .limit(10);

    const combinedResults: any[] = [];
    const inStockSerialCountByProduct = new Map<string, number>();

    if (products) {
      products.forEach((p: any) => {
        const inStockCount = (p.product_serials || []).filter((s: any) => s.status === 'in_stock').length;
        inStockSerialCountByProduct.set(String(p.id), inStockCount);
      });
    }

    if (serials) {
      serials.forEach((s: any) => {
        const prod = s.products as any;
        if (!prod || s.status === 'sold') return;
        if (prod.stock_qty !== undefined && Number(prod.stock_qty) <= 0) return;

        const mappedCount = inStockSerialCountByProduct.get(String(prod.id));
        const effectiveStock = prod.track_serial
          ? (mappedCount !== undefined ? mappedCount : Number(prod.stock_qty ?? 0))
          : Number(prod.stock_qty ?? 0);

        if (effectiveStock <= 0) return;

        combinedResults.push({
          type: 'serial',
          serial_id: s.id,
          serial_no: s.serial_no,
          product_id: prod.id,
          name: prod.name,
          sell_price: prod.sell_price,
          purchase_price: prod.purchase_price,
          stock_qty: effectiveStock,
          status: s.status,
        });
      });
    }

    if (products) {
      products.forEach((p: any) => {
        const inStockCount = (p.product_serials || []).filter((s: any) => s.status === 'in_stock').length;
        const effectiveStock = p.track_serial ? inStockCount : Number(p.stock_qty ?? 0);
        if (effectiveStock <= 0) return;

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
                stock_qty: effectiveStock,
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
              stock_qty: effectiveStock,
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
      if (product.status === 'sold') return alert('à¦à¦‡ à¦¸à¦¿à¦°à¦¿à¦¯à¦¼à¦¾à¦²à¦Ÿà¦¿ à¦‡à¦¤à¦¿à¦®à¦§à§à¦¯à§‡ à¦¬à¦¿à¦•à§à¦°à¦¿ à¦¹à¦¯à¦¼à§‡ à¦—à§‡à¦›à§‡!');
      if (cart.some((item) => item.serial_no === product.serial_no))
        return alert('à¦à¦‡ à¦¸à¦¿à¦°à¦¿à¦¯à¦¼à¦¾à¦²à¦Ÿà¦¿ à¦‡à¦¤à¦¿à¦®à¦§à§à¦¯à§‡ à¦•à¦¾à¦°à§à¦Ÿà§‡ à¦†à¦›à§‡!');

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
      return alert('à¦¸à§à¦Ÿà¦•à§‡ à¦à¦° à¦¬à§‡à¦¶à¦¿ à¦ªà¦£à§à¦¯ à¦¨à§‡à¦‡!');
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

  const resetCheckoutAndCart = () => {
    setCart([]);
    localStorage.setItem('marium_cart', JSON.stringify([]));
    setCustomerName('');
    setCustomerPhone('');
    setCustomerAddress('');
    setDiscount('0');
      setExtraChargeLabel('');
      setExtraChargeAmount('0');
      setExtraLines([]);
    setPaidAmount('');
    setPaymentMethod('à¦•à§à¦¯à¦¾à¦¶');
    setWarranty('');
    setItemWarranties({});
    setWarrantyInput('');
    setDueDate('');
    setSpecialNote('');
  };

  const handleClearCart = () => {
    resetCheckoutAndCart();
  };

  const handleSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0 && !(extraChargeNum > 0)) { setSaleStatus('error'); return alert('à¦•à¦¾à¦°à§à¦Ÿà§‡ à¦•à§‹à¦¨à§‹ à¦ªà¦£à§à¦¯ à¦¨à§‡à¦‡!'); }
    if (due > 0 && !dueDate) { setSaleStatus('error'); return alert('à¦¬à¦¾à¦•à¦¿ à¦Ÿà¦¾à¦•à¦¾ à¦¥à¦¾à¦•à¦²à§‡ à¦ªà¦°à¦¿à¦¶à§‹à¦§à§‡à¦° à¦¤à¦¾à¦°à¦¿à¦– à¦¦à§‡à¦“à¦¯à¦¼à¦¾ à¦¬à¦¾à¦§à§à¦¯à¦¤à¦¾à¦®à§‚à¦²à¦•!'); }

    setLoading(true);
    setSaleStatus('loading');
      

    try {
      let customerId = null;
      const trimmedName = customerName.trim();
      const trimmedPhone = customerPhone.trim();
      const trimmedAddress = customerAddress.trim();

      if (trimmedName !== '' || trimmedPhone !== '' || trimmedAddress !== '') {
        const customerPayload: Record<string, any> = {
          name: trimmedName || 'Walk-in Customer',
          phone: trimmedPhone || null,
          address: trimmedAddress || null,
        };

        let { data: cData, error: cError } = await supabase
          .from('customers')
          .insert([customerPayload])
          .select()
          .single();

        if (cError && String(cError.message || '').toLowerCase().includes('address')) {
          const fallbackRes = await supabase
            .from('customers')
            .insert([{ name: customerPayload.name, phone: customerPayload.phone }])
            .select()
            .single();
          cData = fallbackRes.data;
        }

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
          extra_charge_label: extraChargeNum > 0 ? firstExtraLabel : null,
          extra_charge_amount: extraChargeNum,
          ...(extraLines.some((l) => Math.max(0, Number(l.amount) || 0) > 0) ? { extra_charges: allExtraLines } : {}),
            paid_amount: paid,
            due_amount: due,
            due_date: due > 0 ? dueDate : null,
            payment_method: paymentMethod,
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

      const { error: saleItemsErr } = await supabase.from('sale_items').insert(saleItems);
      if (saleItemsErr) throw saleItemsErr;

      try {
        const wMap: Record<string, string> = {};
        cart.forEach((it: any, idx: number) => {
          const key = getWarrantyItemKey(it, idx);
          const val = (itemWarranties[key] || '').trim();
          if (val) wMap[key] = val;
        });
        localStorage.setItem('item_warranties_' + String(saleData.id), JSON.stringify(wMap));
      } catch {}

      const updatedProductIds = new Set<string>();

      for (const item of cart) {
        if (item.type === 'serial' && item.serial_id) {
          const { error: serialErr } = await supabase
            .from('product_serials')
            .update({ status: 'sold', sale_id: saleData.id })
            .eq('id', item.serial_id);
          if (serialErr) throw serialErr;
          updatedProductIds.add(String(item.product_id));
        } else {
          const { data: product, error: prodErr } = await supabase
            .from('products')
            .select('stock_qty')
            .eq('id', item.product_id)
            .single();
          if (prodErr) throw prodErr;
          if (product) {
            const nextStock = Math.max(0, Number(product.stock_qty || 0) - Number(item.qty || 0));
            const { error: stockErr } = await supabase
              .from('products')
              .update({ stock_qty: nextStock })
              .eq('id', item.product_id);
            if (stockErr) throw stockErr;
          }
        }
      }

      for (const pid of updatedProductIds) {
        const { count, error: countErr } = await supabase
          .from('product_serials')
          .select('id', { count: 'exact', head: true })
          .eq('product_id', pid)
          .eq('status', 'in_stock');
        if (!countErr && count !== null) {
          await supabase
            .from('products')
            .update({ stock_qty: count })
            .eq('id', pid);
        }
      }
      alert('à¦¬à¦¿à¦•à§à¦°à¦¯à¦¼ à¦¸à¦«à¦²à¦­à¦¾à¦¬à§‡ à¦¸à¦®à§à¦ªà¦¨à§à¦¨ à¦¹à¦¯à¦¼à§‡à¦›à§‡!');
      localStorage.removeItem('marium_cart');
      localStorage.setItem('warranty', warranty);
      setSaleStatus('success');
      resetCheckoutAndCart();
      setSearchQuery('');
      setSearchResults([]);

      await fetchDashboardData();
      router.push('/receipt');
    } catch (error: any) {
      setSaleStatus('error');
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
        à¦²à§‹à¦¡ à¦¹à¦šà§à¦›à§‡...
      </div>
    );
  }

  // à¦ªà¦¾à¦¸à¦“à¦¯à¦¼à¦¾à¦°à§à¦¡ à¦²à¦—à¦‡à¦¨ / à¦¤à§ˆà¦°à¦¿ / à¦°à¦¿à¦¸à§‡à¦Ÿ à¦¸à§à¦•à§à¦°à¦¿à¦¨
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
              <h2 className="font-bold text-blue-300 text-base">à¦¨à¦¤à§à¦¨ à¦ªà¦¾à¦¸à¦“à¦¯à¦¼à¦¾à¦°à§à¦¡ à¦¤à§ˆà¦°à¦¿ à¦•à¦°à§à¦¨</h2>
              <input
                type="password"
                value={passInput}
                onChange={(e) => setPassInput(e.target.value)}
                placeholder="à¦ªà¦¾à¦¸à¦“à¦¯à¦¼à¦¾à¦°à§à¦¡ (à¦•à¦®à¦ªà¦•à§à¦·à§‡ à§ª à¦…à¦•à§à¦·à¦°)"
                className="w-full bg-black/40 border border-white/15 rounded-lg px-3 py-2.5 text-sm text-white"
              />
              <input
                type="password"
                value={passConfirm}
                onChange={(e) => setPassConfirm(e.target.value)}
                placeholder="à¦ªà¦¾à¦¸à¦“à¦¯à¦¼à¦¾à¦°à§à¦¡ à¦†à¦¬à¦¾à¦° à¦²à¦¿à¦–à§à¦¨"
                className="w-full bg-black/40 border border-white/15 rounded-lg px-3 py-2.5 text-sm text-white"
              />
              <input
                type="text"
                value={secretInput}
                onChange={(e) => setSecretInput(e.target.value)}
                placeholder="à¦°à¦¿à¦•à¦­à¦¾à¦°à¦¿ à¦¶à¦¬à§à¦¦ (à¦¯à§‡à¦®à¦¨: Joypurhat)"
                className="w-full bg-black/40 border border-white/15 rounded-lg px-3 py-2.5 text-sm text-white"
              />
              <button
                type="submit"
                className="w-full bg-blue-600 hover:bg-blue-700 py-2.5 rounded-lg font-bold text-sm"
              >
                à¦¸à§‡à¦­ à¦•à¦°à§‡ à¦¢à§à¦•à§à¦¨
              </button>
            </form>
          )}

          {authMode === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-3">
              <h2 className="font-bold text-white text-base">à¦ªà¦¾à¦¸à¦“à¦¯à¦¼à¦¾à¦°à§à¦¡ à¦¦à¦¿à¦¨</h2>
              <input
                type="password"
                value={passInput}
                onChange={(e) => setPassInput(e.target.value)}
                placeholder="à¦†à¦ªà¦¨à¦¾à¦° à¦ªà¦¾à¦¸à¦“à¦¯à¦¼à¦¾à¦°à§à¦¡ à¦²à¦¿à¦–à§à¦¨"
                className="w-full bg-black/40 border border-white/15 rounded-lg px-3 py-2.5 text-sm text-white"
              />
              <button
                type="submit"
                className="w-full bg-blue-600 hover:bg-blue-700 py-2.5 rounded-lg font-bold text-sm"
              >
                à¦²à¦—à¦‡à¦¨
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
              <h2 className="font-bold text-yellow-300 text-base">à¦ªà¦¾à¦¸à¦“à¦¯à¦¼à¦¾à¦°à§à¦¡ à¦°à¦¿à¦¸à§‡à¦Ÿ</h2>
              <input
                type="text"
                value={secretInput}
                onChange={(e) => setSecretInput(e.target.value)}
                placeholder="à¦†à¦—à§‡à¦° à¦°à¦¿à¦•à¦­à¦¾à¦°à¦¿ à¦¶à¦¬à§à¦¦ à¦²à¦¿à¦–à§à¦¨"
                className="w-full bg-black/40 border border-white/15 rounded-lg px-3 py-2.5 text-sm text-white"
              />
              <input
                type="password"
                value={newPassInput}
                onChange={(e) => setNewPassInput(e.target.value)}
                placeholder="à¦¨à¦¤à§à¦¨ à¦ªà¦¾à¦¸à¦“à¦¯à¦¼à¦¾à¦°à§à¦¡ à¦¦à¦¿à¦¨"
                className="w-full bg-black/40 border border-white/15 rounded-lg px-3 py-2.5 text-sm text-white"
              />
              <button
                type="submit"
                className="w-full bg-green-600 hover:bg-green-700 py-2.5 rounded-lg font-bold text-sm"
              >
                à¦°à¦¿à¦¸à§‡à¦Ÿ à¦“ à¦²à¦—à¦‡à¦¨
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
                  â† à¦²à¦—à¦‡à¦¨à§‡ à¦«à¦¿à¦°à§à¦¨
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
          background:
            'linear-gradient(to bottom, rgba(15,23,42,0.30), rgba(15,23,42,0.05) 50%, rgba(15,23,42,0.50))',
        }}
      ></div>

      {/* à¦®à§‹à¦¬à¦¾à¦‡à¦² à¦®à§‡à¦¨à§ à¦¡à§à¦°à¦¯à¦¼à¦¾à¦° */}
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
                âœ•
              </button>
            </div>
            <div className="flex-1 overflow-y-auto py-4 px-2">
              <nav className="space-y-1">
                <Link
                  href="/dashboard"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 px-4 py-3 bg-blue-600/30 text-blue-300 font-medium rounded-lg border border-blue-500/40"
                >
                  <span className="text-lg">ðŸ </span> Dashboard
                </Link>
                <Link href="/sales" onClick={() => setMobileMenuOpen(false)} className={menuItem}>
                  <span className="text-lg">ðŸ§¾</span> Sales History
                </Link>
                <Link href="/items" onClick={() => setMobileMenuOpen(false)} className={menuItem}>
                  <span className="text-lg">ðŸ“‹</span> Total Items
                </Link>
                <Link href="/stock" onClick={() => setMobileMenuOpen(false)} className={menuItem}>
                  <span className="text-lg">ðŸ“¦</span> Stock & Inventory
                </Link>
                <Link href="/customers" onClick={() => setMobileMenuOpen(false)} className={menuItem}>
                  <span className="text-lg">ðŸ‘¥</span> All Customers
                </Link>
                <Link href="/profit" onClick={() => setMobileMenuOpen(false)} className={menuItem}>
                  <span className="text-lg">ðŸ“Š</span> Profit
                </Link>
              </nav>
            </div>
          </aside>
        </div>
      )}

      <div className="relative z-10 flex flex-1 min-h-0">
        {/* à¦¡à§‡à¦¸à§à¦•à¦Ÿà¦ª à¦¸à¦¾à¦‡à¦¡à¦¬à¦¾à¦° */}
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
                <span className="text-lg">ðŸ </span> Dashboard
              </Link>
              <Link href="/sales" className={menuItem}>
                <span className="text-lg">ðŸ§¾</span> Sales History
              </Link>
              <Link href="/items" className={menuItem}>
                <span className="text-lg">ðŸ“‹</span> Total Items
              </Link>
              <Link href="/stock" className={menuItem}>
                <span className="text-lg">ðŸ“¦</span> Stock & Inventory
              </Link>
              <Link href="/customers" className={menuItem}>
                <span className="text-lg">ðŸ‘¥</span> All Customers
              </Link>
              <Link href="/profit" className={menuItem}>
                <span className="text-lg">ðŸ“Š</span> Profit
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
                â˜°
              </button>
              <div className="relative flex-1">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => handleSearch(e.target.value)}
                  placeholder="à¦‡à¦¨à¦­à¦¯à¦¼à§‡à¦¸ à¦¨à¦®à§à¦¬à¦°, à¦•à¦¾à¦¸à§à¦Ÿà¦®à¦¾à¦° à¦¨à¦¾à¦® à¦¬à¦¾ à¦¬à¦¾à¦°à¦•à§‹à¦¡ à¦¦à¦¿à¦¯à¦¼à§‡ à¦–à§à¦à¦œà§à¦¨..."
                  className="w-full bg-black/30 border border-white/15 rounded-lg py-2 sm:py-2.5 px-4 pl-10 text-sm sm:text-base text-white placeholder-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <span className="absolute left-3 top-2.5 sm:top-3 text-gray-300">ðŸ”</span>
              </div>
            </div>

            <div className="flex items-center gap-3 ml-auto">
              <div className="hidden sm:block text-sm text-gray-100">{dateText}</div>
              <button
                type="button"
                onClick={handleLockApp}
                className="bg-red-600/30 hover:bg-red-600/50 border border-red-400/40 text-red-200 px-3 py-1.5 rounded-lg text-xs font-semibold"
              >
                ðŸ”’ Lock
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
                  ðŸ“¦
                </div>
                <div>
                  <p className="text-sm text-gray-300">à¦®à§‹à¦Ÿ à¦¸à§à¦Ÿà¦• / à¦†à¦‡à¦Ÿà§‡à¦®</p>
                  <p className="text-xl sm:text-2xl font-bold text-white">{totalStock} à¦†à¦‡à¦Ÿà§‡à¦®</p>
                </div>
              </Link>

              <div className={`${glass} rounded-xl p-4 sm:p-5 shadow-xl flex items-center gap-4`}>
                <div className="w-12 h-12 bg-green-500/30 rounded-full flex items-center justify-center text-green-300 text-2xl shrink-0">
                  ðŸ’µ
                </div>
                <div>
                  <p className="text-sm text-gray-300">à¦†à¦œà¦•à§‡à¦° à¦®à§‹à¦Ÿ à¦¸à§‡à¦²à¦¸</p>
                  <p className="text-xl sm:text-2xl font-bold text-white">à§³ {todaySales}</p>
                </div>
              </div>

              <Link
                href="/customers"
                className={`${glass} !border-orange-500/40 rounded-xl p-4 sm:p-5 shadow-xl hover:bg-black/40 transition-colors cursor-pointer flex items-center gap-4`}
              >
                <div className="w-12 h-12 bg-orange-500/30 rounded-full flex items-center justify-center text-orange-300 text-2xl shrink-0">
                  âš ï¸
                </div>
                <div>
                  <p className="text-sm text-gray-300">à¦®à§‹à¦Ÿ à¦¬à¦¾à¦•à¦¿</p>
                  <p className="text-xl sm:text-2xl font-bold text-orange-400">à§³ {totalDue}</p>
                </div>
              </Link>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7">
                <div className={`${glass} rounded-xl p-4 sm:p-5 shadow-xl h-full flex flex-col`}>
                  <h2 className="font-bold text-base sm:text-lg text-white mb-4">
                    à¦ªà¦£à§à¦¯ à¦–à§à¦à¦œà§à¦¨ à¦¬à¦¾ à¦¬à¦¾à¦°à¦•à§‹à¦¡ à¦¸à§à¦•à§à¦¯à¦¾à¦¨ à¦•à¦°à§à¦¨
                  </h2>

                  <div className="flex flex-col sm:flex-row gap-2 mb-4">
                    <div className="relative flex-1">
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => handleSearch(e.target.value)}
                        className="w-full bg-black/30 border border-white/15 p-3 pl-10 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-white placeholder-gray-300 text-sm sm:text-base"
                        placeholder="à¦ªà¦£à§à¦¯à§‡à¦° à¦¨à¦¾à¦® à¦¬à¦¾ à¦¸à¦¿à¦°à¦¿à¦¯à¦¼à¦¾à¦²/à¦¬à¦¾à¦°à¦•à§‹à¦¡ à¦¨à¦®à§à¦¬à¦° à¦²à¦¿à¦–à§à¦¨..."
                      />
                      <span className="absolute left-3 top-3.5 text-gray-300">ðŸ”</span>
                    </div>
                    <button
                      type="button"
                      onClick={startScanner}
                      className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-3 rounded-lg flex items-center justify-center font-bold whitespace-nowrap shadow-lg shadow-blue-500/30"
                    >
                      ðŸ“· à¦¸à§à¦•à§à¦¯à¦¾à¦¨
                    </button>
                  </div>

                  <div className="space-y-3 overflow-y-auto flex-1 pr-1 sm:pr-2">
                    {searchQuery.trim() !== '' && searchResults.length === 0 && (
                      <p className="text-center py-6 text-sm text-gray-300">
                        à¦•à§‹à¦¨à§‹ à¦®à§à¦¯à¦¾à¦š à¦•à¦°à¦¾ à¦ªà¦£à§à¦¯ à¦ªà¦¾à¦“à¦¯à¦¼à¦¾ à¦¯à¦¾à¦¯à¦¼à¦¨à¦¿à¥¤
                      </p>
                    )}

                    {searchResults.map((res, index) => (
                      <div
                        key={`${res.type}-${res.serial_id ?? res.product_id}-${index}`}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 sm:p-4 bg-black/30 border border-white/10 rounded-lg hover:bg-black/40 transition-colors"
                      >
                        <div className="flex items-center gap-3 sm:gap-4">
                          <div className="w-10 h-10 bg-white/10 rounded-lg flex items-center justify-center text-xl shrink-0">
                            ðŸ’»
                          </div>
                          <div>
                            <p className="font-bold text-white text-sm sm:text-base">{res.name}</p>
                            <p className="text-xs text-gray-300">à¦¸à¦¿à¦°à¦¿à¦¯à¦¼à¦¾à¦²: {res.serial_no || 'N/A'}</p>
                            <p className="text-xs text-gray-300">à¦¸à§à¦Ÿà¦•: {Number(res.stock_qty ?? 0)} à¦Ÿà¦¿</p>
                          </div>
                        </div>
                        <div className="flex items-center justify-between sm:justify-end gap-4">
                          <p className="font-bold text-blue-300 text-base sm:text-lg">à§³ {res.sell_price}</p>
                          <button
                            type="button"
                            onClick={() => addToCart(res)}
                            className="px-3 py-1.5 bg-blue-600/30 text-blue-200 border border-blue-500/40 rounded-lg text-xs sm:text-sm font-semibold hover:bg-blue-600/50 active:scale-95 transition"
                          >
                            + à¦•à¦¾à¦°à§à¦Ÿà§‡ à¦¯à§‹à¦— à¦•à¦°à§à¦¨
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className={`${glass} rounded-xl shadow-xl h-full flex flex-col`}>
                  <div className="p-4 sm:p-5 border-b border-white/10 flex justify-between items-center">
                    <h2 className="font-bold text-base sm:text-lg text-white">à¦¶à¦°à§à¦ªà¦¿à¦‚ à¦•à¦¾à¦°à§à¦Ÿ</h2>
                    {cart.length > 0 && (
                      <button
                        type="button"
                        onClick={handleClearCart}
                        disabled={cart.length === 0}
                        className="text-red-400 hover:text-red-300 text-xs sm:text-sm font-semibold disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        ðŸ—‘ï¸ à¦¸à¦¬ à¦®à§à¦›à§à¦¨
                      </button>
                    )}
                  </div>

                  <div className="flex-1 overflow-y-auto p-4 sm:p-5">
                    {cart.length === 0 ? (
                      <div className="text-center py-10 text-gray-300">
                        <div className="text-5xl mb-4">ðŸ›’</div>
                        <p>à¦•à¦¾à¦°à§à¦Ÿ à¦–à¦¾à¦²à¦¿</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {cart.map((item, index) => (
                          <div
                            key={index}
                            className="flex items-center justify-between border-b border-white/10 pb-3"
                          >
                            <div>
                              <p className="font-bold text-white text-sm">{item.name}</p>
                              <p className="text-xs text-gray-300">
                                {item.serial_no || `à§³ ${item.sell_price} x ${item.qty}`}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="font-bold text-blue-300">à§³ {item.sell_price * item.qty}</p>
                              <button
                                type="button"
                                onClick={() => removeFromCart(index)}
                                className="text-xs text-red-400 hover:text-red-300"
                              >
                                à¦®à§à¦›à§à¦¨
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-3">
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-200 mb-1">Extra Charge Label (Service / Setup)</label>
              <input type="text" value={extraChargeLabel} onChange={(e) => setExtraChargeLabel(e.target.value)} placeholder="Service Charge (Windows Setup & Cleaning)" className="w-full rounded-lg border border-blue-500/60 bg-slate-900 px-3 py-2 text-white" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-200 mb-1">Extra Charge Amount</label>
              <input type="number" min={0} value={extraChargeAmount} onChange={(e) => setExtraChargeAmount(e.target.value)} onWheel={(e) => { e.preventDefault(); e.currentTarget.blur(); }} placeholder="0" className="w-full rounded-lg border border-blue-500/60 bg-slate-900 px-3 py-2 text-white" />
            </div>
          </div>
                  <div className="mt-3 space-y-2">
              {extraLines.map((line, idx) => (
                <div key={idx} className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-200 mb-1">
                      Extra Charge Label #{idx + 2} (Service / Setup)
                    </label>
                    <input
                      type="text"
                      value={line.label}
                      onChange={(e) => {
                        const v = e.target.value;
                        setExtraLines((prev) => prev.map((l, i) => (i === idx ? { ...l, label: v } : l)));
                      }}
                      placeholder="Service Charge"
                      className="w-full rounded-lg border border-blue-500/60 bg-slate-900 px-3 py-2 text-white"
                    />
                  </div>
                  <div className="flex gap-2 items-end">
                    <div className="flex-1">
                      <label className="block text-sm font-medium text-gray-200 mb-1">Extra Charge Amount</label>
                      <input
                        type="number"
                        min={0}
                        value={line.amount}
                        onChange={(e) => {
                          const v = e.target.value;
                          setExtraLines((prev) => prev.map((l, i) => (i === idx ? { ...l, amount: v } : l)));
                        }}
                        onWheel={(e) => { e.preventDefault(); e.currentTarget.blur(); }}
                        placeholder="0"
                        className="w-full rounded-lg border border-blue-500/60 bg-slate-900 px-3 py-2 text-white"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setExtraLines((prev) => prev.filter((_, i) => i !== idx))}
                      className="px-3 py-2 rounded-lg bg-red-600/70 hover:bg-red-600 text-white text-sm font-bold"
                      title="Remove this line"
                    >
                      âœ•
                    </button>
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={() => setExtraLines((prev) => [...prev, { label: '', amount: '0' }])}
                className="w-full md:w-auto px-4 py-2 rounded-lg border border-blue-400/60 bg-blue-600/30 hover:bg-blue-600/50 text-blue-100 text-sm font-bold"
              >
                âž• à¦†à¦°à§‡à¦•à¦Ÿà¦¿ Extra Charge à¦²à¦¾à¦‡à¦¨ à¦¯à§‹à¦— à¦•à¦°à§à¦¨
              </button>
            </div>
</div>

                  <div className="p-4 sm:p-5 bg-black/30 border-t border-white/10 rounded-b-xl">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 mb-3">
                      <div>
                        <label className="block text-xs font-semibold text-gray-200 mb-1">
                          à¦°à¦¨à¦¿ à¦­à¦¾à¦‡ à¦•à¦¾à¦¸à§à¦Ÿà¦®à¦¾à¦°à§‡à¦° à¦¨à¦¾à¦® à¦•à¦¿?
                        </label>
                        <input
                          type="text"
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          className="w-full bg-black/30 border border-white/15 p-2 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500"
                          placeholder="à¦¯à§‡à¦®à¦¨: à¦°à¦¾à¦¸à§‡à¦²"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-200 mb-1">
                          à¦°à¦¨à¦¿ à¦­à¦¾à¦‡ à¦•à¦¾à¦¸à§à¦Ÿà¦®à¦¾à¦°à§‡à¦° à¦®à§‹à¦¬à¦¾à¦‡à¦² à¦¨à¦¾à¦®à§à¦¬à¦¾à¦°?
                        </label>
                        <input
                          type="text"
                          value={customerPhone}
                          onChange={(e) => setCustomerPhone(e.target.value)}
                          className="w-full bg-black/30 border border-white/15 p-2 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500"
                          placeholder="017..."
                        />
                      </div>
                    </div>

                    <div className="mb-4">
                      <label className="block text-xs font-semibold text-gray-200 mb-1">
                        à¦•à¦¾à¦¸à§à¦Ÿà¦®à¦¾à¦°à§‡à¦° à¦…à§à¦¯à¦¾à¦¡à§à¦°à§‡à¦¸
                      </label>
                      <input
                        type="text"
                        value={customerAddress}
                        onChange={(e) => setCustomerAddress(e.target.value)}
                        className="w-full bg-black/30 border border-white/15 p-2 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500"
                        placeholder="à¦¯à§‡à¦®à¦¨: à¦œà¦¯à¦¼à¦ªà§à¦°à¦¹à¦¾à¦Ÿ à¦¸à¦¦à¦° / à¦ à¦¿à¦•à¦¾à¦¨à¦¾..."
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 mb-4">
                      <div>
                        <label className="block text-xs font-semibold text-gray-200 mb-1">
                          à¦°à¦¨à¦¿ à¦­à¦¾à¦‡ à¦•à§‹à¦¨à§‹ à¦¡à¦¿à¦¸à¦•à¦¾à¦‰à¦¨à§à¦Ÿ à¦¦à¦¿à¦¬à§‡à¦¨ à¦•à¦¿?
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={discount}
                          onWheel={(e) => { e.preventDefault(); e.currentTarget.blur(); }}
                          onChange={(e) => setDiscount(e.target.value)}
                          className={`w-full bg-black/30 border border-white/15 p-2 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500 ${noSpinnerClass}`}
                          placeholder="à§³ à§¦"
                        />
                      </div>
          {/* EXTRA_CHARGE_BOX_START */}
          {/* EXTRA_CHARGE_BOX_END */}
                      <div>
                        <label className="block text-xs font-semibold text-gray-200 mb-1">
                          à¦­à¦¾à¦‡ à¦ªà§‡à¦®à§‡à¦¨à§à¦Ÿà¦Ÿà¦¾ à¦•à¦¿à¦¸à§‡ à¦¨à¦¿à¦šà§à¦›à§‡à¦¨?
                        </label>
                        <select
                          value={paymentMethod}
                          onChange={(e) => setPaymentMethod(e.target.value)}
                          className="w-full bg-black/30 border border-white/15 p-2 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500"
                        >
                          <option className="text-black" value="à¦•à§à¦¯à¦¾à¦¶">
                            à¦•à§à¦¯à¦¾à¦¶
                          </option>
                          <option className="text-black" value="à¦¬à¦¿à¦•à¦¾à¦¶">
                            à¦¬à¦¿à¦•à¦¾à¦¶
                          </option>
                          <option className="text-black" value="à¦¨à¦—à¦¦">
                            à¦¨à¦—à¦¦
                          </option>
                          <option className="text-black" value="à¦¬à§à¦¯à¦¾à¦‚à¦•">
                            à¦¬à§à¦¯à¦¾à¦‚à¦•
                          </option>
                          <option className="text-black" value="Cash on Delivery (COD)">
                            Cash on Delivery (COD)
                          </option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 mb-4">
                      <div>
                        <label className="block text-xs font-semibold text-gray-200 mb-1">
                          à¦“à¦¯à¦¼à¦¾à¦°à§‡à¦¨à§à¦Ÿà¦¿ / à¦—à§à¦¯à¦¾à¦°à¦¾à¦¨à§à¦Ÿà¦¿
                        </label>
<div data-warranty-chip-ui className="space-y-2 mb-2">
  {Object.keys(itemWarranties).length > 0 && (
    <div className="grid grid-cols-1 sm:grid-cols-[150px_minmax(0,1fr)_auto] items-center gap-2 min-w-0">
      {Object.entries(itemWarranties).map(([k, v]) => {
        const found = (cart || []).find((it: any, i: number) => getWarrantyItemKey(it, i) === k);
        const label = found?.name || found?.title || k;
        return (
          <span key={k} className="inline-flex items-center gap-1.5 rounded-full bg-slate-700 px-2.5 py-1 text-xs text-white">
            <span>{label}: <strong>{v}</strong></span>
            <button type="button" onClick={() => handleRemoveItemWarranty(k)} className="text-red-300 hover:text-white">Ã—</button>
          </span>
        );
      })}
    </div>
  )}
  <div className="grid grid-cols-1 sm:grid-cols-[150px_minmax(0,1fr)_auto] items-center gap-2 min-w-0">
    <select value={selectedWarrantyKey} onChange={(e) => setSelectedWarrantyKey(e.target.value)} disabled={availableWarrantyItems.length === 0} className="w-full sm:w-36 shrink-0 min-w-0 rounded border border-slate-600 bg-slate-800 px-2.5 py-2 text-sm text-white disabled:opacity-50">
      <option value="">{availableWarrantyItems.length === 0 ? 'à¦¸à¦¬ à¦†à¦‡à¦Ÿà§‡à¦®à§‡à¦° à¦“à§Ÿà¦¾à¦°à§‡à¦¨à§à¦Ÿà¦¿ à¦¦à§‡à¦“à§Ÿà¦¾ à¦¹à§Ÿà§‡à¦›à§‡' : 'à¦†à¦‡à¦Ÿà§‡à¦® à¦¸à¦¿à¦²à§‡à¦•à§à¦Ÿ à¦•à¦°à§à¦¨'}</option>
      {availableWarrantyItems.map((it: any, i: number) => {
        const k = getWarrantyItemKey(it, i);
        return <option key={k} value={k}>{it?.name || it?.title || ('Item ' + (i + 1))}</option>;
      })}
    </select>
    <input type="text" value={warrantyInput} onChange={(e) => setWarrantyInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddItemWarranty())} placeholder="à¦¯à§‡à¦®à¦¨: 1 Month" disabled={availableWarrantyItems.length === 0} className="flex-1 rounded border border-slate-600 bg-slate-800 px-2.5 py-2 text-sm text-white disabled:opacity-50" />
    <button type="button" onClick={handleAddItemWarranty} disabled={availableWarrantyItems.length === 0 || !warrantyInput.trim()} className="rounded bg-blue-600 px-3 py-2 text-sm font-medium text-white disabled:opacity-50">à¦¯à§‹à¦—</button>
  </div>
</div>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-200 mb-1">
                          à¦•à¦¾à¦¸à§à¦Ÿà¦®à¦¾à¦° à¦•à¦¤ à¦Ÿà¦¾à¦•à¦¾ à¦œà¦®à¦¾ à¦¦à¦¿à¦šà§à¦›à§‡?
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={paidAmount}
                          onWheel={(e) => { e.preventDefault(); e.currentTarget.blur(); }}
                          onChange={(e) => setPaidAmount(e.target.value)}
                          className={`w-full bg-black/30 border border-white/15 p-2 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500 ${noSpinnerClass}`}
                          placeholder="à§³ à§¦"
                        />
                      </div>
                    </div>

                    {due > 0 && (
                      <div className="mb-4 p-3 bg-red-500/15 border border-red-500/40 rounded-lg">
                        <label className="block text-xs font-bold text-red-300 mb-1">
                          à¦¬à¦¾à¦•à¦¿ à¦ªà¦°à¦¿à¦¶à§‹à¦§à§‡à¦° à¦¤à¦¾à¦°à¦¿à¦– (à¦†à¦¬à¦¶à§à¦¯à¦•)
                        </label>
                        <input
                          type="date"
                          value={dueDate}
                          onChange={(e) => setDueDate(e.target.value)}
                          className="w-full bg-black/30 border border-red-500/40 p-2 rounded-lg text-sm text-white focus:outline-none"
                          required
                        />
                      </div>
                    )}

                    <div className="mb-4">
                      <label className="block text-xs font-semibold text-gray-200 mb-1">à¦¬à¦¿à¦¶à§‡à¦· à¦¨à§‹à¦Ÿ</label>
                      <input
                        type="text"
                        value={specialNote}
                        onChange={(e) => setSpecialNote(e.target.value)}
                        className="w-full bg-black/30 border border-white/15 p-2 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500"
                        placeholder="à¦¯à§‡à¦®à¦¨:..."
                      />
                    </div>

                    <div className="mt-4 p-4 bg-red-900/50 rounded-xl border border-red-500/40 text-white shadow-inner">
                      <div className="flex justify-between text-sm mb-1 text-gray-200">
                        <span>à¦¸à¦¾à¦¬-à¦Ÿà§‹à¦Ÿà¦¾à¦²:</span>
                        <span>à§³ {subTotal}</span>
                      </div>
                      <div className="flex justify-between text-sm mb-1 text-yellow-300">
                        <span>à¦¡à¦¿à¦¸à¦•à¦¾à¦‰à¦¨à§à¦Ÿ:</span>
                        <span>- à§³ {discountAmount}</span>
                      </div>
                      <div className="flex justify-between font-bold text-lg border-t border-red-500/30 pt-2 mt-2 text-white">
                        <span>à¦¸à¦°à§à¦¬à¦®à§‹à¦Ÿ:</span>
                        <span>à§³ {grandTotal}</span>
                      </div>
                      <div className="flex justify-between text-sm mt-1 text-green-300">
                        <span>à¦œà¦®à¦¾:</span>
                        <span>à§³ {paid}</span>
                      </div>
                      <div className="flex justify-between text-sm mt-1 text-red-300 font-bold">
                        <span>à¦¬à¦¾à¦•à¦¿:</span>
                        <span>à§³ {due}</span>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading || saleStatus === 'loading' || (cart.length === 0 && !(extraChargeNum > 0))}
                      onClick={handleSale}
                      className={`w-full mt-4 font-bold py-3 rounded-xl transition ${
                        saleStatus === 'loading' || loading
                          ? 'bg-gray-600 text-gray-300 cursor-not-allowed'
                          : saleStatus === 'success'
                          ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-500/30'
                          : saleStatus === 'error'
                          ? 'bg-red-600 text-white shadow-lg shadow-red-500/30'
                          : cart.length === 0 && !(extraChargeNum > 0)
                          ? 'bg-gray-600 text-gray-400'
                          : 'bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-500/30'
                      }`}
                    >
                      {saleStatus === 'loading' || loading
                        ? 'â³ à¦ªà§à¦°à¦¸à§‡à¦¸ à¦¹à¦šà§à¦›à§‡...'
                        : saleStatus === 'success'
                        ? 'âœ… à¦¬à¦¿à¦•à§à¦°à¦¯à¦¼ à¦¸à¦®à§à¦ªà¦¨à§à¦¨ à¦¹à¦¯à¦¼à§‡à¦›à§‡!'
                        : saleStatus === 'error'
                        ? 'âŒ à¦¸à¦®à¦¸à§à¦¯à¦¾ à¦¹à¦¯à¦¼à§‡à¦›à§‡ â€” à¦†à¦¬à¦¾à¦° à¦šà§‡à¦·à§à¦Ÿà¦¾ à¦•à¦°à§à¦¨'
                        : 'âœ”ï¸ à¦¬à¦¿à¦•à§à¦°à¦¯à¦¼ à¦¸à¦®à§à¦ªà¦¨à§à¦¨ à¦•à¦°à§à¦¨'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </main>
        </div>
      </div>

      <Footer />

      {showScanner && (
        <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center p-4 z-50">
          <div className="bg-white p-4 rounded-lg w-full max-w-md">
            <h3 className="text-lg font-bold mb-4 text-center text-black">à¦¸à§à¦•à§à¦¯à¦¾à¦¨ à¦•à¦°à§à¦¨</h3>
            <div id="reader" className="w-full"></div>
            <button
              type="button"
              onClick={() => setShowScanner(false)}
              className="w-full mt-4 bg-red-500 text-white py-2 rounded"
            >
              à¦¬à¦¾à¦¤à¦¿à¦²
            </button>
          </div>
        </div>
      )}
    </div>
  );
}














