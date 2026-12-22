import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const includePersonal = searchParams.get("personal") === "true";

    const supabase = getSupabaseAdmin();
    const { data: summary, error } = await supabase
      .from("view_daily_business_summary")
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    let personal = null;
    if (includePersonal) {
      const { data: entries } = await supabase
        .from("personal_finances")
        .select("*")
        .order("entry_date", { ascending: false })
        .limit(30);
      personal = entries ?? [];
    }

    return NextResponse.json({ summary, personal });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error inesperado" },
      { status: 500 }
    );
  }
}