import { supabase } from '../app/supabase';

export async function fetchReturnAdjustmentsBySaleIds(saleIds: Array<string | number>) {
  const map: Record<
    string,
    {
      returnedSellTotal: number;
      returnedCostTotal: number;
      extraAmountTotal: number;
      refundTotal: number;
      itemsBySaleItemId: Record<string, { qty: number; condition: string }>;
    }
  > = {};

  const ids = Array.from(new Set(saleIds.map((x) => String(x)).filter(Boolean)));
  if (ids.length === 0) return map;

  const { data: returnsData } = await supabase
    .from('sales_returns')
    .select('*')
    .in('sale_id', ids);

  const returnIds = (returnsData || []).map((r: any) => r.id).filter(Boolean);
  let returnItems: any[] = [];
  if (returnIds.length > 0) {
    const { data } = await supabase
      .from('sales_return_items')
      .select('*')
      .in('return_id', returnIds);
    returnItems = data || [];
  }

  const returnById = new Map<string, any>();
  for (const r of returnsData || []) {
    returnById.set(String(r.id), r);
    const sid = String(r.sale_id);
    if (!map[sid]) {
      map[sid] = {
        returnedSellTotal: 0,
        returnedCostTotal: 0,
        extraAmountTotal: 0,
        refundTotal: 0,
        itemsBySaleItemId: {},
      };
    }
    const kind = String(r.return_type || '').toLowerCase();
    const extra = Number(r.extra_amount ?? r.new_items_total ?? 0);
    const refund = Number(r.refund_amount ?? r.total_return_amount ?? 0);
    if (kind === 'exchange') {
      map[sid].extraAmountTotal += Math.max(0, extra);
    } else {
      map[sid].refundTotal += Math.max(0, refund);
    }
  }

  for (const ri of returnItems) {
    const r = returnById.get(String(ri.return_id));
    if (!r) continue;
    const sid = String(r.sale_id);
    if (!map[sid]) {
      map[sid] = {
        returnedSellTotal: 0,
        returnedCostTotal: 0,
        extraAmountTotal: 0,
        refundTotal: 0,
        itemsBySaleItemId: {},
      };
    }
    const qty = Number(ri.quantity ?? ri.qty ?? 0);
    const unitPrice = Number(ri.unit_price ?? ri.price ?? 0);
    const unitCost = Number(ri.cost_price ?? ri.buy_price ?? 0);
    map[sid].returnedSellTotal += qty * unitPrice;
    map[sid].returnedCostTotal += qty * unitCost;

    if (ri.sale_item_id != null) {
      const k = String(ri.sale_item_id);
      const prev = map[sid].itemsBySaleItemId[k]?.qty || 0;
      map[sid].itemsBySaleItemId[k] = {
        qty: prev + qty,
        condition: ri.condition || 'Fresh',
      };
    }
  }

  return map;
}
