"use client";

import { useEffect, useState } from "react";

export const PRODUCT_CATEGORIES = [
  "alimentos",
  "animales",
  "insumos",
  "herramientas",
  "medicina",
  "suplemento",
  "empaques",
  "otros",
] as const;

function buildAutoSku(category: string, name: string) {
  const catCode = (category || "GEN").replace(/[^a-zA-Z0-9]/g, "").slice(0, 3).toUpperCase() || "GEN";
  const words = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9\s]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const nameCode =
    (words.length > 1 ? words.map((w) => w[0]).join("") : words[0]?.slice(0, 4) || "PRD")
      .slice(0, 4)
      .toUpperCase();
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `${catCode}-${nameCode}-${suffix}`;
}

type Props = {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
  bulkParents: { id: string; name: string }[];
};

export function InventoryModal({ open, onClose, onCreated, bulkParents }: Props) {
  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [skuTouched, setSkuTouched] = useState(false);
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<(typeof PRODUCT_CATEGORIES)[number]>("alimentos");
  const [unitType, setUnitType] = useState<"kg" | "unidad" | "bulto">("kg");
  const [cost, setCost] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("0");
  const [minStock, setMinStock] = useState("5");
  const [allowOverride, setAllowOverride] = useState(false);
  const [bulkParentId, setBulkParentId] = useState("");
  const [conversionFactor, setConversionFactor] = useState("40");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (skuTouched) return;
    if (!name.trim()) {
      setSku("");
      return;
    }
    setSku(buildAutoSku(category, name));
  }, [name, category, skuTouched]);

  if (!open) return null;

  const costNum = Number(cost) || 0;
  const priceNum = Number(price) || 0;
  const marginPct = priceNum > 0 ? ((priceNum - costNum) / priceNum) * 100 : 0;
  const suggested30 = costNum > 0 ? (costNum / 0.7).toFixed(2) : "0.00";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!name.trim() || priceNum <= 0) {
      setError("Completa nombre y precio de venta.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          sku: sku.trim().toUpperCase(),
          description: description.trim(),
          category,
          unit_type: unitType,
          weighted_avg_cost: costNum,
          price_retail: priceNum,
          stock_quantity: Number(stock) || 0,
          min_stock_alert: Number(minStock) || 0,
          allow_price_override: allowOverride,
          bulk_parent_id: bulkParentId || null,
          bulk_conversion_factor: bulkParentId ? Number(conversionFactor) || null : null,
          active: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error al guardar producto");
      setName("");
      setSku("");
      setSkuTouched(false);
      setDescription("");
      setCost("");
      setPrice("");
      onCreated();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 max-w-xl w-full p-5 shadow-2xl apple-enter max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-lg font-bold text-slate-900">Alta de Inventario</h3>
            <p className="text-xs text-slate-500">Margen objetivo mínimo: 30% para análisis de ventas</p>
          </div>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-900 text-xl font-bold">
            ×
          </button>
        </div>

        {error && (
          <div className="mb-3 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 mb-1">Nombre</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej. Iniciador Pollo Bulto 40kg"
                className="w-full border rounded-xl px-3 py-2"
                required
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-slate-600">SKU / Código (auto)</label>
                <button
                  type="button"
                  onClick={() => {
                    setSkuTouched(false);
                    setSku(buildAutoSku(category, name || "Producto"));
                  }}
                  className="text-[11px] text-emerald-700 hover:underline font-medium"
                >
                  Regenerar
                </button>
              </div>
              <input
                value={sku}
                onChange={(e) => {
                  setSkuTouched(true);
                  setSku(e.target.value.toUpperCase());
                }}
                placeholder="Se genera automático"
                className="w-full border rounded-xl px-3 py-2 font-mono text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Descripción</label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Uso recomendado, presentación o lote"
              className="w-full border rounded-xl px-3 py-2"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Categoría</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as (typeof PRODUCT_CATEGORIES)[number])}
                className="w-full border rounded-xl px-3 py-2 capitalize"
              >
                {PRODUCT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Tipo / Unidad</label>
              <select
                value={unitType}
                onChange={(e) => setUnitType(e.target.value as "kg" | "unidad" | "bulto")}
                className="w-full border rounded-xl px-3 py-2"
              >
                <option value="kg">Kilogramos (kg)</option>
                <option value="unidad">Unidad / Pieza</option>
                <option value="bulto">Bulto / Costal</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Stock Inicial</label>
              <input
                type="number"
                step="0.01"
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="w-full border rounded-xl px-3 py-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Costo ($)</label>
              <input
                type="number"
                step="0.01"
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                className="w-full border rounded-xl px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Precio Venta ($)</label>
              <input
                type="number"
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full border rounded-xl px-3 py-2"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Alerta Mínima</label>
              <input
                type="number"
                step="0.01"
                value={minStock}
                onChange={(e) => setMinStock(e.target.value)}
                className="w-full border rounded-xl px-3 py-2"
              />
            </div>
          </div>

          {costNum > 0 && (
            <div className="rounded-xl bg-slate-50 border p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span>
                Margen actual: <strong>{marginPct.toFixed(1)}%</strong>
              </span>
              {marginPct < 30 ? (
                <button
                  type="button"
                  onClick={() => setPrice(suggested30)}
                  className="bg-amber-100 text-amber-900 border border-amber-300 px-2.5 py-1 rounded-lg font-medium"
                >
                  Bajo 30% · Aplicar sugerido ${suggested30}
                </button>
              ) : (
                <span className="text-emerald-700 font-medium">Margen saludable (≥ 30%)</span>
              )}
            </div>
          )}

          {unitType === "bulto" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-xl bg-blue-50/70 border border-blue-200 p-3">
              <div>
                <label className="block text-xs font-medium text-blue-900 mb-1">Granel destino al abrir</label>
                <select
                  value={bulkParentId}
                  onChange={(e) => setBulkParentId(e.target.value)}
                  className="w-full border rounded-xl px-2.5 py-1.5 bg-white"
                >
                  <option value="">Sin conversión automática</option>
                  {bulkParents.map((bp) => (
                    <option key={bp.id} value={bp.id}>
                      {bp.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-blue-900 mb-1">Kilos por bulto</label>
                <input
                  type="number"
                  step="0.5"
                  value={conversionFactor}
                  onChange={(e) => setConversionFactor(e.target.value)}
                  className="w-full border rounded-xl px-2.5 py-1.5 bg-white"
                />
              </div>
            </div>
          )}

          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={allowOverride}
              onChange={(e) => setAllowOverride(e.target.checked)}
            />
            Permitir ajuste manual de precio en caja (ej. peso variable / convenio)
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border text-slate-700">
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-emerald-700 text-white font-semibold apple-btn"
            >
              {saving ? "Guardando..." : "Guardar en Inventario"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}