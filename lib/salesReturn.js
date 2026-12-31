import { supabase } from '../app/items/[id]/supabase';

export async function submitSalesReturn({
  returnType,
  originalSaleId,
  exchangeSaleId = null,
  customerId = null,
  newItemsTotal = 0,
  paymentMethod = 'cash',
  note = '',
  items = [],
}) {
  const { data, error } = await supabase.rpc('process_sales_return', {
    p_return_type: returnType,
    p_original_sale_id: originalSaleId,
    p_exchange_sale_id: exchangeSaleId,
    p_customer_id: customerId,
    p_new_items_total: newItemsTotal,
    p_payment_method: paymentMethod,
    p_note: note,
    p_items: items,
  });

  if (error) {
    console.error('Return/Exchange failed:', error.message);
    throw error;
  }

  return data;
}
