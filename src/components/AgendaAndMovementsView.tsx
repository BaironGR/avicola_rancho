"use client";

import { useState } from "react";

export type AgendaContact = {
  id: string;
  phone: string;
  full_name: string;
  notes: string;
  promo_tag: string;
  last_interaction: string;
};

export type MovementPayload = {
  inventoryMovements: {
    id: string;
    movement_type: string;
    quantity_delta: number;
    notes: string;
    created_at: string;
    products?: { name?: string; unit_type?: string } | null;
    profiles?: { full_name?: string } | null;
  }[];
  cancellations: {
    id: string;
    status: string;
    reason: string;
    created_at: string;
    sales?: {
      folio?: number;
      total_amount?: number;
      profiles?: { full_name?: string } | null;
    } | null;
  }[];
  shifts: {
    id: string;
    cashier_name: string;
    expected_cash: number;
    declared_cash: number;
    diff_cash: number;
    closed_at: string;
  }[];
  expenses: {
    id: string;
    category: string;
    concept: string;
    amount: number;
    expense_date: string;
    profiles?: { full_name?: string } | null;
  }[];
};

export function AgendaView({
  userId,
  contacts,
  onReload,
}: {
  userId: string;
  contacts: AgendaContact[];
  onReload: () => void;
}) {
  const [phone, setPhone] = useState("");
  const [fullName, setFullName] = useState("");
  const [promoTag, setPromoTag] = useState("Mayoreo / Bultos");
  const [lastInteraction, setLastInteraction] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");
  const [filter, setFilter] = useState("");

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!phone.trim() || !fullName.trim()) return;
    const res = await fetch("/api/agenda", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        phone,
        full_name: fullName,
        promo_tag: promoTag,
        last_interaction: lastInteraction,
        notes,
        created_by: userId,
      }),
    });
    if (res.ok) {
      setPhone("");
      setFullName("");
      setNotes("");
      onReload();
    }
  }

  async function handleTouchToday(c: AgendaContact) {
    const today = new Date().toISOString().slice(0, 10);
    await fetch("/api/agenda", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: c.id,
        notes: c.notes,
        promo_tag: c.promo_tag,
        last_interaction: today,
      }),
    });
    onReload();
  }

  async function handleDelete(id: string) {
    if (!window.confirm("¿Eliminar este contacto de la agenda?")) return;
    await fetch(`/api/agenda?id=${id}`, { method: "DELETE" });
    onReload();
  }

  const visible = contacts.filter(
    (c) =>
      c.full_name.toLowerCase().includes(filter.toLowerCase()) ||
      c.phone.includes(filter) ||
      c.promo_tag.toLowerCase().includes(filter.toLowerCase())
  );

  return (
    <div className="space-y-4 apple-enter">
      <div className="bg-white/95 p-5 rounded-3xl border border-slate-200/80 shadow-xs">
        <h2 className="font-bold text-lg mb-3">Agenda de Clientes · Seguimiento y Promociones</h2>
        <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-5 gap-2 text-sm">
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Teléfono / WhatsApp"
            className="border rounded-2xl p-2.5"
            required
          />
          <input
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Nombre del cliente"
            className="border rounded-2xl p-2.5"
            required
          />
          <input
            value={promoTag}
            onChange={(e) => setPromoTag(e.target.value)}
            placeholder="Etiqueta promo (ej. 2x1 bultos)"
            className="border rounded-2xl p-2.5"
          />
          <input
            type="date"
            value={lastInteraction}
            onChange={(e) => setLastInteraction(e.target.value)}
            className="border rounded-2xl p-2.5"
          />
          <button type="submit" className="bg-emerald-700 text-white rounded-2xl p-2.5 font-semibold apple-btn">
            Guardar Cliente
          </button>
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Descripción / preferencias (ej. compra maíz quebrado cada 15 días)"
            className="sm:col-span-5 border rounded-2xl p-2.5"
          />
        </form>
      </div>

      <div className="bg-white/95 p-5 rounded-3xl border border-slate-200/80 shadow-xs">
        <div className="flex flex-wrap justify-between items-center gap-2 mb-3">
          <h3 className="font-bold text-base">Lista para Promociones Personalizadas ({visible.length})</h3>
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Buscar por nombre, número o promo..."
            className="border rounded-2xl px-3 py-1.5 text-sm w-full sm:w-72"
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b text-xs text-slate-500">
                <th className="py-2">Número</th>
                <th className="py-2">Nombre</th>
                <th className="py-2">Descripción</th>
                <th className="py-2">Promo</th>
                <th className="py-2">Última interacción</th>
                <th className="py-2 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((c) => (
                <tr key={c.id} className="border-b border-slate-100">
                  <td className="py-2.5 font-mono text-xs">{c.phone}</td>
                  <td className="py-2.5 font-semibold">{c.full_name}</td>
                  <td className="py-2.5 text-xs text-slate-600">{c.notes || "-"}</td>
                  <td className="py-2.5">
                    <span className="px-2 py-0.5 rounded-full text-xs bg-amber-100 text-amber-900">{c.promo_tag}</span>
                  </td>
                  <td className="py-2.5 text-xs">{c.last_interaction}</td>
                  <td className="py-2.5 text-right flex justify-end gap-1.5">
                    <button
                      onClick={() => handleTouchToday(c)}
                      className="text-xs bg-sky-100 text-sky-800 px-2.5 py-1 rounded-full font-medium apple-btn"
                    >
                      Marcar hoy
                    </button>
                    <button
                      onClick={() => handleDelete(c.id)}
                      className="text-xs bg-rose-100 text-rose-800 px-2.5 py-1 rounded-full font-medium apple-btn"
                    >
                      Borrar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function MovementsView({ data }: { data: MovementPayload }) {
  const [subTab, setSubTab] = useState<"all" | "cancellations" | "shifts">("all");

  return (
    <div className="bg-white/95 p-5 rounded-3xl border border-slate-200/80 shadow-xs space-y-4 apple-enter">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-bold text-lg">Bitácora de Movimientos, Cancelaciones y Cortes</h2>
          <p className="text-xs text-slate-500">Trazabilidad completa de Bairon, Diana, Arley y cajeros</p>
        </div>
        <div className="flex gap-1.5 text-xs">
          <button
            onClick={() => setSubTab("all")}
            className={`px-3 py-1.5 rounded-full font-semibold ${subTab === "all" ? "bg-slate-900 text-white" : "bg-slate-100"}`}
          >
            Movimientos de Todos
          </button>
          <button
            onClick={() => setSubTab("cancellations")}
            className={`px-3 py-1.5 rounded-full font-semibold ${subTab === "cancellations" ? "bg-rose-700 text-white" : "bg-slate-100"}`}
          >
            Cancelaciones ({data.cancellations.length})
          </button>
          <button
            onClick={() => setSubTab("shifts")}
            className={`px-3 py-1.5 rounded-full font-semibold ${subTab === "shifts" ? "bg-amber-600 text-white" : "bg-slate-100"}`}
          >
            Cortes Finales ({data.shifts.length})
          </button>
        </div>
      </div>

      {subTab === "all" && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b text-xs text-slate-500">
                <th className="py-2">Fecha</th>
                <th className="py-2">Usuario</th>
                <th className="py-2">Tipo</th>
                <th className="py-2">Producto</th>
                <th className="py-2">Cantidad</th>
                <th className="py-2">Detalle</th>
              </tr>
            </thead>
            <tbody>
              {data.inventoryMovements.map((m) => (
                <tr key={m.id} className="border-b border-slate-100">
                  <td className="py-2 text-xs">{new Date(m.created_at).toLocaleString("es-MX")}</td>
                  <td className="py-2 font-medium">{m.profiles?.full_name || "Sistema"}</td>
                  <td className="py-2 text-xs">{m.movement_type}</td>
                  <td className="py-2">{m.products?.name || "-"}</td>
                  <td className="py-2 font-semibold">
                    {Number(m.quantity_delta).toFixed(2)} {m.products?.unit_type || ""}
                  </td>
                  <td className="py-2 text-xs text-slate-500">{m.notes || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {subTab === "cancellations" && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b text-xs text-slate-500">
                <th className="py-2">Fecha</th>
                <th className="py-2">Folio</th>
                <th className="py-2">Cajero</th>
                <th className="py-2">Monto</th>
                <th className="py-2">Motivo</th>
                <th className="py-2">Estado</th>
              </tr>
            </thead>
            <tbody>
              {data.cancellations.map((c) => (
                <tr key={c.id} className="border-b border-slate-100">
                  <td className="py-2 text-xs">{new Date(c.created_at).toLocaleString("es-MX")}</td>
                  <td className="py-2 font-mono">#{c.sales?.folio ?? "S/N"}</td>
                  <td className="py-2">{c.sales?.profiles?.full_name || "-"}</td>
                  <td className="py-2 font-semibold">${Number(c.sales?.total_amount ?? 0).toFixed(2)}</td>
                  <td className="py-2 text-xs">{c.reason}</td>
                  <td className="py-2">
                    <span className="px-2 py-0.5 rounded-full text-xs bg-slate-100 font-semibold">{c.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {subTab === "shifts" && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b text-xs text-slate-500">
                <th className="py-2">Cierre</th>
                <th className="py-2">Usuario</th>
                <th className="py-2 text-right">Esperado</th>
                <th className="py-2 text-right">Declarado</th>
                <th className="py-2 text-right">Diferencia</th>
              </tr>
            </thead>
            <tbody>
              {data.shifts.map((s) => (
                <tr key={s.id} className="border-b border-slate-100">
                  <td className="py-2 text-xs">{new Date(s.closed_at).toLocaleString("es-MX")}</td>
                  <td className="py-2 font-medium">{s.cashier_name}</td>
                  <td className="py-2 text-right">${Number(s.expected_cash).toFixed(2)}</td>
                  <td className="py-2 text-right">${Number(s.declared_cash).toFixed(2)}</td>
                  <td className={`py-2 text-right font-bold ${Number(s.diff_cash) < 0 ? "text-rose-600" : "text-emerald-700"}`}>
                    ${Number(s.diff_cash).toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}