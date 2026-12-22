import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export async function POST(req: Request) {
  try {
    const { role, username, password } = await req.json();
    const supabase = getSupabaseAdmin();

    const { data: user, error } = await supabase
      .from("profiles")
      .select("id, full_name, role, username, password_hash, active")
      .eq("username", String(username || "").trim().toLowerCase())
      .eq("role", role)
      .eq("active", true)
      .single();

    if (error || !user || user.password_hash !== password) {
      return NextResponse.json(
        { error: "Usuario, contraseña o perfil incorrectos." },
        { status: 401 }
      );
    }

    return NextResponse.json({
      user: {
        id: user.id,
        full_name: user.full_name,
        role: user.role,
        username: user.username,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error de autenticación" },
      { status: 500 }
    );
  }
}