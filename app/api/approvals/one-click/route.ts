import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const token = searchParams.get("token");
  const approve = searchParams.get("approve") === "true";

  if (!token) {
    return new NextResponse("<h1>Token faltante</h1>", {
      status: 400,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.rpc("rpc_resolve_cancellation", {
    p_token: token,
    p_approve: approve,
    p_resolver_id: null,
  });

  if (error) {
    return new NextResponse(`<h1>Error: ${error.message}</h1>`, {
      status: 500,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  }

  const mensaje =
    data === "APPROVED"
      ? "Cancelación aprobada. El inventario se devolvió automáticamente."
      : data === "REJECTED"
        ? "Cancelación rechazada. La venta sigue completada."
        : `Estado de solicitud: ${data}`;

  return new NextResponse(
    `<html><body style="font-family:sans-serif;padding:32px;"><h2>Avícola Rancho</h2><p>${mensaje}</p></body></html>`,
    { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }
  );
}