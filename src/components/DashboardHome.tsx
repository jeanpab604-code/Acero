import React, { useMemo, useState } from 'react';
import {
  Search,
  ShoppingCart,
  Trash2,
  Plus,
  Minus,
  ArrowRight,
  Truck,
  Percent,
  ShieldCheck,
  FileText,
  Package,
  X,
} from 'lucide-react';
import { formatMXN, formatTodayISO } from '../lib/firebase';
import { filterAndRankProducts } from '../data/initialCatalog';
import type {
  Category,
  NoteLineDraft,
  OrderRecord,
  Product,
  SalesNote,
  Seller,
} from '../types/acero';

interface DashboardHomeProps {
  categories: Category[];
  products: Product[];
  notes: SalesNote[];
  orders: OrderRecord[];
  sellers: Seller[];
  cart: NoteLineDraft[];
  onUpdateCartItem: (localId: string, patch: Partial<NoteLineDraft>) => void;
  onRemoveCartItem: (localId: string) => void;
  onClearCart: () => void;
  onAddProductToCart: (product: Product, customMedida?: string) => void;
  onAddExtraToCart: (extra: {
    nombre: string;
    categoriaId?: string;
    calibre: string;
    medida: string;
    cantidad: number;
    precioUnitario: number;
    saveToCatalog?: boolean;
  }) => Promise<void>;
  onSelectCategoryInCatalog: (categoryId: string) => void;
  onGoToNewNote: () => void;
  onGoToOrders: () => void;
  onGoToPayments: () => void;
}

export const DashboardHome: React.FC<DashboardHomeProps> = ({
  categories,
  products,
  notes,
  orders,
  sellers,
  cart,
  onUpdateCartItem,
  onRemoveCartItem,
  onClearCart,
  onAddProductToCart,
  onAddExtraToCart,
  onSelectCategoryInCatalog,
  onGoToNewNote,
  onGoToOrders,
  onGoToPayments,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterSeller, setFilterSeller] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Extra article modal state
  const [extraModalOpen, setExtraModalOpen] = useState(false);
  const [extraName, setExtraName] = useState('');
  const [extraCatId, setExtraCatId] = useState(categories[0]?.id || 'cat-laminas');
  const [extraCalibre, setExtraCalibre] = useState('');
  const [extraMedida, setExtraMedida] = useState('');
  const [extraQty, setExtraQty] = useState(1);
  const [extraPrice, setExtraPrice] = useState('');
  const [extraSaveToCatalog, setExtraSaveToCatalog] = useState(true);
  const [extraSaving, setExtraSaving] = useState(false);

  const openExtraModal = (prefill = '') => {
    setExtraName(prefill);
    setExtraCatId(categories[0]?.id || 'cat-laminas');
    setExtraCalibre('');
    setExtraMedida('');
    setExtraQty(1);
    setExtraPrice('');
    setExtraSaveToCatalog(true);
    setExtraModalOpen(true);
  };

  const handleExtraSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!extraName.trim()) return;
    setExtraSaving(true);
    try {
      await onAddExtraToCart({
        nombre: extraName.trim(),
        categoriaId: extraCatId,
        calibre: extraCalibre.trim(),
        medida: extraMedida.trim(),
        cantidad: Math.max(1, Number(extraQty) || 1),
        precioUnitario: Math.max(0, Number(extraPrice) || 0),
        saveToCatalog: extraSaveToCatalog,
      });
      setExtraModalOpen(false);
      setSearchQuery('');
    } finally {
      setExtraSaving(false);
    }
  };

  const matchingProducts = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const active = products.filter((p) => p.activo);
    return filterAndRankProducts(active, searchQuery).slice(0, 30);
  }, [products, searchQuery]);

  // Cart calculations (IVA 16% preview on cart)
  const cartSubtotal = useMemo(
    () => Number(cart.reduce((s, item) => s + item.cantidad * item.precioUnitario, 0).toFixed(2)),
    [cart]
  );
  const cartIva = useMemo(() => Number((cartSubtotal * 0.16).toFixed(2)), [cartSubtotal]);
  const cartTotal = useMemo(() => Number((cartSubtotal + cartIva).toFixed(2)), [cartSubtotal, cartIva]);

  // KPI calculations with date & seller filters
  const filteredNotes = useMemo(() => {
    return notes.filter((n) => {
      if (filterSeller !== 'ALL' && n.vendedorNombre !== filterSeller) return false;
      if (dateFrom && n.fecha < dateFrom) return false;
      if (dateTo && n.fecha > dateTo) return false;
      return true;
    });
  }, [notes, filterSeller, dateFrom, dateTo]);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (filterSeller !== 'ALL' && o.vendedorNombre !== filterSeller) return false;
      if (dateFrom && o.fecha < dateFrom) return false;
      if (dateTo && o.fecha > dateTo) return false;
      return true;
    });
  }, [orders, filterSeller, dateFrom, dateTo]);

  const kpis = useMemo(() => {
    const today = formatTodayISO();
    const activeOrders = filteredOrders.filter((o) => o.estatus !== 'Cancelado');
    const totalNotas = filteredNotes.length;
    const totalVentas = activeOrders.reduce((s, o) => s + (o.total || 0), 0);
    const pendientes = activeOrders.filter((o) =>
      ['Cotización', 'Pedido recibido', 'Pendiente de surtir'].includes(o.estatus)
    ).length;
    const enPreparacion = activeOrders.filter((o) =>
      ['En preparación', 'Surtido completo'].includes(o.estatus)
    ).length;
    const listos = activeOrders.filter((o) =>
      ['Listo para entregar', 'En ruta de entrega'].includes(o.estatus)
    ).length;
    const entregados = activeOrders.filter((o) => o.estatus === 'Entregado').length;
    const atrasados = activeOrders.filter(
      (o) =>
        o.fechaProgramadaEntrega &&
        o.fechaProgramadaEntrega < today &&
        !['Entregado', 'Cancelado'].includes(o.estatus)
    ).length;
    const totalPagado = activeOrders.reduce((s, o) => s + (o.totalPagado || 0), 0);
    const totalPendienteCobro = activeOrders.reduce((s, o) => s + (o.saldoPendiente || 0), 0);

    return {
      totalNotas,
      totalVentas,
      pendientes,
      enPreparacion,
      listos,
      entregados,
      atrasados,
      totalPagado,
      totalPendienteCobro,
    };
  }, [filteredNotes, filteredOrders]);

  const sellerNames = useMemo(() => {
    const set = new Set<string>();
    sellers.forEach((s) => set.add(s.nombre));
    notes.forEach((n) => {
      if (n.vendedorNombre) set.add(n.vendedorNombre);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [sellers, notes]);

  return (
    <div className="space-y-6">
      {/* Institutional Hero Banner matching visual reference */}
      <section className="relative rounded-2xl overflow-hidden bg-[#0A2558] text-white shadow-sm border border-[#0D3475]">
        <div
          className="absolute inset-0 bg-cover bg-right opacity-85"
          style={{ backgroundImage: "url('/assets/brand/hero-steel.png')" }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#061A3E] via-[#0A2558]/95 to-[#0A2558]/35" />

        <div className="relative z-10 px-6 py-7 sm:px-8 sm:py-9 max-w-2xl">
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight text-balance">
            ACERO QUE
            <br />
            CONSTRUYE <span className="text-[#38BDF8]">CONFIANZA</span>
          </h1>
          <p className="mt-2 text-sm sm:text-base text-blue-100">
            Materiales de calidad para tus proyectos · Cotizaciones y notas al instante
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onGoToNewNote}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#1D63D6] hover:bg-[#2572F0] text-white text-xs sm:text-sm font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              Crear Nueva Nota
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onSelectCategoryInCatalog('ALL')}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white/15 hover:bg-white/25 text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              Ver Catálogo Completo
            </button>
          </div>
        </div>
      </section>

      {/* Main Split Workspace: Left Search + Categories | Right Tu Pedido Cart */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 space-y-5">
          {/* Global Product Search */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar productos... (ej. lámina, tubular, malla, pija, soldadura)"
              className="w-full pl-11 pr-4 py-3 bg-white border border-slate-200 rounded-xl text-sm text-[#0F1E3A] shadow-2xs focus:outline-none focus:ring-2 focus:ring-[#1D63D6]"
            />

            {searchQuery.trim().length > 0 && (
              <div className="mt-2 bg-white border border-slate-200 rounded-xl shadow-md divide-y divide-slate-100 overflow-hidden max-h-96 overflow-y-auto">
                {matchingProducts.map((prod) => (
                  <div
                    key={prod.id}
                    className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#0F1E3A] truncate">{prod.nombre}</p>
                      <p className="text-xs text-slate-500">
                        {prod.categoriaNombre} · {prod.calibre} · {prod.medida}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onAddProductToCart(prod);
                        setSearchQuery('');
                      }}
                      className="px-3 py-1.5 bg-[#0A2558] hover:bg-[#1D63D6] text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      + Agregar
                    </button>
                  </div>
                ))}

                <div className="px-4 py-3 bg-[#F8FAFD] flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-slate-600">
                    {matchingProducts.length === 0
                      ? `No se encontró "${searchQuery.trim()}" en el catálogo.`
                      : '¿Necesitas un artículo nuevo o medida especial?'}
                  </span>
                  <button
                    type="button"
                    onClick={() => openExtraModal(searchQuery.trim())}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1D63D6] hover:bg-[#1552B8] text-white text-xs font-bold rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Agregar artículo extra
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 6 Category Grid Card Container matching Mockup */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-2xs">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2.5">
                <Package className="w-5 h-5 text-[#0A2558]" />
                <h2 className="text-base sm:text-lg font-bold text-[#0A2558]">Categorías</h2>
              </div>
              <button
                type="button"
                onClick={() => onSelectCategoryInCatalog('ALL')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#0A2558] hover:bg-[#0D3475] text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Ver todo el catálogo
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onSelectCategoryInCatalog(cat.id)}
                  className="group border border-slate-200 rounded-xl overflow-hidden bg-white hover:border-[#1D63D6] hover:shadow-sm transition-all text-left flex flex-col cursor-pointer"
                >
                  <div className="h-24 sm:h-32 bg-white flex items-center justify-center p-2.5 sm:p-3 overflow-hidden">
                    {cat.imagenUrl ? (
                      <img
                        src={cat.imagenUrl}
                        alt={cat.nombre}
                        className="max-h-full w-auto object-contain group-hover:scale-105 transition-transform duration-200"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <Package className="w-10 h-10 text-slate-300" />
                    )}
                  </div>
                  <div className="bg-[#0A2558] group-hover:bg-[#1D63D6] text-white px-3 py-2.5 text-center transition-colors">
                    <p className="text-xs sm:text-sm font-bold leading-snug">{cat.nombre}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Bottom Trust Strip matching Reference Mockup */}
          <div className="bg-white border border-slate-200 rounded-xl px-4 py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
            <div className="flex items-center justify-center gap-3 pt-1 sm:pt-0">
              <Truck className="w-5 h-5 text-[#0A2558] shrink-0" />
              <div className="text-xs leading-tight">
                <p className="font-bold text-[#0A2558]">Entrega</p>
                <p className="text-slate-600">confiable</p>
              </div>
            </div>
            <div className="flex items-center justify-center gap-3 pt-2 sm:pt-0">
              <Percent className="w-5 h-5 text-[#0A2558] shrink-0" />
              <div className="text-xs leading-tight">
                <p className="font-bold text-[#0A2558]">Precios</p>
                <p className="text-slate-600">editables por cliente</p>
              </div>
            </div>
            <div className="flex items-center justify-center gap-3 pt-2 sm:pt-0">
              <ShieldCheck className="w-5 h-5 text-[#0A2558] shrink-0" />
              <div className="text-xs leading-tight">
                <p className="font-bold text-[#0A2558]">Compra</p>
                <p className="text-slate-600">segura</p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Persistent "Tu Pedido" Cart Panel matching Reference Mockup */}
        <aside className="xl:col-span-4 bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs sticky top-20">
          <div className="bg-[#0A2558] text-white px-4 py-3.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <ShoppingCart className="w-4 h-4 text-[#38BDF8]" />
              <h2 className="text-base font-bold">Tu Pedido</h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => openExtraModal('')}
                className="px-2.5 py-1 bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold rounded-md cursor-pointer whitespace-nowrap"
                title="Agregar artículo extra o nuevo"
              >
                + Extra
              </button>
              <span className="w-6 h-6 rounded-full bg-[#1D63D6] text-white text-xs font-bold flex items-center justify-center tabular-nums">
                {cart.length}
              </span>
            </div>
          </div>

          <div className="p-4">
            {cart.length === 0 ? (
              <div className="py-8 text-center">
                <ShoppingCart className="w-10 h-10 text-slate-300 mx-auto mb-2.5" />
                <p className="text-sm font-semibold text-slate-700">Tu pedido está vacío</p>
                <p className="text-xs text-slate-500 mt-1 mb-4">
                  Busca un producto o entra al catálogo para agregar partidas con precio editable.
                </p>
                <button
                  type="button"
                  onClick={() => onSelectCategoryInCatalog('ALL')}
                  className="px-4 py-2 bg-[#0A2558] hover:bg-[#0D3475] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  Explorar Catálogo
                </button>
              </div>
            ) : (
              <>
                <div className="divide-y divide-slate-100 max-h-[340px] overflow-y-auto pr-1">
                  {cart.map((item) => {
                    const rowSub = Number((item.cantidad * item.precioUnitario).toFixed(2));
                    return (
                      <div key={item.localId} className="py-3 first:pt-0 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#0F1E3A] leading-snug">
                              {item.productoNombre}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {item.calibre} · {item.medida}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onRemoveCartItem(item.localId)}
                            className="p-1 text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                            aria-label="Eliminar partida"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="inline-flex items-center border border-slate-200 rounded-md">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateCartItem(item.localId, {
                                  cantidad: Math.max(1, item.cantidad - 1),
                                })
                              }
                              className="p-1 text-slate-600 hover:bg-slate-100 cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <input
                              type="number"
                              min={1}
                              value={item.cantidad}
                              onChange={(e) =>
                                onUpdateCartItem(item.localId, {
                                  cantidad: Math.max(1, Number(e.target.value) || 1),
                                })
                              }
                              className="w-10 text-center text-xs font-mono-num font-semibold text-[#0F1E3A] focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateCartItem(item.localId, { cantidad: item.cantidad + 1 })
                              }
                              className="p-1 text-slate-600 hover:bg-slate-100 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>

                          <div className="flex items-center gap-1">
                            <span className="text-xs text-slate-400">$</span>
                            <input
                              type="number"
                              min={0}
                              step="0.01"
                              value={item.precioUnitario === 0 ? '' : item.precioUnitario}
                              placeholder="0.00"
                              onChange={(e) =>
                                onUpdateCartItem(item.localId, {
                                  precioUnitario: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              className="w-20 px-1.5 py-1 text-right text-xs font-mono-num border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#1D63D6]"
                              title="Capturar precio unitario al momento"
                            />
                          </div>

                          <span className="text-xs font-mono-num font-bold text-[#0A2558]">
                            {formatMXN(rowSub)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-3 pt-3 border-t border-slate-200 space-y-1.5 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal:</span>
                    <span className="font-mono-num font-semibold">{formatMXN(cartSubtotal)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>IVA estimado (16%):</span>
                    <span className="font-mono-num font-semibold">{formatMXN(cartIva)}</span>
                  </div>
                  <div className="mt-2 bg-[#0A2558] text-white px-3.5 py-2.5 rounded-lg flex items-center justify-between">
                    <span className="font-bold text-sm">Total:</span>
                    <span className="font-mono-num font-bold text-base">{formatMXN(cartTotal)}</span>
                  </div>
                </div>

                <div className="mt-3 space-y-2">
                  <button
                    type="button"
                    onClick={onClearCart}
                    className="w-full py-2 px-3 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Limpiar Pedido
                  </button>
                  <button
                    type="button"
                    onClick={onGoToNewNote}
                    className="w-full py-2.5 px-3 bg-[#1D63D6] hover:bg-[#1552B8] text-white text-xs sm:text-sm font-bold rounded-lg flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <FileText className="w-4 h-4" />
                    Continuar a Nota / PDF
                  </button>
                </div>
              </>
            )}
          </div>
        </aside>
      </div>

      {/* Live Administrative KPI Dashboard with Date & Seller Filters */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#0A2558]">
              Indicadores Operativos y Financieros
            </h2>
            <p className="text-xs text-slate-500">
              Datos en tiempo real de tus notas, entregas y saldos registrados
            </p>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="Fecha desde"
              className="w-full sm:w-auto px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700"
            />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="Fecha hasta"
              className="w-full sm:w-auto px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700"
            />
            <select
              value={filterSeller}
              onChange={(e) => setFilterSeller(e.target.value)}
              aria-label="Filtrar por vendedor"
              className="col-span-2 sm:col-span-1 w-full sm:w-auto px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700"
            >
              <option value="ALL">Todos los vendedores</option>
              {sellerNames.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            {(dateFrom || dateTo || filterSeller !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setDateFrom('');
                  setDateTo('');
                  setFilterSeller('ALL');
                }}
                className="px-2.5 py-1.5 text-xs font-semibold text-[#1D63D6] hover:underline cursor-pointer"
              >
                Limpiar filtros
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <div className="p-3.5 rounded-xl border border-slate-200 bg-[#F8FAFD]">
            <p className="text-xs text-slate-500">Total de notas</p>
            <p className="mt-1 text-xl font-bold font-mono-num text-[#0A2558]">{kpis.totalNotas}</p>
          </div>
          <div className="p-3.5 rounded-xl border border-slate-200 bg-[#F8FAFD]">
            <p className="text-xs text-slate-500">Total de ventas</p>
            <p className="mt-1 text-xl font-bold font-mono-num text-[#0A2558]">
              {formatMXN(kpis.totalVentas)}
            </p>
          </div>
          <div className="p-3.5 rounded-xl border border-slate-200 bg-[#F8FAFD]">
            <p className="text-xs text-slate-500">Total pagado</p>
            <p className="mt-1 text-xl font-bold font-mono-num text-emerald-700">
              {formatMXN(kpis.totalPagado)}
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToPayments}
            className="p-3.5 rounded-xl border border-slate-200 bg-[#F8FAFD] hover:border-[#1D63D6] text-left transition-colors cursor-pointer"
          >
            <p className="text-xs text-slate-500">Pendiente de cobro</p>
            <p className="mt-1 text-xl font-bold font-mono-num text-amber-700">
              {formatMXN(kpis.totalPendienteCobro)}
            </p>
          </button>
          <button
            type="button"
            onClick={onGoToOrders}
            className="p-3.5 rounded-xl border border-slate-200 bg-[#F8FAFD] hover:border-[#1D63D6] text-left transition-colors cursor-pointer"
          >
            <p className="text-xs text-slate-500">Pedidos pendientes</p>
            <p className="mt-1 text-xl font-bold font-mono-num text-[#0A2558]">{kpis.pendientes}</p>
          </button>
          <div className="p-3.5 rounded-xl border border-slate-200 bg-white">
            <p className="text-xs text-slate-500">En preparación</p>
            <p className="mt-1 text-lg font-bold font-mono-num text-[#1D63D6]">
              {kpis.enPreparacion}
            </p>
          </div>
          <div className="p-3.5 rounded-xl border border-slate-200 bg-white">
            <p className="text-xs text-slate-500">Listos / En ruta</p>
            <p className="mt-1 text-lg font-bold font-mono-num text-[#0A2558]">{kpis.listos}</p>
          </div>
          <div className="p-3.5 rounded-xl border border-slate-200 bg-white">
            <p className="text-xs text-slate-500">Entregados</p>
            <p className="mt-1 text-lg font-bold font-mono-num text-emerald-700">
              {kpis.entregados}
            </p>
          </div>
          <div className="p-3.5 rounded-xl border border-slate-200 bg-white">
            <p className="text-xs text-slate-500">Pedidos atrasados</p>
            <p
              className={`mt-1 text-lg font-bold font-mono-num ${
                kpis.atrasados > 0 ? 'text-red-700' : 'text-slate-700'
              }`}
            >
              {kpis.atrasados}
            </p>
          </div>
        </div>
      </section>

      {/* Extra Article Modal */}
      {extraModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md max-h-[92vh] flex flex-col overflow-hidden shadow-xl">
            <div className="px-5 py-3.5 bg-[#0A2558] text-white flex items-center justify-between shrink-0">
              <h3 className="text-sm font-bold">Agregar Artículo Extra</h3>
              <button
                type="button"
                onClick={() => setExtraModalOpen(false)}
                className="p-1 rounded hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleExtraSubmit} className="p-5 space-y-3 overflow-y-auto">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nombre del artículo *
                </label>
                <input
                  type="text"
                  required
                  value={extraName}
                  onChange={(e) => setExtraName(e.target.value)}
                  placeholder="Ej. Canaleta, Ángulo, Placa, Rollo extra..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  autoFocus
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Categoría
                  </label>
                  <select
                    value={extraCatId}
                    onChange={(e) => setExtraCatId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombre}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Calibre
                  </label>
                  <input
                    type="text"
                    value={extraCalibre}
                    onChange={(e) => setExtraCalibre(e.target.value)}
                    placeholder="Ej. Cal. 18"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Medida
                  </label>
                  <input
                    type="text"
                    value={extraMedida}
                    onChange={(e) => setExtraMedida(e.target.value)}
                    placeholder="Ej. 3.05 m"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Cantidad
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={extraQty}
                    onChange={(e) => setExtraQty(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Precio MXN
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={extraPrice}
                    onChange={(e) => setExtraPrice(e.target.value)}
                    placeholder="0.00"
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={extraSaveToCatalog}
                  onChange={(e) => setExtraSaveToCatalog(e.target.checked)}
                />
                Guardar también este artículo nuevo en el catálogo
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setExtraModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={extraSaving}
                  className="px-4 py-2 bg-[#0A2558] hover:bg-[#0D3475] text-white text-xs font-bold rounded-lg cursor-pointer disabled:opacity-50"
                >
                  {extraSaving ? 'Agregando...' : 'Agregar al pedido'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
