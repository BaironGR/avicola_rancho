"use client";

export type MetricSeries = {
  label: string;
  revenue: number;
  cogs: number;
  expenses: number;
  shrinkage: number;
  net: number;
};

export function AnalyticsBarsChart({ series }: { series: MetricSeries[] }) {
  const maxVal = Math.max(
    1,
    ...series.flatMap((s) => [s.revenue, s.cogs + s.expenses + s.shrinkage, Math.abs(s.net)])
  );

  return (
    <div className="bg-white/90 backdrop-blur rounded-2xl border border-slate-200/80 p-4 shadow-sm apple-enter">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <h3 className="font-semibold text-slate-900">Comparativa Visual (Ingresos vs. Costos y Utilidad)</h3>
          <p className="text-xs text-slate-500">Renderizado SVG ligero para bajo consumo de RAM</p>
        </div>
        <div className="flex flex-wrap gap-3 text-xs">
          <span className="flex items-center gap-1.5">
            <i className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block" /> Ventas
          </span>
          <span className="flex items-center gap-1.5">
            <i className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" /> Costos + Fugas
          </span>
          <span className="flex items-center gap-1.5">
            <i className="w-2.5 h-2.5 rounded-full bg-sky-600 inline-block" /> Utilidad Neta
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {series.map((item) => {
          const outflows = item.cogs + item.expenses + item.shrinkage;
          const hRev = Math.max(4, Math.round((item.revenue / maxVal) * 110));
          const hOut = Math.max(4, Math.round((outflows / maxVal) * 110));
          const hNet = Math.max(4, Math.round((Math.max(0, item.net) / maxVal) * 110));

          return (
            <div key={item.label} className="rounded-xl bg-slate-50 border border-slate-200/70 p-3">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-2">
                <span>{item.label}</span>
                <span className={item.net >= 0 ? "text-emerald-700" : "text-rose-600"}>
                  Neto: ${item.net.toFixed(0)}
                </span>
              </div>

              <svg viewBox="0 0 180 124" className="w-full h-28 overflow-visible">
                <line x1="0" y1="116" x2="180" y2="116" stroke="#cbd5e1" strokeWidth="1" />
                <rect x="16" y={116 - hRev} width="36" height={hRev} rx="6" fill="#059669" />
                <rect x="72" y={116 - hOut} width="36" height={hOut} rx="6" fill="#f43f5e" />
                <rect
                  x="128"
                  y={116 - hNet}
                  width="36"
                  height={hNet}
                  rx="6"
                  fill={item.net >= 0 ? "#0284c7" : "#991b1b"}
                />
              </svg>

              <div className="mt-2 grid grid-cols-3 text-[11px] text-slate-600 text-center">
                <span>${item.revenue.toFixed(0)}</span>
                <span>${outflows.toFixed(0)}</span>
                <span>${item.net.toFixed(0)}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function FreeCashDonutSvg({
  income,
  fixedCosts,
  variableSpend,
  freeCash,
}: {
  income: number;
  fixedCosts: number;
  variableSpend: number;
  freeCash: number;
}) {
  const total = Math.max(1, income + fixedCosts + variableSpend);
  const freePct = Math.max(0, Math.min(100, (Math.max(0, freeCash) / total) * 100));
  const r = 42;
  const c = 2 * Math.PI * r;
  const dash = (freePct / 100) * c;

  return (
    <div className="bg-white/90 rounded-2xl border border-slate-200/80 p-4 flex items-center gap-4 shadow-sm apple-enter">
      <svg viewBox="0 0 120 120" className="w-24 h-24 shrink-0">
        <circle cx="60" cy="60" r={r} fill="none" stroke="#e2e8f0" strokeWidth="14" />
        <circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          stroke={freeCash >= 0 ? "#10b981" : "#ef4444"}
          strokeWidth="14"
          strokeDasharray={`${dash} ${c}`}
          strokeLinecap="round"
          transform="rotate(-90 60 60)"
        />
        <text x="60" y="64" textAnchor="middle" className="fill-slate-800 text-xs font-bold">
          {freePct.toFixed(0)}%
        </text>
      </svg>
      <div className="space-y-1 text-sm">
        <div className="font-semibold text-slate-900">Dinero Libre Final</div>
        <div className="text-xl font-bold text-emerald-700">${freeCash.toFixed(2)}</div>
        <div className="text-xs text-slate-500">
          Gastos fijos: ${fixedCosts.toFixed(0)} · Variables: ${variableSpend.toFixed(0)}
        </div>
      </div>
    </div>
  );
}