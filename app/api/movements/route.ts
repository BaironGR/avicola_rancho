import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export async function GET() {
  const supabase = getSupabaseAdmin();

  const [invRes, approvalsRes, shiftsRes, expensesRes] = await Promise.all([
    supabase
      .from("inventory_movements")
      .select("id, movement_type, quantity_delta, unit_cost, notes, created_at, products(name, unit_type), profiles(full_name)")
      .order("created_at", { ascending: false })
      .limit(80),
    supabase
      .from("approval_requests")
      .select("id, status, reason, created_at, sales(folio, total_amount, status, profiles!sales_cashier_id_fkey(full_name))")
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("cash_shifts")
      .select("*")
      .order("closed_at", { ascending: false })
      .limit(40),
    supabase
      .from("operating_expenses")
      .select("id, category, concept, amount, expense_date, created_at, profiles(full_name)")
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  return NextResponse.json({
    inventoryMovements: invRes.data ?? [],
    cancellations: approvalsRes.data ?? [],
    shifts: shiftsRes.data ?? [],
    expenses: expensesRes.data ?? [],
  });
}