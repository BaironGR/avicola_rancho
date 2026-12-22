import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

const APPROVAL_RECIPIENTS = [
  "dianaleticia689@gmail.com",
  "avicolarancho@gmail.com",
];

function getApprovalRecipients() {
  const fromEnv = (process.env.APPROVAL_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter((e) => e && !e.includes("bairon"));

  return Array.from(new Set(fromEnv.length ? fromEnv : APPROVAL_RECIPIENTS));
}

export async function POST(req: Request) {
  try {
    const { sale_id, requested_by, reason } = await req.json();
    const supabase = getSupabaseAdmin();

    const { data: sale } = await supabase
      .from("sales")
      .select(
        "folio, total_amount, profiles!sales_cashier_id_fkey(full_name), sale_items(quantity, unit_price, subtotal, products(name, unit_type))"
      )
      .eq("id", sale_id)
      .single();

    const token = crypto.randomUUID();
    const { error } = await supabase.from("approval_requests").insert({
      sale_id,
      requested_by,
      reason,
      one_click_token: token,
      status: "pending",
    });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    const rawProfiles = sale?.profiles as { full_name?: string } | { full_name?: string }[] | null;
    const cashierName = Array.isArray(rawProfiles)
      ? rawProfiles[0]?.full_name || "Cajero"
      : rawProfiles?.full_name || "Cajero";

    const itemsHtml = ((sale?.sale_items as unknown[]) || [])
      .map((raw) => {
        const it = raw as {
          quantity: number;
          subtotal: number;
          products?: { name?: string; unit_type?: string } | { name?: string; unit_type?: string }[] | null;
        };
        const prod = Array.isArray(it.products) ? it.products[0] : it.products;
        return `<li>${it.quantity} ${prod?.unit_type || ""} — ${prod?.name || "Producto"} ($${Number(it.subtotal).toFixed(2)})</li>`;
      })
      .join("");

    const baseUrl = process.env.APP_BASE_URL || "http://localhost:3000";
    const approveUrl = `${baseUrl}/api/approvals/one-click?token=${token}&action=approve`;
    const rejectUrl = `${baseUrl}/api/approvals/one-click?token=${token}&action=reject`;
    const recipients = getApprovalRecipients();

    if (process.env.RESEND_API_KEY && recipients.length > 0) {
      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: process.env.RESEND_FROM || "Avícola Rancho POS <onboarding@resend.dev>",
          to: recipients,
          subject: `Solicitud Cancelación Ticket #${sale?.folio ?? ""} — ${cashierName}`,
          html: `
            <h2>Solicitud de Cancelación de Venta</h2>
            <p><strong>Cajero:</strong> ${cashierName}</p>
            <p><strong>Ticket / Folio:</strong> #${sale?.folio ?? sale_id.slice(0, 8)}</p>
            <p><strong>Total:</strong> $${Number(sale?.total_amount ?? 0).toFixed(2)}</p>
            <p><strong>Motivo:</strong> ${reason}</p>
            <h4>Productos de la venta:</h4>
            <ul>${itemsHtml}</ul>
            <p style="margin-top:16px;">
              <a href="${approveUrl}" style="background:#059669;color:#fff;padding:10px 16px;text-decoration:none;border-radius:6px;margin-right:8px;">Aprobar Cancelación</a>
              <a href="${rejectUrl}" style="background:#dc2626;color:#fff;padding:10px 16px;text-decoration:none;border-radius:6px;">Rechazar</a>
            </p>
          `,
        }),
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error inesperado" },
      { status: 500 }
    );
  }
}