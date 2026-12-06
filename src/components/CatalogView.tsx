import React, { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Edit3,
  ShoppingCart,
  Package,
  X,
  Check,
  Trash2,
  RefreshCw,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { formatMXN } from '../lib/firebase';
import { removeProduct, saveProduct, syncBaseCatalog } from '../lib/firestoreService';
import { filterAndRankProducts } from '../data/initialCatalog';
import type { Category, Product } from '../types/acero';

interface CatalogViewProps {
  user: User;
  categories: Category[];
  products: Product[];
  selectedCategoryId: string;
  onSelectCategory: (catId: string) => void;
  onAddToCart: (product: Product, medida: string, cantidad: number) => void;
  onRefreshData: () => Promise<void>;
  isAdmin: boolean;
}

interface ProductFormState {
  id: string;
  nombre: string;
  categoriaId: string;
  calibre: string;
  medida: string;
  medidasText: string;
  unidad: string;
  hasReferencePrice: boolean;
  precioReferencia: string;
  descripcion: string;
  activo: boolean;
}

export const CatalogView: React.FC<CatalogViewProps> = ({
  user,
  categories,
  products,
  selectedCategoryId,
  onSelectCategory,
  onAddToCart,
  onRefreshData,
  isAdmin,
}) => {
  const [search, setSearch] = useState('');
  const [showInactive, setShowInactive] = useState(false);
  const [selectedMeasures, setSelectedMeasures] = useState<Record<string, string>>({});
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [addedFeedback, setAddedFeedback] = useState<string | null>(null);

  const [editingModal, setEditingModal] = useState<boolean>(false);
  const [isNewProduct, setIsNewProduct] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [syncingCatalog, setSyncingCatalog] = useState<boolean>(false);
  const [syncSummary, setSyncSummary] = useState<string | null>(null);
  const [form, setForm] = useState<ProductFormState>({
    id: '',
    nombre: '',
    categoriaId: categories[0]?.id || 'cat-laminas',
    calibre: '',
    medida: '',
    medidasText: '',
    unidad: 'Pieza',
    hasReferencePrice: false,
    precioReferencia: '',
    descripcion: '',
    activo: true,
  });

  const filteredProducts = useMemo(() => {
    const base = products.filter((p) => {
      if (!showInactive && !p.activo) return false;
      if (selectedCategoryId !== 'ALL' && p.categoriaId !== selectedCategoryId) return false;
      return true;
    });
    return filterAndRankProducts(base, search);
  }, [products, search, selectedCategoryId, showInactive]);

  const openNewModal = (prefillName = '') => {
    setIsNewProduct(true);
    setFormError(null);
    setForm({
      id: '',
      nombre: prefillName,
      categoriaId:
        selectedCategoryId !== 'ALL' ? selectedCategoryId : categories[0]?.id || 'cat-laminas',
      calibre: '',
      medida: '',
      medidasText: '',
      unidad: 'Pieza',
      hasReferencePrice: false,
      precioReferencia: '',
      descripcion: '',
      activo: true,
    });
    setEditingModal(true);
  };

  const openEditModal = (prod: Product) => {
    setIsNewProduct(false);
    setFormError(null);
    setForm({
      id: prod.id,
      nombre: prod.nombre,
      categoriaId: prod.categoriaId,
      calibre: prod.calibre,
      medida: prod.medida,
      medidasText: (prod.medidasDisponibles || []).join(', '),
      unidad: prod.unidad,
      hasReferencePrice: prod.hasReferencePrice,
      precioReferencia: prod.hasReferencePrice ? String(prod.precioReferencia) : '',
      descripcion: prod.descripcion || '',
      activo: prod.activo,
    });
    setEditingModal(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!form.nombre.trim()) {
      setFormError('El nombre del producto es obligatorio.');
      return;
    }
    const cat = categories.find((c) => c.id === form.categoriaId);
    const medidasDisponibles = form.medidasText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 15);
    const refPrice = form.hasReferencePrice ? Math.max(0, Number(form.precioReferencia) || 0) : 0;

    setSaving(true);
    try {
      await saveProduct(
        user,
        {
          id: form.id,
          nombre: form.nombre.trim(),
          categoriaId: form.categoriaId,
          categoriaNombre: cat?.nombre || 'General',
          calibre: form.calibre.trim() || 'Estándar',
          medida: form.medida.trim() || medidasDisponibles[0] || 'Estándar',
          medidasDisponibles,
          unidad: form.unidad.trim() || 'Pieza',
          precioReferencia: refPrice,
          hasReferencePrice: form.hasReferencePrice,
          descripcion: form.descripcion.trim(),
          imagenUrl: cat?.imagenUrl || '/assets/brand/cat-laminas.png',
          activo: form.activo,
        },
        isNewProduct
      );
      await onRefreshData();
      setEditingModal(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'No se pudo guardar el producto.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProduct = async (prod: Product) => {
    setSaving(true);
    try {
      await removeProduct(prod.id);
      await onRefreshData();
      setEditingModal(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Error al eliminar producto.');
    } finally {
      setSaving(false);
    }
  };

  const handleSyncCatalog = async () => {
    setSyncingCatalog(true);
    setSyncSummary(null);
    try {
      const res = await syncBaseCatalog(user);
      await onRefreshData();
      setSyncSummary(
        `Catálogo verificado: ${res.addedProducts} productos nuevos agregados, ${res.skippedDuplicates} ya registrados (sin duplicados). Total en catálogo: ${res.totalCatalog}.`
      );
    } catch (err) {
      setSyncSummary(
        err instanceof Error ? err.message : 'No se pudo sincronizar el catálogo.'
      );
    } finally {
      setSyncingCatalog(false);
    }
  };

  const triggerAdd = (prod: Product) => {
    const chosenMedida = selectedMeasures[prod.id] || prod.medida;
    const qty = Math.max(1, quantities[prod.id] || 1);
    onAddToCart(prod, chosenMedida, qty);
    setAddedFeedback(prod.id);
    setTimeout(() => {
      setAddedFeedback((prev) => (prev === prod.id ? null : prev));
    }, 1300);
  };

  return (
    <div className="space-y-5">
      {/* Header & Actions */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#0A2558]">Catálogo de Productos</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Los precios de catálogo son únicamente de referencia y pueden editarse en cada nota según negociación.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {isAdmin && (
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={showInactive}
                onChange={(e) => setShowInactive(e.target.checked)}
                className="rounded border-slate-300"
              />
              Mostrar inactivos
            </label>
          )}
          <button
            type="button"
            disabled={syncingCatalog}
            onClick={handleSyncCatalog}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 border border-slate-300 hover:bg-slate-50 text-[#0A2558] text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingCatalog ? 'animate-spin' : ''}`} />
            {syncingCatalog ? 'Sincronizando...' : 'Sincronizar catálogo base'}
          </button>
          <button
            type="button"
            onClick={() => openNewModal('')}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0A2558] hover:bg-[#0D3475] text-white text-xs sm:text-sm font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nuevo Producto
          </button>
        </div>
      </div>

      {syncSummary && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 text-xs sm:text-sm text-emerald-900 flex items-center justify-between gap-3">
          <span>{syncSummary}</span>
          <button
            type="button"
            onClick={() => setSyncSummary(null)}
            className="p-1 text-emerald-700 hover:text-emerald-950 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Category Filter Bar + Search */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrar por nombre, calibre o medida..."
            className="w-full pl-10 pr-4 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1D63D6]"
          />
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => onSelectCategory('ALL')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedCategoryId === 'ALL'
                ? 'bg-[#0A2558] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Todos ({products.filter((p) => showInactive || p.activo).length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCategoryId === cat.id
                  ? 'bg-[#0A2558] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {cat.nombre}
            </button>
          ))}
        </div>
      </div>

      {/* Product Grid */}
      {filteredProducts.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
          <Package className="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-700">No se encontraron productos</p>
          <p className="text-xs text-slate-500">
            Prueba con las primeras letras del nombre o registra este artículo como nuevo en el catálogo.
          </p>
          <button
            type="button"
            onClick={() => openNewModal(search.trim())}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#1D63D6] hover:bg-[#1552B8] text-white text-xs font-bold rounded-xl cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {search.trim()
              ? `Agregar "${search.trim()}" como nuevo producto`
              : 'Agregar nuevo producto'}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredProducts.map((prod) => {
            const measures =
              prod.medidasDisponibles && prod.medidasDisponibles.length > 0
                ? prod.medidasDisponibles
                : [prod.medida];
            const activeMeasure = selectedMeasures[prod.id] || prod.medida;
            const qty = quantities[prod.id] || 1;
            const justAdded = addedFeedback === prod.id;

            return (
              <div
                key={prod.id}
                className={`bg-white border rounded-2xl overflow-hidden flex flex-col justify-between transition-shadow hover:shadow-sm ${
                  prod.activo ? 'border-slate-200' : 'border-amber-300 opacity-75'
                }`}
              >
                <div>
                  <div className="h-36 bg-white border-b border-slate-100 flex items-center justify-center p-4 relative">
                    <img
                      src={prod.imagenUrl || '/assets/brand/cat-laminas.png'}
                      alt={prod.nombre}
                      className="max-h-full w-auto object-contain"
                      referrerPolicy="no-referrer"
                    />
                    <button
                      type="button"
                      onClick={() => openEditModal(prod)}
                      className="absolute top-2.5 right-2.5 p-2 rounded-lg bg-slate-100 hover:bg-[#0A2558] text-slate-600 hover:text-white transition-colors cursor-pointer"
                      title="Editar producto en catálogo"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="p-4 space-y-2">
                    <p className="text-[11px] font-semibold text-[#1D63D6]">
                      {prod.categoriaNombre} · {prod.calibre}
                      {!prod.activo && ' · Inactivo'}
                    </p>
                    <h3 className="text-sm font-bold text-[#0F1E3A] leading-snug">
                      {prod.nombre}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {prod.hasReferencePrice
                        ? `Precio ref.: ${formatMXN(prod.precioReferencia)} / ${prod.unidad}`
                        : `Precio editable en nota · Unidad: ${prod.unidad}`}
                    </p>
                  </div>
                </div>

                <div className="p-4 pt-0 space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">Medida</label>
                      {measures.length > 1 ? (
                        <select
                          value={activeMeasure}
                          onChange={(e) =>
                            setSelectedMeasures((prev) => ({
                              ...prev,
                              [prod.id]: e.target.value,
                            }))
                          }
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white font-medium"
                        >
                          {measures.map((m) => (
                            <option key={m} value={m}>
                              {m}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <div className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50 text-slate-700 font-medium truncate">
                          {activeMeasure}
                        </div>
                      )}
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">Cantidad</label>
                      <input
                        type="number"
                        min={1}
                        value={qty}
                        onChange={(e) =>
                          setQuantities((prev) => ({
                            ...prev,
                            [prod.id]: Math.max(1, Number(e.target.value) || 1),
                          }))
                        }
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg font-mono-num font-semibold"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => triggerAdd(prod)}
                    className={`w-full py-2.5 px-3 text-xs font-bold rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                      justAdded
                        ? 'bg-emerald-600 text-white'
                        : 'bg-[#0A2558] hover:bg-[#1D63D6] text-white'
                    }`}
                  >
                    {justAdded ? (
                      <>
                        <Check className="w-4 h-4" />
                        Agregado al pedido
                      </>
                    ) : (
                      <>
                        <ShoppingCart className="w-4 h-4" />
                        Agregar a Nota
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Product Create / Edit Modal */}
      {editingModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg max-h-[92vh] overflow-y-auto shadow-xl">
            <div className="px-5 py-4 bg-[#0A2558] text-white flex items-center justify-between">
              <h3 className="text-base font-bold">
                {isNewProduct ? 'Agregar Producto al Catálogo' : 'Editar Producto'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingModal(false)}
                className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="p-5 space-y-3.5">
              {formError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nombre del producto *
                </label>
                <input
                  type="text"
                  required
                  value={form.nombre}
                  onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Categoría *
                  </label>
                  <select
                    value={form.categoriaId}
                    onChange={(e) => setForm((f) => ({ ...f, categoriaId: e.target.value }))}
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
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Calibre</label>
                  <input
                    type="text"
                    value={form.calibre}
                    onChange={(e) => setForm((f) => ({ ...f, calibre: e.target.value }))}
                    placeholder="Ej. Cal. 26"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Medida principal
                  </label>
                  <input
                    type="text"
                    value={form.medida}
                    onChange={(e) => setForm((f) => ({ ...f, medida: e.target.value }))}
                    placeholder='Ej. 3.05 m o 2" x 1"'
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Unidad</label>
                  <input
                    type="text"
                    value={form.unidad}
                    onChange={(e) => setForm((f) => ({ ...f, unidad: e.target.value }))}
                    placeholder="Pieza / Rollo / Caja"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Medidas disponibles (separadas por coma)
                </label>
                <input
                  type="text"
                  value={form.medidasText}
                  onChange={(e) => setForm((f) => ({ ...f, medidasText: e.target.value }))}
                  placeholder="1.83 m, 2.44 m, 3.05 m, 3.66 m"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.hasReferencePrice}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, hasReferencePrice: e.target.checked }))
                    }
                  />
                  Establecer precio de referencia opcional (MXN)
                </label>
                {form.hasReferencePrice && (
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={form.precioReferencia}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, precioReferencia: e.target.value }))
                    }
                    placeholder="0.00"
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg bg-white"
                  />
                )}
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.activo}
                  onChange={(e) => setForm((f) => ({ ...f, activo: e.target.checked }))}
                />
                Producto activo en catálogo
              </label>

              <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-200">
                {!isNewProduct && isAdmin ? (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleDeleteProduct({ id: form.id } as Product)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Eliminar
                  </button>
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingModal(false)}
                    className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 bg-[#0A2558] hover:bg-[#0D3475] text-white text-xs font-bold rounded-lg cursor-pointer disabled:opacity-50"
                  >
                    {saving ? 'Guardando...' : 'Guardar Producto'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
