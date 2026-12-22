import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export async function POST(req: Request) {
  try {
    const { bulk_product_id, bags = 1, user_id } = await req.json();
    if (!bulk_product_id || !user_id) {
      return NextResponse.json({ error: "bulk_product_id y user_id son obligatorios." }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { error } = await supabase.rpc("rpc_open_bulk_bag", {
      p_bulk_product_id: bulk_product_id,
      p_bags: bags,
      p_user_id: user_id,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error inesperado" },
      { status: 500 }
    );
  }
}