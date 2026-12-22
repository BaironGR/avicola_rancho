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

async function computeShiftPreview(supabase: ReturnType<typeof getSupabaseAdmin>) {
  const { data: lastShift } = await supabase
    .from("cash_shifts")
    .select("closed_at")
    .order("closed_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const sinceIso =
    lastShift?.closed_at || new Date(new Date().setHours(0, 0, 0, 0)).toISOString();

  const { data: salesRows, error: salesErr } = await supabase
    .from("sales")
    .select("total_amount, payment_method, status")
    .neq("status", "cancelled")
    .gte("created_at", sinceIso);

  if (salesErr) {
    throw new Error(salesErr.message);
  }

  let cashExpected = 0;
  let transferTotal = 0;
  let cardTotal = 0;
  let salesCount = 0;

  for (const row of salesRows ?? []) {
    const amount = Number(row.total_amount || 0);
    salesCount += 1;
    if (row.payment_method === "efectivo") cashExpected += amount;
    else if (row.payment_method === "transferencia") transferTotal += amount;
    else if (row.payment_method === "tarjeta") cardTotal += amount;
  }

  const grandTotal = Number((cashExpected + transferTotal + cardTotal).toFixed(2));

  return {
    sinceIso,
    salesCount,
    cashExpected: Number(cashExpected.toFixed(2)),
    transferTotal: Number(transferTotal.toFixed(2)),
    cardTotal: Number(cardTotal.toFixed(2)),
    grandTotal,
  };
}

export async function GET() {
  try {
    const supabase = getSupabaseAdmin();
    const preview = await computeShiftPreview(supabase);
    return NextResponse.json({ ok: true, preview });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error al calcular corte" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const { declared_cash, cashier_name = "Cajero", notes = "" } = await req.json();
    const declared = Number(declared_cash);

    if (Number.isNaN(declared) || declared < 0) {
      return NextResponse.json({ error: "Monto declarado inválido." }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const preview = await computeShiftPreview(supabase);
    const expected = preview.cashExpected;
    const diff = Number((declared - expected).toFixed(2));

    const { data: shiftRow, error: insertErr } = await supabase
      .from("cash_shifts")
      .insert({
        cashier_name: String(cashier_name || "Cajero").trim(),
        expected_cash: expected,
        declared_cash: declared,
        diff_cash: diff,
        notes: String(notes || "").trim(),
      })
      .select("*")
      .single();

    if (insertErr) {
      return NextResponse.json({ error: insertErr.message }, { status: 500 });
    }

    let emailSent = false;
    let emailError = "";
    const recipients = getApprovalRecipients();

    if (process.env.RESEND_API_KEY && recipients.length > 0) {
      try {
        const mailRes = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: process.env.RESEND_FROM || "Avícola Rancho POS <onboarding@resend.dev>",
            to: recipients,
            subject: `Corte de Caja — ${cashier_name}`,
            html: `
              <h2>Corte de Caja Finalizado</h2>
              <p><strong>Usuario:</strong> ${cashier_name}</p>
              <p><strong>Ventas del periodo:</strong> ${preview.salesCount}</p>
              <p><strong>Efectivo esperado:</strong> $${expected.toFixed(2)}</p>
              <p><strong>Efectivo declarado:</strong> $${declared.toFixed(2)}</p>
              <p><strong>Diferencia:</strong> $${diff.toFixed(2)}</p>
              <p><strong>Transferencia:</strong> $${preview.transferTotal.toFixed(2)}</p>
              <p><strong>Tarjeta:</strong> $${preview.cardTotal.toFixed(2)}</p>
              <p><strong>Total general:</strong> $${preview.grandTotal.toFixed(2)}</p>
              ${notes ? `<p><strong>Notas:</strong> ${notes}</p>` : ""}
            `,
          }),
        });

        if (mailRes.ok) {
          emailSent = true;
        } else {
          emailError = await mailRes.text();
        }
      } catch (e) {
        emailError = e instanceof Error ? e.message : "Error de red con Resend";
      }
    }

    return NextResponse.json({
      ok: true,
      shift: shiftRow,
      report: {
        expected,
        declared,
        diff,
        transferTotal: preview.transferTotal,
        cardTotal: preview.cardTotal,
        grandTotal: preview.grandTotal,
        salesCount: preview.salesCount,
      },
      emailSent,
      emailError: emailError || undefined,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error al cerrar turno" },
      { status: 500 }
    );
  }
}