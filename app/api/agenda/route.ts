import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export async function GET() {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("customer_agenda")
    .select("*")
    .order("last_interaction", { ascending: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ contacts: data ?? [] });
}

export async function POST(req: Request) {
  try {
    const { phone, full_name, notes, promo_tag, last_interaction, created_by } = await req.json();
    if (!phone?.trim() || !full_name?.trim()) {
      return NextResponse.json({ error: "Teléfono y nombre son obligatorios." }, { status: 400 });
    }
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("customer_agenda")
      .insert({
        phone: phone.trim(),
        full_name: full_name.trim(),
        notes: (notes || "").trim(),
        promo_tag: (promo_tag || "General").trim(),
        last_interaction: last_interaction || new Date().toISOString().slice(0, 10),
        created_by: created_by || null,
      })
      .select("*")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ contact: data }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error al guardar contacto" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const { id, notes, promo_tag, last_interaction } = await req.json();
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("customer_agenda")
      .update({
        notes: (notes || "").trim(),
        promo_tag: (promo_tag || "General").trim(),
        last_interaction: last_interaction || new Date().toISOString().slice(0, 10),
      })
      .eq("id", id)
      .select("*")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ contact: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error al actualizar contacto" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "ID requerido" }, { status: 400 });

  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from("customer_agenda").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}