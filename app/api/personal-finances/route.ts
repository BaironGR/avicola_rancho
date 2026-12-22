import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const ownerId = searchParams.get("owner_id");
  if (!ownerId) {
    return NextResponse.json({ error: "owner_id requerido" }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("personal_finances")
    .select("*")
    .eq("owner_id", ownerId)
    .order("entry_date", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ entries: data ?? [] });
}

export async function POST(req: Request) {
  try {
    const { owner_id, entry_type, category, concept, amount, entry_date } = await req.json();
    const supabase = getSupabaseAdmin();

    const { data, error } = await supabase
      .from("personal_finances")
      .insert({
        owner_id,
        entry_type,
        category,
        concept,
        amount,
        entry_date: entry_date || new Date().toISOString().slice(0, 10),
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ entry: data }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error inesperado" },
      { status: 500 }
    );
  }
}