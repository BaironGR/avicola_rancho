import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export async function POST(req: Request) {
  try {
    const { product_id, quantity, reason, notes, user_id } = await req.json();
    const supabase = getSupabaseAdmin();

    const { data: prod, error: prodErr } = await supabase
      .from("products")
      .select("weighted_avg_cost, stock_quantity")
      .eq("id", product_id)
      .single();

    if (prodErr || !prod) {
      return NextResponse.json({ error: "Producto no encontrado" }, { status: 404 });
    }

    const costLoss = Number((Number(quantity) * Number(prod.weighted_avg_cost)).toFixed(2));

    const { error: logErr } = await supabase.from("shrinkage_logs").insert({
      product_id,
      quantity,
      reason,
      cost_loss: costLoss,
      notes: notes || "",
      created_by: user_id,
    });

    if (logErr) {
      return NextResponse.json({ error: logErr.message }, { status: 500 });
    }

    await supabase
      .from("products")
      .update({ stock_quantity: Number(prod.stock_quantity) - Number(quantity) })
      .eq("id", product_id);

    await supabase.from("inventory_movements").insert({
      product_id,
      movement_type: "merma",
      quantity_delta: -Number(quantity),
      unit_cost: prod.weighted_avg_cost,
      notes: `${reason}: ${notes || ""}`,
      created_by: user_id,
    });

    return NextResponse.json({ ok: true, cost_loss: costLoss }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error inesperado" },
      { status: 500 }
    );
  }
}
