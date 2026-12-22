"use client";

import { useEffect, useState } from "react";
import { AnalyticsBarsChart } from "@/components/ChartsSvg";
import { InventoryModal, PRODUCT_CATEGORIES } from "@/components/InventoryModal";
import { PersonalEntry, PersonalFinanceView } from "@/components/PersonalFinanceView";
import {
  AgendaContact,
  AgendaView,
  MovementPayload,
  MovementsView,
} from "@/components/AgendaAndMovementsView";

type UserSession = {
  id: string;
  full_name: string;
  role: "cashier" | "owner";
  username: string;
};

type Product = {
  id: string;
  sku: string;
  name: string;
  description?: string;
  category: string;
  unit_type: "kg" | "unidad" | "bulto";
  stock_quantity: number;
  min_stock_alert: number;
  weighted_avg_cost: number;
  price_retail: number;
  allow_price_override: boolean;
  bulk_parent_id: string | null;
  bulk_conversion_factor: number | null;
};

type CartItem = {
  product_id: string;
  name: string;
  unit_type: string;
  quantityInput: string;
  quantity: number;
  unit_price: number;
  allow_price_override: boolean;
};

type PendingApproval = {
  id: string;
  reason: string;
  one_click_token: string;
  created_at: string;
  sales: { folio: number; total_amount: number } | null;
};

type AnalyticsData = {
  daily: { revenue: number; cogs: number; expenses: number; shrinkage: number; net: number; marginPct: number };
  weekly: { revenue: number; cogs: number; expenses: number; shrinkage: number; net: number; marginPct: number };
  monthly: { revenue: number; cogs: number; expenses: number; shrinkage: number; net: number; marginPct: number };
  lowMarginProducts: {
    id: string;
    name: string;
    category: string;
    cost: number;
    price: number;
    margin: number;
    suggestedPrice: number;
  }[];
  leaks: {
    shrinkageLoss: number;
    operatingExpenses: number;
    cancelledCount: number;
    cancelledAmount: number;
    topExpenseCategory: Record<string, number>;
  };
  expenses: { id: string; category: string; concept: string; amount: number; expense_date: string }[];
  salesByCashier: Record<string, number>;
};

type ReceiptData = {
  folio: string;
  date: string;
  cashier: string;
  items: CartItem[];
  total: number;
  payment: string;
};

type ShiftPreview = {
  salesCount: number;
  cashExpected: number;
  transferTotal: number;
  cardTotal: number;
  grandTotal: number;
};

export default function PosApp() {
  // Sesión inicial
  const [user, setUser] = useState<UserSession | null>(null);
  const [loginRole, setLoginRole] = useState<"cashier" | "owner">("cashier");
  const [loginUser, setLoginUser] = useState("");
  const [loginPass, setLoginPass] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  // Navegación
  const [tab, setTab] = useState<
    "pos" | "inventory" | "approvals" | "analytics" | "personal" | "users" | "agenda" | "movements"
  >("pos");
  const [statusMsg, setStatusMsg] = useState("");

  // Caja POS
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [posCategory, setPosCategory] = useState("todas");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<"efectivo" | "transferencia" | "tarjeta">("efectivo");
  const [lastSaleId, setLastSaleId] = useState<string | null>(null);
  const [lastReceipt, setLastReceipt] = useState<ReceiptData | null>(null);
  const [loading, setLoading] = useState(false);

  // Inventario
  const [invCategory, setInvCategory] = useState("todas");
  const [invModalOpen, setInvModalOpen] = useState(false);

  // Supervisor / Analítica / Usuarios / Finanzas / Agenda / Movimientos
  const [pendingApprovals, setPendingApprovals] = useState<PendingApproval[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [personalEntries, setPersonalEntries] = useState<PersonalEntry[]>([]);
  const [staffList, setStaffList] = useState<UserSession[]>([]);
  const [agendaContacts, setAgendaContacts] = useState<AgendaContact[]>([]);
  const [movementsData, setMovementsData] = useState<MovementPayload | null>(null);

  // Gastos operativos (categorías avícolas)
  const [expCategory, setExpCategory] = useState("Alimento y Granel");
  const [expConcept, setExpConcept] = useState("");
  const [expAmount, setExpAmount] = useState("");

  // Alta de cajero
  const [newCashierName, setNewCashierName] = useState("");
  const [newCashierUser, setNewCashierUser] = useState("");
  const [newCashierPass, setNewCashierPass] = useState("");

  // Modal de Corte de Caja (vista previa + guardar y enviar)
  const [shiftModalOpen, setShiftModalOpen] = useState(false);
  const [shiftLoadingPreview, setShiftLoadingPreview] = useState(false);
  const [shiftSaving, setShiftSaving] = useState(false);
  const [shiftDeclaredCash, setShiftDeclaredCash] = useState("");
  const [shiftNotes, setShiftNotes] = useState("");
  const [shiftPreview, setShiftPreview] = useState<ShiftPreview | null>(null);

  async function loadProducts() {
    const res = await fetch("/api/products");
    const data = await res.json();
    if (data.products) setProducts(data.products);
  }

  async function loadOwnerData(ownerId: string) {
    const [appRes, anaRes, perRes, usrRes, ageRes, movRes] = await Promise.all([
      fetch("/api/approvals/pending"),
      fetch("/api/analytics"),
      fetch(`/api/personal-finances?owner_id=${ownerId}`),
      fetch("/api/users"),
      fetch("/api/agenda"),
      fetch("/api/movements"),
    ]);
    const [appData, anaData, perData, usrData, ageData, movData] = await Promise.all([
      appRes.json(),
      anaRes.json(),
      perRes.json(),
      usrRes.json(),
      ageRes.json(),
      movRes.json(),
    ]);
    setPendingApprovals(appData.pending || []);
    setAnalytics(anaData.daily ? anaData : null);
    setPersonalEntries(perData.entries || []);
    setStaffList(usrData.users || []);
    setAgendaContacts(ageData.contacts || []);
    setMovementsData(movData.inventoryMovements ? movData : null);
  }

  useEffect(() => {
    if (!user) return;
    loadProducts();
    if (user.role === "owner") loadOwnerData(user.id);
  }, [user]);

  useEffect(() => {
    if (user?.role === "owner") loadOwnerData(user.id);
  }, [tab, user]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginError("");
    setLoggingIn(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: loginRole, username: loginUser, password: loginPass }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Credenciales incorrectas");
      setUser(data.user);
      setTab("pos");
      setLoginPass("");
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : "Error de acceso");
    } finally {
      setLoggingIn(false);
    }
  }

  function addToCart(p: Product, qty = 1) {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.product_id === p.id);
      if (idx >= 0) {
        const nextQty = Number((prev[idx].quantity + qty).toFixed(3));
        const copy = [...prev];
        copy[idx] = { ...copy[idx], quantity: nextQty, quantityInput: String(nextQty) };
        return copy;
      }
      return [
        ...prev,
        {
          product_id: p.id,
          name: p.name,
          unit_type: p.unit_type,
          quantityInput: String(qty),
          quantity: qty,
          unit_price: Number(p.price_retail),
          allow_price_override: p.allow_price_override,
        },
      ];
    });
  }

  function handleQtyTextChange(idx: number, raw: string) {
    const parsed = Number(raw);
    const safeQty = Number.isFinite(parsed) && parsed >= 0 ? Number(parsed.toFixed(3)) : 0;
    setCart((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, quantityInput: raw, quantity: safeQty } : item))
    );
  }

  function setExactQty(idx: number, qty: number) {
    const clean = Number(Math.max(0, qty).toFixed(3));
    setCart((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, quantityInput: String(clean), quantity: clean } : item))
    );
  }

  function removeCartItem(idx: number) {
    setCart((prev) => prev.filter((_, i) => i !== idx));
  }

  function setQtyByMoney(idx: number) {
    const item = cart[idx];
    const money = Number(window.prompt(`¿Cuántos pesos ($) de ${item.name}?`));
    if (money > 0 && item.unit_price > 0) {
      setExactQty(idx, money / item.unit_price);
    }
  }

  function updateItemPrice(idx: number, newPrice: number) {
    if (newPrice < 0) return;
    setCart((prev) => prev.map((item, i) => (i === idx ? { ...item, unit_price: newPrice } : item)));
  }

  const validCartItems = cart.filter((c) => c.quantity > 0);
  const total = validCartItems.reduce((acc, item) => acc + item.quantity * item.unit_price, 0);

  async function handleCheckout() {
    if (!user || validCartItems.length === 0 || loading) return;
    setLoading(true);
    setStatusMsg("");
    try {
      const itemsSnapshot = [...validCartItems];
      const totalSnapshot = total;
      const paymentSnapshot = paymentMethod;

      const res = await fetch("/api/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cashier_id: user.id,
          payment_method: paymentSnapshot,
          items: itemsSnapshot.map((c) => ({
            product_id: c.product_id,
            quantity: c.quantity,
            unit_price: c.unit_price,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error al cobrar");

      setLastSaleId(data.sale_id);
      setLastReceipt({
        folio: String(data.sale_id).slice(0, 8).toUpperCase(),
        date: new Date().toLocaleString("es-MX"),
        cashier: user.full_name,
        items: itemsSnapshot,
        total: totalSnapshot,
        payment: paymentSnapshot,
      });
      setCart([]);
      setStatusMsg(`Venta cobrada por ${user.full_name} ($${totalSnapshot.toFixed(2)}). Imprimiendo ticket...`);
      loadProducts();
      if (user.role === "owner") loadOwnerData(user.id);
      setTimeout(() => window.print(), 150);
    } catch (e) {
      setStatusMsg(e instanceof Error ? e.message : "Error de red");
    } finally {
      setLoading(false);
    }
  }

  async function handleRequestCancelLastSale() {
    if (!lastSaleId || !user) return;
    const reason = window.prompt("Motivo de cancelación (se enviará con tu nombre y detalle a Supervisión):");
    if (!reason) return;

    const res = await fetch("/api/approvals/request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sale_id: lastSaleId,
        requested_by: user.id,
        reason,
      }),
    });
    if (res.ok) {
      setStatusMsg("Solicitud de cancelación enviada con detalle de venta y cajero. La caja sigue libre.");
      setLastSaleId(null);
    }
  }

  async function openShiftModal() {
    if (!user) return;
    setShiftDeclaredCash("");
    setShiftNotes("");
    setShiftPreview(null);
    setShiftModalOpen(true);
    setShiftLoadingPreview(true);
    try {
      const res = await fetch("/api/shifts/close");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo calcular el corte");
      setShiftPreview(data.preview);
    } catch (e) {
      setStatusMsg(e instanceof Error ? e.message : "Error al calcular corte");
      setShiftModalOpen(false);
    } finally {
      setShiftLoadingPreview(false);
    }
  }

  async function handleSaveAndSendShift(e: React.FormEvent) {
    e.preventDefault();
    if (!user || shiftSaving) return;
    const declaredCash = Number(shiftDeclaredCash);
    if (Number.isNaN(declaredCash) || declaredCash < 0) {
      setStatusMsg("Monto inválido.");
      return;
    }

    setShiftSaving(true);
    try {
      const res = await fetch("/api/shifts/close", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          declared_cash: declaredCash,
          cashier_name: user.full_name,
          notes: shiftNotes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg(data.error || "No se pudo realizar el corte.");
        return;
      }

      const mailNote = data.emailSent ? " · Correo enviado" : "";
      setStatusMsg(
        `Corte de ${user.full_name} guardado${mailNote}. Esperado: $${Number(data.report?.expected ?? 0).toFixed(2)} | Diferencia: $${Number(data.report?.diff ?? 0).toFixed(2)}`
      );
      setShiftModalOpen(false);
      if (user.role === "owner") loadOwnerData(user.id);
    } finally {
      setShiftSaving(false);
    }
  }

  async function handleOpenBulkCustom(p: Product) {
    if (!user) return;
    const bags = Number(window.prompt(`¿Cuántos bultos de "${p.name}" vas a abrir?`, "1"));
    if (!bags || bags <= 0) return;
    const totalKg = bags * Number(p.bulk_conversion_factor || 40);
    const portions = Number(
      window.prompt(
        `Se convertirán ${totalKg} kg en total.\n¿En cuántas bolsas se dividió? (ej. ${totalKg * 2} para ½ kg, ${totalKg} para 1 kg, ${Math.round(totalKg / 2)} para 2 kg):`,
        String(totalKg)
      )
    );
    if (!portions || portions <= 0) return;

    const res = await fetch("/api/inventory/open-bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bulk_product_id: p.id, bags, portions, user_id: user.id }),
    });
    if (res.ok) {
      const perBag = (totalKg / portions).toFixed(2);
      setStatusMsg(`Bulto abierto: ${totalKg} kg divididos en ${portions} bolsas de ${perBag} kg c/u.`);
      loadProducts();
      loadOwnerData(user.id);
    }
  }

  async function handleWithdrawInventory(productId: string) {
    if (!user) return;
    const qty = Number(window.prompt("Cantidad a retirar / dar de baja (kg o unidades):"));
    if (!qty || qty <= 0) return;
    const reason = window.prompt("Comentario obligatorio de justificación (ej. Merma, mortalidad, costal roto):");
    if (!reason || !reason.trim()) {
      setStatusMsg("Debes escribir un comentario de justificación.");
      return;
    }
    const res = await fetch("/api/inventory/shrinkage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        product_id: productId,
        quantity: qty,
        reason: "retiro_justificado",
        notes: `${reason.trim()} (Autor: ${user.full_name})`,
        user_id: user.id,
      }),
    });
    if (res.ok) {
      setStatusMsg("Retiro de inventario registrado con justificación.");
      loadProducts();
      loadOwnerData(user.id);
    }
  }

  async function handleResolveApproval(token: string, approve: boolean) {
    if (!user) return;
    const res = await fetch("/api/approvals/pending", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, approve, resolver_id: user.id }),
    });
    if (res.ok) {
      setStatusMsg(approve ? "Cancelación aprobada." : "Cancelación rechazada.");
      loadOwnerData(user.id);
      loadProducts();
    }
  }

  async function handleAddExpense(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !expConcept.trim() || Number(expAmount) <= 0) return;
    const res = await fetch("/api/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category: expCategory,
        concept: expConcept.trim(),
        amount: Number(expAmount),
        created_by: user.id,
      }),
    });
    if (res.ok) {
      setExpConcept("");
      setExpAmount("");
      setStatusMsg("Gasto diario del negocio registrado.");
      loadOwnerData(user.id);
    }
  }

  async function handleCreateCashier(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !newCashierName.trim() || !newCashierUser.trim() || !newCashierPass) return;
    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        full_name: newCashierName,
        username: newCashierUser,
        password: newCashierPass,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setNewCashierName("");
      setNewCashierUser("");
      setNewCashierPass("");
      setStatusMsg("Cajero registrado correctamente.");
      loadOwnerData(user.id);
    } else {
      setStatusMsg(data.error || "No se pudo crear el cajero.");
    }
  }

  async function handleDeleteCashier(id: string, name: string) {
    if (!user || !window.confirm(`¿Eliminar acceso del cajero ${name}?`)) return;
    const res = await fetch(`/api/users?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setStatusMsg(`Cajero ${name} eliminado.`);
      loadOwnerData(user.id);
    }
  }

  // PANTALLA INICIAL DE ACCESO
  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-b from-[#f5f5f7] to-[#e8ecef]">
        <div className="w-full max-w-md bg-white/95 backdrop-blur rounded-3xl border border-slate-200/80 p-7 shadow-xl apple-enter">
          <div className="text-center mb-6">
            <div className="text-4xl mb-2">🐔</div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Avícola Rancho POS 🐥</h1>
            <p className="text-xs text-slate-500 mt-1">Selecciona tu perfil e inicia sesión para registrar tus movimientos</p>
          </div>

          <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-2xl mb-5">
            <button
              type="button"
              onClick={() => setLoginRole("cashier")}
              className={`py-2 rounded-xl text-sm font-semibold apple-btn ${
                loginRole === "cashier" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
              }`}
            >
              Cajero
            </button>
            <button
              type="button"
              onClick={() => setLoginRole("owner")}
              className={`py-2 rounded-xl text-sm font-semibold apple-btn ${
                loginRole === "owner" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
              }`}
            >
              Dueño / Supervisor
            </button>
          </div>

          {loginError && (
            <div className="mb-4 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs text-center">
              {loginError}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Usuario</label>
              <input
                type="text"
                value={loginUser}
                onChange={(e) => setLoginUser(e.target.value)}
                placeholder="usuario"
                className="w-full border border-slate-300 rounded-2xl px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Contraseña</label>
              <input
                type="password"
                value={loginPass}
                onChange={(e) => setLoginPass(e.target.value)}
                placeholder="••••••••"
                className="w-full border border-slate-300 rounded-2xl px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600"
                required
              />
            </div>
            <button
              type="submit"
              disabled={loggingIn}
              className="w-full bg-emerald-700 hover:bg-emerald-800 text-white font-semibold py-3 rounded-2xl text-sm shadow-sm apple-btn mt-2"
            >
              {loggingIn ? "Verificando..." : `Entrar como ${loginRole === "owner" ? "Supervisor" : "Cajero"}`}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const filteredPosProducts = products.filter((p) => {
    const matchesSearch =
      p.name.toLowerCase().includes(search.toLowerCase()) || p.sku.toLowerCase().includes(search.toLowerCase());
    const matchesCat = posCategory === "todas" || p.category === posCategory;
    return matchesSearch && matchesCat;
  });

  const filteredInvProducts = products.filter((p) => invCategory === "todas" || p.category === invCategory);

  return (
    <div className="min-h-screen bg-[#f5f5f7] text-[#1d1d1f]">
      {/* Barra superior */}
      <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-md border-b border-slate-200/80 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className="font-bold text-lg tracking-tight">Avícola Rancho POS 🐥</span>
          <span className="text-xs bg-emerald-100 text-emerald-900 font-semibold px-2.5 py-0.5 rounded-full">
            {user.full_name} ({user.role === "owner" ? "Supervisor" : "Cajero"})
          </span>
        </div>

        <nav className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm">
          <button
            onClick={() => setTab("pos")}
            className={`px-3 py-1.5 rounded-full font-medium apple-btn ${
              tab === "pos" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"
            }`}
          >
            Caja POS
          </button>
          {user.role === "owner" && (
            <>
              <button
                onClick={() => setTab("inventory")}
                className={`px-3 py-1.5 rounded-full font-medium apple-btn ${
                  tab === "inventory" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"
                }`}
              >
                Inventario
              </button>
              <button
                onClick={() => setTab("approvals")}
                className={`px-3 py-1.5 rounded-full font-medium apple-btn ${
                  tab === "approvals" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"
                }`}
              >
                Aprobaciones ({pendingApprovals.length})
              </button>
              <button
                onClick={() => setTab("analytics")}
                className={`px-3 py-1.5 rounded-full font-medium apple-btn ${
                  tab === "analytics" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"
                }`}
              >
                Ganancias y Fugas
              </button>
              <button
                onClick={() => setTab("personal")}
                className={`px-3 py-1.5 rounded-full font-medium apple-btn ${
                  tab === "personal" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"
                }`}
              >
                Finanzas Personales
              </button>
              <button
                onClick={() => setTab("agenda")}
                className={`px-3 py-1.5 rounded-full font-medium apple-btn ${
                  tab === "agenda" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"
                }`}
              >
                Agenda
              </button>
              <button
                onClick={() => setTab("movements")}
                className={`px-3 py-1.5 rounded-full font-medium apple-btn ${
                  tab === "movements" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"
                }`}
              >
                Movimientos
              </button>
              <button
                onClick={() => setTab("users")}
                className={`px-3 py-1.5 rounded-full font-medium apple-btn ${
                  tab === "users" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"
                }`}
              >
                Cajeros
              </button>
            </>
          )}
          <button
            onClick={openShiftModal}
            className="px-3 py-1.5 rounded-full bg-amber-500 text-slate-950 font-semibold apple-btn"
          >
            Corte
          </button>
          <button
            onClick={() => {
              setUser(null);
              setCart([]);
            }}
            className="px-3 py-1.5 rounded-full bg-rose-100 text-rose-800 font-semibold apple-btn"
          >
            Salir
          </button>
        </nav>
      </header>

      {statusMsg && (
        <div className="bg-emerald-900 text-white px-4 py-2 text-xs sm:text-sm flex justify-between items-center apple-enter">
          <span>{statusMsg}</span>
          <button onClick={() => setStatusMsg("")} className="font-bold ml-4">
            ×
          </button>
        </div>
      )}

      {/* 1. CAJA POS */}
      {tab === "pos" && (
        <main className="p-3 sm:p-4 grid grid-cols-1 md:grid-cols-12 gap-4 max-w-7xl mx-auto apple-enter">
          <section className="md:col-span-7 bg-white/95 p-4 rounded-3xl border border-slate-200/80 shadow-xs">
            <input
              type="text"
              placeholder="Buscar producto o código..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full border border-slate-200 bg-slate-50 rounded-2xl px-3.5 py-2.5 mb-2.5 text-sm outline-none focus:border-emerald-600"
            />
            <div className="flex gap-1.5 overflow-x-auto pb-2 mb-3 text-xs">
              {["todas", ...PRODUCT_CATEGORIES].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setPosCategory(cat)}
                  className={`px-2.5 py-1 rounded-full capitalize shrink-0 apple-btn ${
                    posCategory === cat ? "bg-emerald-700 text-white font-semibold" : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {filteredPosProducts.map((p) => (
                <button
                  key={p.id}
                  onClick={() => addToCart(p, p.unit_type === "kg" ? 0.5 : 1)}
                  className="text-left border border-slate-200/90 p-3 rounded-2xl bg-slate-50/70 apple-card apple-btn"
                >
                  <div className="flex justify-between items-center text-[11px] text-slate-400">
                    <span>{p.sku}</span>
                    <span className="capitalize">{p.category}</span>
                  </div>
                  <div className="font-semibold text-sm leading-snug my-1 text-slate-900">{p.name}</div>
                  <div className="text-emerald-700 font-bold text-sm">
                    ${Number(p.price_retail).toFixed(2)} / {p.unit_type}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    Stock: {Number(p.stock_quantity).toFixed(2)} {p.unit_type}
                  </div>
                </button>
              ))}
            </div>
          </section>

          <section className="md:col-span-5 bg-white/95 p-4 rounded-3xl border border-slate-200/80 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-center mb-3 gap-2">
                <h2 className="font-bold text-base">Ticket Actual</h2>
                <div className="flex gap-1.5">
                  {lastReceipt && (
                    <button
                      onClick={() => window.print()}
                      className="text-xs bg-slate-100 text-slate-800 px-2.5 py-1 rounded-full apple-btn"
                    >
                      Reimprimir
                    </button>
                  )}
                  {lastSaleId && (
                    <button
                      onClick={handleRequestCancelLastSale}
                      className="text-xs bg-rose-100 text-rose-800 px-2.5 py-1 rounded-full apple-btn"
                    >
                      Cancelar última venta
                    </button>
                  )}
                </div>
              </div>

              {cart.length === 0 ? (
                <p className="text-sm text-slate-400 py-12 text-center">Selecciona productos para cobrar</p>
              ) : (
                <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                  {cart.map((item, idx) => (
                    <div key={item.product_id} className="border border-slate-200/90 bg-slate-50/60 p-2.5 rounded-2xl text-sm">
                      <div className="flex justify-between items-start gap-2 font-semibold">
                        <span>{item.name}</span>
                        <div className="flex items-center gap-2">
                          <span>${(item.quantity * item.unit_price).toFixed(2)}</span>
                          <button
                            type="button"
                            onClick={() => removeCartItem(idx)}
                            title="Quitar producto de la venta"
                            className="text-rose-600 hover:bg-rose-100 p-1 rounded-lg apple-btn"
                          >
                            🗑️
                          </button>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-2">
                        <label className="text-xs text-slate-500">Cant ({item.unit_type}):</label>
                        <input
                          type="number"
                          step="0.05"
                          min="0"
                          value={item.quantityInput}
                          onChange={(e) => handleQtyTextChange(idx, e.target.value)}
                          className="w-20 border border-slate-300 bg-white rounded-xl px-2 py-1 text-sm"
                        />
                        {item.unit_type === "kg" && (
                          <>
                            <button onClick={() => setExactQty(idx, 0.5)} className="px-2 py-1 text-xs bg-slate-200 rounded-lg">
                              ½ kg
                            </button>
                            <button onClick={() => setExactQty(idx, 1)} className="px-2 py-1 text-xs bg-slate-200 rounded-lg">
                              1 kg
                            </button>
                            <button onClick={() => setQtyByMoney(idx)} className="px-2 py-1 text-xs bg-amber-200 rounded-lg">
                              $ Importe
                            </button>
                          </>
                        )}
                        {item.allow_price_override && (
                          <div className="flex items-center gap-1">
                            <span className="text-xs text-slate-500">Precio:</span>
                            <input
                              type="number"
                              step="0.5"
                              value={item.unit_price}
                              onChange={(e) => updateItemPrice(idx, Number(e.target.value))}
                              className="w-16 border border-slate-300 bg-white rounded-xl px-1.5 py-1 text-xs"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="border-t border-slate-200 pt-3 mt-3">
              <div className="flex justify-between text-2xl font-bold mb-3">
                <span>TOTAL</span>
                <span>${total.toFixed(2)}</span>
              </div>
              <div className="flex gap-2 mb-3 text-xs sm:text-sm">
                {(["efectivo", "transferencia", "tarjeta"] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => setPaymentMethod(m)}
                    className={`flex-1 py-2 rounded-2xl border capitalize font-medium apple-btn ${
                      paymentMethod === m ? "bg-slate-900 text-white border-slate-900" : "bg-white border-slate-200"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <button
                onClick={handleCheckout}
                disabled={validCartItems.length === 0 || loading}
                className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-bold py-3.5 rounded-2xl text-base shadow-sm apple-btn"
              >
                {loading ? "Procesando..." : "COBRAR Y EMITIR TICKET"}
              </button>
            </div>
          </section>
        </main>
      )}

      {/* 2. INVENTARIO POR CATEGORÍAS */}
      {tab === "inventory" && user.role === "owner" && (
        <main className="p-4 max-w-6xl mx-auto space-y-4 apple-enter">
          <div className="bg-white/95 p-5 rounded-3xl border border-slate-200/80 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="font-bold text-lg">Inventario por Categorías</h2>
                <p className="text-xs text-slate-500">Alta de productos, apertura de bultos por bolsas y bajas justificadas</p>
              </div>
              <button
                onClick={() => setInvModalOpen(true)}
                className="bg-emerald-700 text-white px-4 py-2 rounded-2xl text-sm font-semibold apple-btn"
              >
                + Subir Inventario
              </button>
            </div>

            <div className="flex gap-1.5 overflow-x-auto pb-3 mb-3 text-xs">
              {["todas", ...PRODUCT_CATEGORIES].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setInvCategory(cat)}
                  className={`px-3 py-1.5 rounded-full capitalize shrink-0 apple-btn ${
                    invCategory === cat ? "bg-slate-900 text-white font-semibold" : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b text-xs text-slate-500">
                    <th className="py-2">Producto</th>
                    <th className="py-2">Categoría</th>
                    <th className="py-2">Stock</th>
                    <th className="py-2">Costo / Venta</th>
                    <th className="py-2">Margen</th>
                    <th className="py-2">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredInvProducts.map((p) => {
                    const cost = Number(p.weighted_avg_cost || 0);
                    const price = Number(p.price_retail || 0);
                    const margin = price > 0 ? ((price - cost) / price) * 100 : 0;
                    return (
                      <tr key={p.id} className="border-b border-slate-100">
                        <td className="py-2.5">
                          <div className="font-semibold">{p.name}</div>
                          {p.description && <div className="text-xs text-slate-500">{p.description}</div>}
                        </td>
                        <td className="py-2.5 capitalize">{p.category}</td>
                        <td className="py-2.5">
                          {Number(p.stock_quantity).toFixed(2)} {p.unit_type}
                        </td>
                        <td className="py-2.5">
                          ${cost.toFixed(2)} / <strong>${price.toFixed(2)}</strong>
                        </td>
                        <td className="py-2.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                              cost > 0 && margin < 30 ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"
                            }`}
                          >
                            {cost > 0 ? `${margin.toFixed(1)}%` : "N/A"}
                          </span>
                        </td>
                        <td className="py-2.5 flex flex-wrap gap-1.5">
                          {p.bulk_parent_id && (
                            <button
                              onClick={() => handleOpenBulkCustom(p)}
                              className="bg-sky-600 text-white px-2.5 py-1 rounded-xl text-xs font-medium apple-btn"
                            >
                              Abrir bulto
                            </button>
                          )}
                          <button
                            onClick={() => handleWithdrawInventory(p.id)}
                            className="bg-rose-600 text-white px-2.5 py-1 rounded-xl text-xs font-medium apple-btn"
                          >
                            Retirar / Baja
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <InventoryModal
            open={invModalOpen}
            onClose={() => setInvModalOpen(false)}
            onCreated={loadProducts}
            bulkParents={products.filter((p) => p.unit_type === "kg").map((p) => ({ id: p.id, name: p.name }))}
          />
        </main>
      )}

      {/* 3. APROBACIONES */}
      {tab === "approvals" && user.role === "owner" && (
        <main className="p-4 max-w-3xl mx-auto apple-enter">
          <div className="bg-white/95 p-5 rounded-3xl border border-slate-200/80 shadow-xs">
            <h2 className="font-bold text-lg mb-3">Cancelaciones Pendientes</h2>
            {pendingApprovals.length === 0 ? (
              <p className="text-sm text-slate-500">No hay solicitudes pendientes.</p>
            ) : (
              <div className="space-y-3">
                {pendingApprovals.map((req) => (
                  <div key={req.id} className="border border-slate-200 p-3.5 rounded-2xl flex justify-between items-center">
                    <div>
                      <div className="font-bold">
                        Folio #{req.sales?.folio ?? "S/N"} — ${Number(req.sales?.total_amount ?? 0).toFixed(2)}
                      </div>
                      <div className="text-xs text-slate-600">Motivo: {req.reason}</div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleResolveApproval(req.one_click_token, true)}
                        className="bg-emerald-600 text-white px-3 py-1.5 rounded-xl text-xs font-semibold apple-btn"
                      >
                        Aprobar
                      </button>
                      <button
                        onClick={() => handleResolveApproval(req.one_click_token, false)}
                        className="bg-slate-600 text-white px-3 py-1.5 rounded-xl text-xs font-semibold apple-btn"
                      >
                        Rechazar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </main>
      )}

      {/* 4. ANALÍTICA DE GANANCIAS, GASTOS DIARIOS Y REPORTE DE FUGAS */}
      {tab === "analytics" && user.role === "owner" && (
        <main className="p-4 max-w-6xl mx-auto space-y-4 apple-enter">
          {analytics ? (
            <>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  { title: "Hoy (Diario)", data: analytics.daily },
                  { title: "Últimos 7 días (Semanal)", data: analytics.weekly },
                  { title: "Mes Actual (Mensual)", data: analytics.monthly },
                ].map((block) => (
                  <div key={block.title} className="bg-white/95 p-4 rounded-3xl border border-slate-200/80 shadow-xs">
                    <div className="text-xs font-semibold text-slate-500">{block.title}</div>
                    <div className="text-2xl font-bold text-emerald-700 mt-1">${block.data.net.toFixed(2)}</div>
                    <div className="text-xs text-slate-600 mt-1">
                      Ventas: <strong>${block.data.revenue.toFixed(2)}</strong> · Margen:{" "}
                      <strong>{block.data.marginPct.toFixed(1)}%</strong>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">
                      Costo: ${block.data.cogs.toFixed(0)} · Gastos: ${block.data.expenses.toFixed(0)} · Mermas: $
                      {block.data.shrinkage.toFixed(0)}
                    </div>
                  </div>
                ))}
              </div>

              <AnalyticsBarsChart
                series={[
                  { label: "Diario", ...analytics.daily },
                  { label: "Semanal", ...analytics.weekly },
                  { label: "Mensual", ...analytics.monthly },
                ]}
              />

              {/* Sugerencias de precio por margen < 30% */}
              <div className="bg-white/95 p-4 rounded-3xl border border-slate-200/80 shadow-xs">
                <h3 className="font-bold text-slate-900 mb-2">
                  Alertas de Margen Bajo (&lt; 30%) y Precios Sugeridos
                </h3>
                {analytics.lowMarginProducts.length === 0 ? (
                  <p className="text-xs text-emerald-700">Todos los productos con costo registrado superan el 30% de margen.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    {analytics.lowMarginProducts.map((item) => (
                      <div key={item.id} className="p-3 rounded-2xl bg-amber-50 border border-amber-200 flex justify-between">
                        <div>
                          <div className="font-bold text-slate-900">{item.name}</div>
                          <div className="text-slate-600">
                            Costo: ${item.cost.toFixed(2)} · Actual: ${item.price.toFixed(2)} ({item.margin}%)
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-amber-900 font-semibold">Sugerido (30%):</div>
                          <div className="text-sm font-bold text-emerald-800">${item.suggestedPrice.toFixed(2)}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Gastos diarios + Reporte mensual de fugas */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white/95 p-4 rounded-3xl border border-slate-200/80 shadow-xs">
                  <h3 className="font-bold text-slate-900 mb-3">Ingresar Gasto Diario del Negocio</h3>
                  <form onSubmit={handleAddExpense} className="space-y-2 text-sm">
                    <select
                      value={expCategory}
                      onChange={(e) => setExpCategory(e.target.value)}
                      className="w-full border rounded-2xl p-2.5"
                    >
                      <option value="Alimento y Granel">Alimento y Granel</option>
                      <option value="Compra de Ave / Lote">Compra de Ave / Lote</option>
                      <option value="Sanidad y Medicación">Sanidad y Medicación</option>
                      <option value="Costales, Bolsas y Empaque">Costales, Bolsas y Empaque</option>
                      <option value="Fletes, Combustible y Reparto">Fletes, Combustible y Reparto</option>
                      <option value="Servicios (Luz, Agua, Renta)">Servicios (Luz, Agua, Renta)</option>
                      <option value="Nómina y Turnos">Nómina y Turnos</option>
                      <option value="Equipo y Mantenimiento">Equipo y Mantenimiento</option>
                    </select>
                    <input
                      value={expConcept}
                      onChange={(e) => setExpConcept(e.target.value)}
                      placeholder="Concepto del gasto"
                      className="w-full border rounded-2xl p-2.5"
                    />
                    <div className="flex gap-2">
                      <input
                        type="number"
                        step="0.01"
                        value={expAmount}
                        onChange={(e) => setExpAmount(e.target.value)}
                        placeholder="Monto $"
                        className="flex-1 border rounded-2xl p-2.5"
                      />
                      <button type="submit" className="bg-slate-900 text-white px-4 rounded-2xl font-semibold apple-btn">
                        Registrar Gasto
                      </button>
                    </div>
                  </form>
                </div>

                <div className="bg-white/95 p-4 rounded-3xl border border-slate-200/80 shadow-xs">
                  <h3 className="font-bold text-slate-900 mb-2">Reporte Mensual de Fugas de Ingreso</h3>
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between p-2.5 rounded-xl bg-rose-50 text-rose-900">
                      <span>Mermas y retiros de inventario:</span>
                      <strong>${analytics.leaks.shrinkageLoss.toFixed(2)}</strong>
                    </div>
                    <div className="flex justify-between p-2.5 rounded-xl bg-amber-50 text-amber-900">
                      <span>Gastos operativos acumulados del mes:</span>
                      <strong>${analytics.leaks.operatingExpenses.toFixed(2)}</strong>
                    </div>
                    <div className="flex justify-between p-2.5 rounded-xl bg-slate-100 text-slate-800">
                      <span>Ventas canceladas ({analytics.leaks.cancelledCount}):</span>
                      <strong>${analytics.leaks.cancelledAmount.toFixed(2)}</strong>
                    </div>
                    <div className="pt-1 text-slate-600">
                      <strong>Ventas por usuario:</strong>{" "}
                      {Object.entries(analytics.salesByCashier)
                        .map(([k, v]) => `${k}: $${v.toFixed(0)}`)
                        .join(" · ") || "Sin ventas aún"}
                    </div>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <p className="text-sm text-slate-500">Cargando analítica...</p>
          )}
        </main>
      )}

      {/* 5. FINANZAS PERSONALES */}
      {tab === "personal" && user.role === "owner" && (
        <main className="p-4 max-w-6xl mx-auto">
          <PersonalFinanceView ownerId={user.id} entries={personalEntries} onReload={() => loadOwnerData(user.id)} />
        </main>
      )}

      {/* 6. AGENDA DE CLIENTES Y PROMOCIONES */}
      {tab === "agenda" && user.role === "owner" && (
        <main className="p-4 max-w-6xl mx-auto">
          <AgendaView
            userId={user.id}
            contacts={agendaContacts}
            onReload={() => loadOwnerData(user.id)}
          />
        </main>
      )}

      {/* 7. BITÁCORA DE MOVIMIENTOS, CANCELACIONES Y CORTES */}
      {tab === "movements" && user.role === "owner" && (
        <main className="p-4 max-w-6xl mx-auto">
          {movementsData ? (
            <MovementsView data={movementsData} />
          ) : (
            <p className="text-sm text-slate-500">Cargando movimientos...</p>
          )}
        </main>
      )}

      {/* 8. GESTIÓN DE CAJEROS Y SUPERVISORES */}
      {tab === "users" && user.role === "owner" && (
        <main className="p-4 max-w-4xl mx-auto space-y-4 apple-enter">
          <div className="bg-white/95 p-5 rounded-3xl border border-slate-200/80 shadow-xs">
            <h2 className="font-bold text-lg mb-3">Registrar Nuevo Cajero</h2>
            <form onSubmit={handleCreateCashier} className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-sm">
              <input
                value={newCashierName}
                onChange={(e) => setNewCashierName(e.target.value)}
                placeholder="Nombre completo"
                className="border rounded-2xl p-2.5"
                required
              />
              <input
                value={newCashierUser}
                onChange={(e) => setNewCashierUser(e.target.value)}
                placeholder="usuario"
                className="border rounded-2xl p-2.5"
                required
              />
              <input
                type="password"
                value={newCashierPass}
                onChange={(e) => setNewCashierPass(e.target.value)}
                placeholder="Contraseña"
                className="border rounded-2xl p-2.5"
                required
              />
              <button type="submit" className="bg-emerald-700 text-white rounded-2xl p-2.5 font-semibold apple-btn">
                Crear Cajero
              </button>
            </form>
          </div>

          <div className="bg-white/95 p-5 rounded-3xl border border-slate-200/80 shadow-xs">
            <h3 className="font-bold text-base mb-3">Personal Activo</h3>
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b text-xs text-slate-500">
                  <th className="py-2">Nombre</th>
                  <th className="py-2">Usuario</th>
                  <th className="py-2">Rol</th>
                  <th className="py-2 text-right">Acción</th>
                </tr>
              </thead>
              <tbody>
                {staffList.map((u) => (
                  <tr key={u.id} className="border-b border-slate-100">
                    <td className="py-2.5 font-medium">{u.full_name}</td>
                    <td className="py-2.5">{u.username}</td>
                    <td className="py-2.5 capitalize">{u.role === "owner" ? "Supervisor / Dueño" : "Cajero"}</td>
                    <td className="py-2.5 text-right">
                      {u.role === "cashier" ? (
                        <button
                          onClick={() => handleDeleteCashier(u.id, u.full_name)}
                          className="text-xs bg-rose-100 text-rose-800 px-3 py-1 rounded-full font-semibold apple-btn"
                        >
                          Eliminar
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">Protegido</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </main>
      )}

      {/* Modal de Corte de Caja */}
      {shiftModalOpen && user && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 max-w-md w-full p-5 shadow-2xl apple-enter">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Corte de Caja</h3>
                <p className="text-xs text-slate-500">Usuario: {user.full_name}</p>
              </div>
              <button
                type="button"
                onClick={() => setShiftModalOpen(false)}
                className="text-slate-500 hover:text-slate-900 text-xl font-bold"
              >
                ×
              </button>
            </div>

            {shiftLoadingPreview || !shiftPreview ? (
              <p className="text-sm text-slate-500 py-8 text-center">Calculando corte total...</p>
            ) : (
              <form onSubmit={handleSaveAndSendShift} className="space-y-3 text-sm">
                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Efectivo que debes tener:</span>
                    <strong className="text-emerald-700 text-base">
                      ${shiftPreview.cashExpected.toFixed(2)}
                    </strong>
                  </div>
                  <div className="flex justify-between text-xs text-slate-600">
                    <span>Transferencia:</span>
                    <span>${shiftPreview.transferTotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-xs text-slate-600">
                    <span>Tarjeta:</span>
                    <span>${shiftPreview.cardTotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between pt-1.5 border-t border-slate-200 font-bold text-slate-900">
                    <span>Corte total ({shiftPreview.salesCount} ventas):</span>
                    <span>${shiftPreview.grandTotal.toFixed(2)}</span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Efectivo contado en caja ($)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={shiftDeclaredCash}
                    onChange={(e) => setShiftDeclaredCash(e.target.value)}
                    placeholder={shiftPreview.cashExpected.toFixed(2)}
                    className="w-full border border-slate-300 rounded-2xl px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600"
                    required
                  />
                </div>

                {shiftDeclaredCash !== "" && !Number.isNaN(Number(shiftDeclaredCash)) && (
                  <div className="flex justify-between text-xs px-1">
                    <span className="text-slate-600">Diferencia estimada:</span>
                    <strong
                      className={
                        Number(shiftDeclaredCash) - shiftPreview.cashExpected < 0
                          ? "text-rose-600"
                          : "text-emerald-700"
                      }
                    >
                      ${(Number(shiftDeclaredCash) - shiftPreview.cashExpected).toFixed(2)}
                    </strong>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Notas (opcional)
                  </label>
                  <input
                    value={shiftNotes}
                    onChange={(e) => setShiftNotes(e.target.value)}
                    placeholder="Ej. Cambio completo, sin novedad"
                    className="w-full border border-slate-300 rounded-2xl px-3 py-2 text-sm"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShiftModalOpen(false)}
                    className="px-4 py-2 rounded-xl border text-slate-700"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={shiftSaving}
                    className="px-4 py-2 rounded-xl bg-emerald-700 text-white font-semibold apple-btn"
                  >
                    {shiftSaving ? "Guardando..." : "Guardar y enviar corte"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Ticket térmico 80 mm */}
      {lastReceipt && (
        <div id="thermal-receipt" className="hidden print:block">
          <div className="text-center font-bold">AVÍCOLA RANCHO 🐥</div>
          <div className="text-center text-xs mb-1">Ticket #{lastReceipt.folio}</div>
          <div className="text-xs">Fecha: {lastReceipt.date}</div>
          <div className="text-xs mb-2">Atendió: {lastReceipt.cashier}</div>
          <div className="border-t border-b border-black py-1 my-1 space-y-1">
            {lastReceipt.items.map((it) => (
              <div key={it.product_id} className="flex justify-between text-xs">
                <span>
                  {it.quantity} {it.unit_type} x {it.name}
                </span>
                <span>${(it.quantity * it.unit_price).toFixed(2)}</span>
              </div>
            ))}
          </div>
          <div className="flex justify-between font-bold mt-1">
            <span>TOTAL ({lastReceipt.payment.toUpperCase()}):</span>
            <span>${lastReceipt.total.toFixed(2)}</span>
          </div>
          <div className="text-center text-xs mt-3">¡Gracias por su compra!</div>
        </div>
      )}
    </div>
  );
}