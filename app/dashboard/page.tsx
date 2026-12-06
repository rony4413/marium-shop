'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { supabase } from '../supabase';

export default function Dashboard() {
  const router = useRouter();
  const [showScanner, setShowScanner] = useState(false);
  const [loading, setLoading] = useState(false);
  
  const [serialNo, setSerialNo] = useState('');
  const [productName, setProductName] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [sellPrice, setSellPrice] = useState('');
  const [paidAmount, setPaidAmount] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [warranty, setWarranty] = useState(''); // নতুন ওয়ারেন্টি স্টেট

    const checkSerial = async (serial: string) => {
    if (!serial) return;
    
    // এখানে select এর ভেতরে ঠিকভাবে রিলেশন দেওয়া হলো
    const { data, error } = await supabase
      .from('product_serials')
      .select(`
        id, serial_no,
        products ( name, sell_price )
      `)
      .eq('serial_no', serial)
      .single();
    
    if (data && data.products) {
      const prod = data.products as any;
      setProductName(prod.name);
      setSellPrice(prod.sell_price.toString());
    } else {
      setProductName('প্রোডাক্ট পাওয়া যায়নি');
      setSellPrice('');
    }
  };
  
    
    if (data && data.products) {
      setProductName((data.products as any).name);
      setSellPrice((data.products as any).sell_price.toString());
    } else {
      setProductName('প্রোডাক্ট পাওয়া যায়নি');
      setSellPrice('');
    }
  };

  const startScanner = () => {
    setShowScanner(true);
    const scanner = new Html5QrcodeScanner(
      "reader",
      { fps: 10, qrbox: { width: 250, height: 250 } },
      false
    );

    scanner.render(
      (decodedText) => {
        setSerialNo(decodedText);
        checkSerial(decodedText);
        setShowScanner(false);
        scanner.clear();
      },
      (error) => {}
    );
  };

  const handleSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!serialNo || !sellPrice) {
      alert("সিরিয়াল নম্বর এবং বিক্রয় মূল্য দিতে হবে!");
      return;
    }

    setLoading(true);

    try {
      const { data: serialData, error: serialError } = await supabase
        .from('product_serials')
        .select('id, product_id, status, products(purchase_price)')
        .eq('serial_no', serialNo)
        .single();

      if (serialError || !serialData) throw new Error("প্রোডাক্ট পাওয়া যায়নি!");
      if (serialData.status === 'sold') throw new Error("প্রোডাক্টটি বিক্রি হয়ে গেছে!");

      const productId = serialData.product_id;
      const serialId = serialData.id;
      const purchasePrice = (serialData.products as any)?.purchase_price || 0;
      
      const totalAmount = Number(sellPrice);
      const paid = Number(paidAmount) || 0;
      const due = totalAmount - paid;

      let customerId = null;
      if (customerName.trim() !== '') {
        const { data: customerData } = await supabase
          .from('customers')
          .insert([{ name: customerName, phone: customerPhone }])
          .select().single();
        if (customerData) customerId = customerData.id;
      }

      // সেল টেবিলে ডাটা ঢোকানো
      const { data: saleData, error: saleError } = await supabase
        .from('sales')
        .insert([{
          customer_id: customerId,
          total_amount: totalAmount,
          total_cost: purchasePrice,
          paid_amount: paid,
          due_amount: due,
          due_date: dueDate || null
        }])
        .select().single();

      if (saleError) throw saleError;

      // সেল আইটেমে ডাটা ঢোকানো (এখানে ওয়ারেন্টি সেভ করা হবে)
      await supabase.from('sale_items').insert([{
        sale_id: saleData.id,
        product_id: productId,
        serial_id: serialId,
        qty: 1,
        unit_price: totalAmount,
        unit_cost: purchasePrice
      }]);

      // সিরিয়াল স্ট্যাটাস 'sold' করা এবং স্টক কমানো
      await supabase.from('product_serials').update({ status: 'sold', sale_id: saleData.id }).eq('id', serialId);
      
      const { data: product } = await supabase.from('products').select('stock_qty').eq('id', productId).single();
      if (product) {
        await supabase.from('products').update({ stock_qty: product.stock_qty - 1 }).eq('id', productId);
      }

      alert("বিক্রয় সফলভাবে সম্পন্ন হয়েছে!");
            router.push(`/receipt?id=${saleData.id}&warranty=${warranty}`);
      
     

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
          <Link href="/" className="bg-gray-800 text-white px-4 py-2 rounded hover:bg-gray-700">
            হোমে ফিরুন
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="bg-white p-4 rounded-lg shadow border-l-4 border-blue-500">
            <h3 className="text-gray-500 text-sm">মোট স্টক</h3>
            <p className="text-2xl font-bold text-gray-800">০ আইটেম</p>
          </div>
          <div className="bg-white p-4 rounded-lg shadow border-l-4 border-green-500">
            <h3 className="text-gray-500 text-sm">আজকের প্রফিট</h3>
            <p className="text-2xl font-bold text-gray-800">৳ ০</p>
          </div>
          <div className="bg-white p-4 rounded-lg shadow border-l-4 border-red-500">
            <h3 className="text-gray-500 text-sm">মোট বাকি</h3>
            <p className="text-2xl font-bold text-gray-800">৳ ০</p>
          </div>
        </div>

        <form onSubmit={handleSale} className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-xl font-bold mb-4 text-gray-800 border-b pb-2">নতুন বিক্রয় (New Sale)</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">সিরিয়াল নম্বর</label>
              <div className="flex gap-2">
                <input type="text" value={serialNo} onChange={(e) => {setSerialNo(e.target.value); checkSerial(e.target.value);}} className="w-full border p-2 rounded focus:outline-blue-500" placeholder="যেমন: MSI-12345" />
                <button type="button" onClick={startScanner} className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 whitespace-nowrap">স্ক্যান করুন</button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">প্রোডাক্টের নাম</label>
              <input type="text" value={productName} readOnly className="w-full border p-2 rounded bg-gray-100 focus:outline-none" placeholder="সিরিয়াল দিলে এখানে নাম আসবে" />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">কাস্টমারের নাম</label>
              <input type="text" value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="w-full border p-2 rounded focus:outline-blue-500" placeholder="কাস্টমারের নাম লিখুন" />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">কাস্টমারের মোবাইল</label>
              <input type="text" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} className="w-full border p-2 rounded focus:outline-blue-500" placeholder="মোবাইল নম্বর" />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">বিক্রয় মূল্য (৳)</label>
              <input type="number" value={sellPrice} onChange={(e) => setSellPrice(e.target.value)} className="w-full border p-2 rounded focus:outline-blue-500" placeholder="টাকার পরিমাণ" required />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">জমা টাকা (৳)</label>
              <input type="number" value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)} className="w-full border p-2 rounded focus:outline-blue-500" placeholder="কাস্টমার কত টাকা দিলো" />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">ওয়ারেন্টি (যেমন: ১ বছর, ৬ মাস)</label>
              <input type="text" value={warranty} onChange={(e) => setWarranty(e.target.value)} className="w-full border p-2 rounded focus:outline-blue-500" placeholder="যেমন: 1 Year" />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">বাকি পরিশোধের তারিখ</label>
              <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="w-full border p-2 rounded focus:outline-blue-500" />
            </div>
          </div>

          <button type="submit" disabled={loading} className={`w-full mt-6 font-bold py-3 rounded transition ${loading ? 'bg-gray-400' : 'bg-green-600 hover:bg-green-700 text-white'}`}>
            {loading ? 'প্রসেস হচ্ছে...' : 'বিক্রয় সম্পন্ন করুন'}
          </button>
        </form>

        {showScanner && (
          <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center p-4 z-50">
            <div className="bg-white p-4 rounded-lg w-full max-w-md">
              <h3 className="text-lg font-bold mb-4 text-center">সিরিয়াল নম্বর স্ক্যান করুন</h3>
              <div id="reader" className="w-full"></div>
              <button type="button" onClick={() => setShowScanner(false)} className="w-full mt-4 bg-red-500 text-white py-2 rounded hover:bg-red-600">বাতিল করুন</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}