import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export async function GET() {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, role, username, active, created_at")
    .eq("active", true)
    .order("role", { ascending: false })
    .order("full_name", { ascending: true });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ users: data ?? [] });
}

export async function POST(req: Request) {
  try {
    const { full_name, username, password } = await req.json();
    if (!full_name || !username || !password) {
      return NextResponse.json({ error: "Nombre, usuario y contraseña requeridos." }, { status: 400 });
    }
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("profiles")
      .insert({
        id: crypto.randomUUID(),
        full_name: full_name.trim(),
        username: username.trim().toLowerCase(),
        password_hash: password,
        role: "cashier",
        active: true,
      })
      .select("id, full_name, role, username, active")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ user: data }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error al crear cajero" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "ID requerido" }, { status: 400 });

  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from("profiles")
    .update({ active: false })
    .eq("id", id)
    .eq("role", "cashier");

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}