import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export async function GET() {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("approval_requests")
    .select("id, reason, one_click_token, created_at, sales(folio, total_amount, created_at)")
    .eq("status", "pending")
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ pending: data ?? [] });
}

export async function POST(req: Request) {
  const { token, approve, resolver_id } = await req.json();
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase.rpc("rpc_resolve_cancellation", {
    p_token: token,
    p_approve: approve,
    p_resolver_id: resolver_id || null,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ result: data });
}