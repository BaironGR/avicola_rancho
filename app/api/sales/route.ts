import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { shift_id, cashier_id, payment_method = "efectivo", items } = body;

    if (!cashier_id || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { error: "Faltan cashier_id o items válidos en la venta." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.rpc("rpc_process_sale", {
      p_shift_id: shift_id ?? null,
      p_cashier_id: cashier_id,
      p_payment_method: payment_method,
      p_items: items,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ sale_id: data }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error inesperado" },
      { status: 500 }
    );
  }
}