"use client";

import { useState } from "react";
import { FreeCashDonutSvg } from "./ChartsSvg";

export type PersonalEntry = {
  id: string;
  entry_type: string;
  category: string;
  concept: string;
  amount: number;
  entry_date: string;
};

type Props = {
  ownerId: string;
  entries: PersonalEntry[];
  onReload: () => void;
};

export function PersonalFinanceView({ ownerId, entries, onReload }: Props) {
  const [type, setType] = useState("retiro_ganancia");
  const [category, setCategory] = useState("Vivienda / Hogar");
  const [concept, setConcept] = useState("");
  const [amount, setAmount] = useState("");
  const [monthlyBudget, setMonthlyBudget] = useState(12000);
  const [goalName, setGoalName] = useState("Fondo de Emergencia Rancho");
  const [goalTarget, setGoalTarget] = useState(30000);
  const [saving, setSaving] = useState(false);

  const incomeTotal = entries
    .filter((e) => e.entry_type === "retiro_ganancia" || e.entry_type === "ingreso_extra")
    .reduce((a, b) => a + Number(b.amount), 0);

  const fixedCosts = entries
    .filter((e) => e.entry_type === "gasto_fijo" || e.entry_type === "deuda")
    .reduce((a, b) => a + Number(b.amount), 0);

  const variableSpend = entries
    .filter((e) => e.entry_type === "gasto_personal")
    .reduce((a, b) => a + Number(b.amount), 0);

  const savingsTotal = entries
    .filter((e) => e.entry_type === "ahorro_inversion")
    .reduce((a, b) => a + Number(b.amount), 0);

  const freeCash = incomeTotal - fixedCosts - variableSpend - savingsTotal;
  const budgetUsedPct = Math.min(100, ((fixedCosts + variableSpend) / Math.max(1, monthlyBudget)) * 100);
  const goalProgressPct = Math.min(100, (savingsTotal / Math.max(1, goalTarget)) * 100);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!concept.trim() || Number(amount) <= 0) return;
    setSaving(true);
    try {
      const res = await fetch("/api/personal-finances", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          owner_id: ownerId,
          entry_type: type,
          category,
          concept: concept.trim(),
          amount: Number(amount),
        }),
      });
      if (res.ok) {
        setConcept("");
        setAmount("");
        onReload();
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4 apple-enter">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <FreeCashDonutSvg
          income={incomeTotal}
          fixedCosts={fixedCosts}
          variableSpend={variableSpend}
          freeCash={freeCash}
        />

        <div className="bg-white/90 rounded-2xl border border-slate-200/80 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span>Presupuesto Mensual</span>
            <span>{budgetUsedPct.toFixed(0)}% usado</span>
          </div>
          <div className="flex items-center gap-2 mb-2">
            <span className="text-xs text-slate-500">Meta límite $</span>
            <input
              type="number"
              value={monthlyBudget}
              onChange={(e) => setMonthlyBudget(Math.max(1, Number(e.target.value)))}
              className="w-28 border rounded-lg px-2 py-0.5 text-sm font-semibold"
            />
          </div>
          <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full ${budgetUsedPct > 90 ? "bg-rose-500" : "bg-emerald-600"}`}
              style={{ width: `${budgetUsedPct}%` }}
            />
          </div>
          <p className="text-xs text-slate-500 mt-2">
            Gastado: ${(fixedCosts + variableSpend).toFixed(2)} · Ahorro/Inversión: ${savingsTotal.toFixed(2)}
          </p>
        </div>

        <div className="bg-white/90 rounded-2xl border border-slate-200/80 p-4 shadow-sm">
          <div className="text-xs text-slate-500">Meta Personal</div>
          <input
            value={goalName}
            onChange={(e) => setGoalName(e.target.value)}
            className="font-semibold text-sm text-slate-900 w-full border-b border-transparent focus:border-slate-300 outline-none my-1"
          />
          <div className="flex items-center justify-between text-xs text-slate-600 mb-1.5">
            <span>${savingsTotal.toFixed(0)}</span>
            <span className="flex items-center gap-1">
              Objetivo $
              <input
                type="number"
                value={goalTarget}
                onChange={(e) => setGoalTarget(Math.max(1, Number(e.target.value)))}
                className="w-20 border rounded px-1.5 py-0.5"
              />
            </span>
          </div>
          <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full bg-sky-600" style={{ width: `${goalProgressPct}%` }} />
          </div>
          <p className="text-xs text-slate-500 mt-2">Avance: {goalProgressPct.toFixed(1)}%</p>
        </div>
      </div>

      <div className="bg-white/90 rounded-2xl border border-slate-200/80 p-4 shadow-sm">
        <h3 className="font-bold text-slate-900 mb-3">Registrar Movimiento Personal (Aislado de Caja)</h3>
        <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-5 gap-2 mb-4">
          <select value={type} onChange={(e) => setType(e.target.value)} className="border rounded-xl p-2 text-sm">
            <option value="retiro_ganancia">Retiro de Ganancia</option>
            <option value="ingreso_extra">Ingreso Extra</option>
            <option value="gasto_fijo">Gasto Fijo</option>
            <option value="deuda">Pago de Deuda</option>
            <option value="gasto_personal">Gasto Variable</option>
            <option value="ahorro_inversion">Ahorro / Inversión</option>
          </select>
          <input
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="Categoría"
            className="border rounded-xl p-2 text-sm"
          />
          <input
            value={concept}
            onChange={(e) => setConcept(e.target.value)}
            placeholder="Concepto"
            className="border rounded-xl p-2 text-sm"
          />
          <input
            type="number"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Monto $"
            className="border rounded-xl p-2 text-sm"
          />
          <button
            type="submit"
            disabled={saving}
            className="bg-slate-900 text-white rounded-xl p-2 text-sm font-semibold apple-btn"
          >
            {saving ? "Guardando..." : "Agregar"}
          </button>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b text-slate-500 text-xs">
                <th className="py-2">Fecha</th>
                <th className="py-2">Tipo</th>
                <th className="py-2">Categoría</th>
                <th className="py-2">Concepto</th>
                <th className="py-2 text-right">Monto</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((item) => (
                <tr key={item.id} className="border-b border-slate-100">
                  <td className="py-2">{item.entry_date}</td>
                  <td className="py-2">{item.entry_type}</td>
                  <td className="py-2">{item.category}</td>
                  <td className="py-2">{item.concept}</td>
                  <td className="py-2 text-right font-semibold">${Number(item.amount).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}