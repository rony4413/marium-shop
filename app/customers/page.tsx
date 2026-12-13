const summary = useMemo(() => {
    let totalBill = 0;
    let totalPaid = 0;
    let totalDue = 0;
    let totalProfit = 0;
    const soldItems: any[] = [];
    const methods = new Set<string>();

    for (const sale of customerSales) {
      const bill = Number(sale.total_amount || 0);
      const paid = Number(sale.paid_amount || 0);
      const due = Number(sale.due_amount || 0);

      totalBill += bill;
      totalPaid += paid;
      totalDue += due;

      if (sale.payment_method) {
        methods.add(String(sale.payment_method));
      } else if (paid > 0 && due === 0) {
        methods.add('ক্যাশ / পরিশোধিত');
      } else if (due > 0) {
        methods.add('বাকি / আংশিক পেমেন্ট');
      }

      const items = sale.sale_items || [];
      if (items.length > 0) {
        // ১. আগে সব আইটেমের মোট বিক্রয়মূল্য ও ক্রয়মূল্য বের করি
        const parsedItems = items.map((it: any) => {
          const qty = Number(it.qty || 1);
          const itemSell =
            it.total_price !== undefined && it.total_price !== null
              ? Number(it.total_price)
              : Number(it.unit_price || 0) * qty;
          const unitCost = Number(it.unit_cost ?? it.products?.purchase_price ?? 0);
          const itemCost = unitCost * qty;
          return { raw: it, qty, itemSell, itemCost };
        });

        const rawItemsSellSum = parsedItems.reduce((sum: number, x: any) => sum + x.itemSell, 0);
        const rawItemsCostSum = parsedItems.reduce((sum: number, x: any) => sum + x.itemCost, 0);

        // ২. ডিসকাউন্ট বের করা (কলাম থাকলে বা আইটেম যোগফল থেকে বিল কম হলে)
        const explicitDiscount = Number(sale.discount ?? sale.discount_amount ?? 0);
        const inferredDiscount =
          rawItemsSellSum > bill && bill > 0 ? rawItemsSellSum - bill : 0;
        const saleDiscount = explicitDiscount > 0 ? explicitDiscount : inferredDiscount;

        // ৩. ডিসকাউন্ট বাদ দিয়ে এই বিলের প্রকৃত প্রফিট
        const effectiveSaleSell = Math.max(0, rawItemsSellSum - saleDiscount);
        const saleProfit = effectiveSaleSell - rawItemsCostSum;
        totalProfit += saleProfit;

        // ৪. প্রতিটি আইটেমে আনুপাতিক ডিসকাউন্ট বসিয়ে তালিকা তৈরি
        for (const p of parsedItems) {
          const it = p.raw;
          const shareRatio = rawItemsSellSum > 0 ? p.itemSell / rawItemsSellSum : 0;
          const itemDiscount = saleDiscount * shareRatio;
          const netItemSell = p.itemSell - itemDiscount;
          const itemProfit = netItemSell - p.itemCost;
          const supplierName = getSupplierName(it.products);

          soldItems.push({
            id: `${sale.id}-${it.id}`,
            saleId: sale.id,
            saleDate: sale.sale_date,
            productName: it.products?.name || 'Unnamed Product',
            supplierName,
            serialNo: it.product_serials?.serial_no || '',
            qty: p.qty,
            itemSell: netItemSell,
            itemCost: p.itemCost,
            itemProfit,
            paymentMethod: sale.payment_method || (due > 0 ? 'বাকি / আংশিক' : 'ক্যাশ'),
            paidAmount: paid,
          });
        }
      } else {
        const fallbackCost = Number(sale.total_cost || 0);
        totalProfit += bill - fallbackCost;
      }
    }

    return {
      totalBill,
      totalPaid,
      totalDue,
      totalProfit,
      soldItems,
      paymentMethodsText: methods.size > 0 ? Array.from(methods).join(', ') : 'N/A',
    };
  }, [customerSales]);