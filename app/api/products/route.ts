import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

function generateSku(category?: string, name?: string, suffix?: string) {
  const catCode = String(category || "GEN").replace(/[^A-Z0-9]/gi, "").slice(0, 3).toUpperCase() || "GEN";
  const words = String(name || "PRD")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9\s]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const nameCode =
    (words.length > 1 ? words.map((w) => w[0]).join("") : words[0]?.slice(0, 4) || "PRD")
      .slice(0, 4)
      .toUpperCase();
  const tag = suffix || String(Math.floor(1000 + Math.random() * 9000));
  return `${catCode}-${nameCode}-${tag}`;
}

export async function GET() {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("products")
    .select("*")
    .eq("active", true)
    .order("name", { ascending: true });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ products: data ?? [] });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const supabase = getSupabaseAdmin();

    const baseSku =
      String(body.sku || "").trim().toUpperCase() || generateSku(body.category, body.name);

    const payload = {
      name: String(body.name || "").trim(),
      sku: baseSku,
      description: String(body.description || "").trim(),
      category: String(body.category || "otros").trim().toLowerCase(),
      unit_type: body.unit_type || "unidad",
      weighted_avg_cost: Number(body.weighted_avg_cost || 0),
      price_retail: Number(body.price_retail || 0),
      stock_quantity: Number(body.stock_quantity || 0),
      min_stock_alert: Number(body.min_stock_alert || 0),
      allow_price_override: Boolean(body.allow_price_override),
      bulk_parent_id: body.bulk_parent_id || null,
      bulk_conversion_factor: body.bulk_conversion_factor ? Number(body.bulk_conversion_factor) : null,
      active: body.active !== false,
    };

    let { data, error } = await supabase.from("products").insert(payload).select("*").single();

    if (error?.code === "23505") {
      const retrySku = generateSku(body.category, body.name, String(Date.now()).slice(-4));
      ({ data, error } = await supabase
        .from("products")
        .insert({ ...payload, sku: retrySku })
        .select("*")
        .single());
    }

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ product: data }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error al crear producto" },
      { status: 500 }
    );
  }
}