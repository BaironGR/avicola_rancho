import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export async function GET() {
  const supabase = getSupabaseAdmin();
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  const todayStr = now.toISOString().slice(0, 10);
  const weekAgo = new Date(now.getTime() - 7 * 86400000).toISOString();

  const [salesRes, expRes, shrinkRes, prodRes] = await Promise.all([
    supabase
      .from("sales")
      .select("id, total_amount, total_cost, status, created_at, profiles!sales_cashier_id_fkey(full_name)")
      .gte("created_at", startOfMonth),
    supabase.from("operating_expenses").select("*").gte("expense_date", startOfMonth.slice(0, 10)),
    supabase.from("shrinkage_logs").select("*").gte("created_at", startOfMonth),
    supabase.from("products").select("id, name, category, weighted_avg_cost, price_retail, stock_quantity").eq("active", true),
  ]);

  const sales = (salesRes.data ?? []).filter((s) => s.status === "completed");
  const cancelled = (salesRes.data ?? []).filter((s) => s.status === "cancelled");
  const expenses = expRes.data ?? [];
  const shrinkages = shrinkRes.data ?? [];
  const products = prodRes.data ?? [];

  const calcRange = (filterFn: (iso: string) => boolean) => {
    const s = sales.filter((x) => filterFn(x.created_at));
    const e = expenses.filter((x) => filterFn(x.expense_date));
    const sh = shrinkages.filter((x) => filterFn(x.created_at));
    const revenue = s.reduce((a, b) => a + Number(b.total_amount), 0);
    const cogs = s.reduce((a, b) => a + Number(b.total_cost || 0), 0);
    const expTotal = e.reduce((a, b) => a + Number(b.amount), 0);
    const shrinkTotal = sh.reduce((a, b) => a + Number(b.cost_loss || 0), 0);
    const net = revenue - cogs - expTotal - shrinkTotal;
    const marginPct = revenue > 0 ? (net / revenue) * 100 : 0;
    return { revenue, cogs, expenses: expTotal, shrinkage: shrinkTotal, net, marginPct };
  };

  const daily = calcRange((d) => d.slice(0, 10) === todayStr);
  const weekly = calcRange((d) => d >= weekAgo);
  const monthly = calcRange(() => true);

  const lowMarginProducts = products
    .map((p) => {
      const cost = Number(p.weighted_avg_cost || 0);
      const price = Number(p.price_retail || 0);
      const margin = price > 0 ? ((price - cost) / price) * 100 : 0;
      const suggestedPrice = cost > 0 ? Number((cost / 0.7).toFixed(2)) : price;
      return {
        id: p.id,
        name: p.name,
        category: p.category,
        cost,
        price,
        margin: Number(margin.toFixed(1)),
        suggestedPrice,
      };
    })
    .filter((p) => p.cost > 0 && p.margin < 30);

  const leaks = {
    shrinkageLoss: monthly.shrinkage,
    operatingExpenses: monthly.expenses,
    cancelledCount: cancelled.length,
    cancelledAmount: cancelled.reduce((a, b) => a + Number(b.total_amount), 0),
    topExpenseCategory: expenses.reduce((acc: Record<string, number>, cur) => {
      acc[cur.category] = (acc[cur.category] || 0) + Number(cur.amount);
      return acc;
    }, {}),
  };

  return NextResponse.json({
    daily,
    weekly,
    monthly,
    lowMarginProducts,
    leaks,
    expenses,
    salesByCashier: sales.reduce((acc: Record<string, number>, s) => {
      const name = (s.profiles as { full_name?: string } | null)?.full_name || "Sin asignar";
      acc[name] = (acc[name] || 0) + Number(s.total_amount);
      return acc;
    }, {}),
  });
}