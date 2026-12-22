import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export async function GET() {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("operating_expenses")
    .select("*")
    .order("expense_date", { ascending: false })
    .limit(100);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ expenses: data ?? [] });
}

export async function POST(req: Request) {
  try {
    const { category, concept, amount, expense_date, created_by } = await req.json();
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("operating_expenses")
      .insert({
        category: category || "Operación",
        concept,
        amount: Number(amount),
        expense_date: expense_date || new Date().toISOString().slice(0, 10),
        created_by: created_by || null,
      })
      .select("*")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ expense: data }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error al guardar gasto" },
      { status: 500 }
    );
  }
}