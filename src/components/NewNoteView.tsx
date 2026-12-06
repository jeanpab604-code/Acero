import React, { useMemo, useState } from 'react';
import {
  Plus,
  Trash2,
  Save,
  FileText,
  Download,
  Printer,
  MessageCircle,
  CheckCircle2,
  Lock,
  Search,
  RotateCcw,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { formatMXN, formatTodayISO } from '../lib/firebase';
import { formatFolio, saveSalesNoteAtomic } from '../lib/firestoreService';
import { filterAndRankProducts } from '../data/initialCatalog';
import { buildWhatsAppShareUrl, downloadSalesNotePdf } from '../lib/pdfGenerator';
import type {
  BusinessSettings,
  Category,
  Client,
  NoteItem,
  NoteLineDraft,
  NoteModalidad,
  Product,
  SalesNote,
  Seller,
} from '../types/acero';

interface NewNoteViewProps {
  user: User;
  operatorName: string;
  isAdmin: boolean;
  settings: BusinessSettings | null;
  categories: Category[];
  products: Product[];
  clients: Client[];
  sellers: Seller[];
  lines: NoteLineDraft[];
  onSetLines: React.Dispatch<React.SetStateAction<NoteLineDraft[]>>;
  onAddExtraProduct: (extra: {
    nombre: string;
    categoriaId?: string;
    calibre: string;
    medida: string;
    cantidad: number;
    precioUnitario: number;
    saveToCatalog?: boolean;
  }) => Promise<void>;
  onNoteSaved: (note: SalesNote, items: NoteItem[]) => Promise<void>;
  onOpenPdfPreview: (note: SalesNote, items: NoteItem[]) => void;
  duplicateSourceFolio?: string;
  onClearDuplicateSource: () => void;
}

export const NewNoteView: React.FC<NewNoteViewProps> = ({
  user,
  operatorName,
  isAdmin,
  settings,
  categories,
  products,
  clients,
  sellers,
  lines,
  onSetLines,
  onAddExtraProduct,
  onNoteSaved,
  onOpenPdfPreview,
  duplicateSourceFolio,
  onClearDuplicateSource,
}) => {
  const [modalidad, setModalidad] = useState<NoteModalidad>('Nota de pedido');
  const [fecha, setFecha] = useState<string>(formatTodayISO());
  const [clienteId, setClienteId] = useState<string>('');
  const [clienteNombre, setClienteNombre] = useState<string>('');
  const [clienteTelefono, setClienteTelefono] = useState<string>('');
  const [vendedorId, setVendedorId] = useState<string>('');
  const [vendedorNombre, setVendedorNombre] = useState<string>(
    sellers[0]?.nombre || operatorName || 'ACEROED'
  );
  const [direccionEntrega, setDireccionEntrega] = useState<string>('');
  const [observacionesGenerales, setObservacionesGenerales] = useState<string>('');
  const [observacionesEntrega, setObservacionesEntrega] = useState<string>('');
  const [observacionInterna, setObservacionInterna] = useState<string>('');
  const [descuento, setDescuento] = useState<number>(0);
  const [ivaPorcentaje, setIvaPorcentaje] = useState<number>(settings?.ivaPorDefecto ?? 16);

  // Catalog picker & extra product modal state
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerExtraMode, setPickerExtraMode] = useState(false);
  const [extraNombre, setExtraNombre] = useState('');
  const [extraCatId, setExtraCatId] = useState(categories[0]?.id || 'cat-laminas');
  const [extraCalibre, setExtraCalibre] = useState('');
  const [extraMedida, setExtraMedida] = useState('');
  const [extraCantidad, setExtraCantidad] = useState(1);
  const [extraPrecio, setExtraPrecio] = useState('');
  const [extraSaveCatalog, setExtraSaveCatalog] = useState(true);
  const [extraBusy, setExtraBusy] = useState(false);

  // Save state
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedResult, setSavedResult] = useState<{ note: SalesNote; items: NoteItem[] } | null>(null);

  const nextFolioPreview = useMemo(() => {
    const prefix = settings?.prefijoFolio || 'AV';
    const nextNum = (settings?.folioActual || 0) + 1;
    return formatFolio(prefix, nextNum);
  }, [settings]);

  // Automatic real-time calculations
  const subtotalGeneral = useMemo(
    () =>
      Number(
        lines
          .reduce((sum, r) => sum + Math.max(0, r.cantidad) * Math.max(0, r.precioUnitario), 0)
          .toFixed(2)
      ),
    [lines]
  );
  const descuentoAplicado = useMemo(
    () => Math.max(0, Math.min(subtotalGeneral, Number(descuento) || 0)),
    [subtotalGeneral, descuento]
  );
  const baseImponible = useMemo(
    () => Math.max(0, Number((subtotalGeneral - descuentoAplicado).toFixed(2))),
    [subtotalGeneral, descuentoAplicado]
  );
  const ivaMonto = useMemo(
    () => Number(((baseImponible * (Number(ivaPorcentaje) || 0)) / 100).toFixed(2)),
    [baseImponible, ivaPorcentaje]
  );
  const totalGeneral = useMemo(
    () => Number((baseImponible + ivaMonto).toFixed(2)),
    [baseImponible, ivaMonto]
  );

  const handleSelectClient = (id: string) => {
    setClienteId(id);
    const c = clients.find((item) => item.id === id);
    if (c) {
      setClienteNombre(c.nombre);
      setClienteTelefono(c.telefono);
      setDireccionEntrega(c.direccionEntrega);
    }
  };

  const handleSelectSeller = (id: string) => {
    setVendedorId(id);
    const s = sellers.find((item) => item.id === id);
    if (s) setVendedorNombre(s.nombre);
  };

  const handleAddCatalogProduct = (prod: Product) => {
    const unitPrice = prod.hasReferencePrice ? prod.precioReferencia : 0;
    const newLine: NoteLineDraft = {
      localId: `line-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      productoId: prod.id,
      productoNombre: prod.nombre,
      categoriaNombre: prod.categoriaNombre,
      calibre: prod.calibre,
      medida: prod.medida,
      cantidad: 1,
      precioUnitario: unitPrice,
      subtotal: unitPrice,
      imagenUrl: prod.imagenUrl,
    };
    onSetLines((prev) => [...prev, newLine]);
    setSavedResult(null);
    setPickerOpen(false);
    setPickerSearch('');
  };

  const handleAddBlankRow = () => {
    const newLine: NoteLineDraft = {
      localId: `line-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      productoNombre: '',
      calibre: '',
      medida: '',
      cantidad: 1,
      precioUnitario: 0,
      subtotal: 0,
    };
    onSetLines((prev) => [...prev, newLine]);
    setSavedResult(null);
  };

  const openExtraModeInPicker = (prefill = '') => {
    setExtraNombre(prefill);
    setExtraCatId(categories[0]?.id || 'cat-laminas');
    setExtraCalibre('');
    setExtraMedida('');
    setExtraCantidad(1);
    setExtraPrecio('');
    setExtraSaveCatalog(true);
    setPickerExtraMode(true);
  };

  const handleExtraPickerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!extraNombre.trim()) return;
    setExtraBusy(true);
    try {
      await onAddExtraProduct({
        nombre: extraNombre.trim(),
        categoriaId: extraCatId,
        calibre: extraCalibre.trim(),
        medida: extraMedida.trim(),
        cantidad: Math.max(1, Number(extraCantidad) || 1),
        precioUnitario: Math.max(0, Number(extraPrecio) || 0),
        saveToCatalog: extraSaveCatalog,
      });
      setSavedResult(null);
      setPickerExtraMode(false);
      setPickerOpen(false);
      setPickerSearch('');
    } finally {
      setExtraBusy(false);
    }
  };

  const handleLineChange = (localId: string, patch: Partial<NoteLineDraft>) => {
    setSavedResult(null);
    onSetLines((prev) =>
      prev.map((row) => {
        if (row.localId !== localId) return row;
        const updated = { ...row, ...patch };
        updated.subtotal = Number(
          (Math.max(0, updated.cantidad) * Math.max(0, updated.precioUnitario)).toFixed(2)
        );
        return updated;
      })
    );
  };

  const handleRemoveRow = (localId: string) => {
    setSavedResult(null);
    onSetLines((prev) => prev.filter((r) => r.localId !== localId));
  };

  const handleResetForm = () => {
    setSavedResult(null);
    setErrorMsg(null);
    setClienteId('');
    setClienteNombre('');
    setClienteTelefono('');
    setDireccionEntrega('');
    setObservacionesGenerales('');
    setObservacionesEntrega('');
    setObservacionInterna('');
    setDescuento(0);
    onSetLines([]);
    onClearDuplicateSource();
  };

  const persistNoteToDatabase = async (): Promise<{ note: SalesNote; items: NoteItem[] } | null> => {
    setErrorMsg(null);
    if (!clienteNombre.trim()) {
      setErrorMsg('Ingresa el nombre del cliente.');
      return null;
    }
    if (!vendedorNombre.trim()) {
      setErrorMsg('Ingresa el nombre del vendedor.');
      return null;
    }
    const validLines = lines.filter((l) => l.productoNombre.trim().length > 0 && l.cantidad > 0);
    if (validLines.length === 0) {
      setErrorMsg('Agrega al menos un producto válido con cantidad mayor a cero.');
      return null;
    }

    setSaving(true);
    try {
      const committed = await saveSalesNoteAtomic(user, {
        modalidad,
        fecha,
        clienteId: clienteId || undefined,
        clienteNombre,
        clienteTelefono,
        vendedorId: vendedorId || undefined,
        vendedorNombre,
        direccionEntrega,
        observacionesGenerales,
        observacionesEntrega,
        observacionInternaInicial: observacionInterna || undefined,
        descuento: descuentoAplicado,
        ivaPorcentaje,
        items: validLines,
        duplicadaDe: duplicateSourceFolio,
        operatorName,
      });

      const saved = { note: committed.note, items: committed.items };
      setSavedResult(saved);
      await onNoteSaved(committed.note, committed.items);
      return saved;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo guardar en la base de datos.');
      return null;
    } finally {
      setSaving(false);
    }
  };

  const ensureSavedAndRun = async (action: 'preview' | 'download') => {
    let target = savedResult;
    if (!target) {
      target = await persistNoteToDatabase();
    }
    if (!target) return;
    if (action === 'download') {
      await downloadSalesNotePdf(target.note, target.items, settings);
    } else {
      onOpenPdfPreview(target.note, target.items);
    }
  };

  const pickerFiltered = useMemo(() => {
    return filterAndRankProducts(
      products.filter((p) => p.activo),
      pickerSearch
    );
  }, [products, pickerSearch]);

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-xl font-bold text-[#0A2558]">NUEVA NOTA</h1>
            <span className="px-3 py-1 bg-[#0A2558] text-white text-xs font-mono-num font-bold rounded-lg">
              Folio: {savedResult ? savedResult.note.folio : nextFolioPreview}
            </span>
            {duplicateSourceFolio && (
              <span className="text-xs font-medium text-[#1D63D6]">
                Duplicada de {duplicateSourceFolio}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Precios unitarios 100% editables por operación. Modificar un precio aquí no altera el catálogo ni notas anteriores.
          </p>
        </div>

        <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-xl">
          {(['Nota de pedido', 'Cotización'] as NoteModalidad[]).map((mod) => (
            <button
              key={mod}
              type="button"
              onClick={() => {
                setModalidad(mod);
                setSavedResult(null);
              }}
              className={`px-3.5 py-2 text-xs font-bold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                modalidad === mod
                  ? 'bg-[#0A2558] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {mod}
            </button>
          ))}
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
          {errorMsg}
        </div>
      )}

      {savedResult && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-emerald-900">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <div className="text-xs sm:text-sm">
              <strong>Guardado confirmado en base de datos:</strong> {savedResult.note.modalidad}{' '}
              <span className="font-mono-num font-bold">{savedResult.note.folio}</span> · Total{' '}
              <span className="font-mono-num font-bold">{formatMXN(savedResult.note.total)}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleResetForm}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-emerald-300 text-emerald-800 text-xs font-semibold rounded-lg hover:bg-emerald-100 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Crear otra nota
          </button>
        </div>
      )}

      {/* Client & Sale Info Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* DATOS DEL CLIENTE */}
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="bg-[#0A2558] text-white px-4 py-2.5 text-xs font-bold tracking-wide">
            DATOS DEL CLIENTE
          </div>
          <div className="p-4 space-y-3">
            {clients.length > 0 && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Seleccionar cliente registrado (opcional)
                </label>
                <select
                  value={clienteId}
                  onChange={(e) => handleSelectClient(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="">-- Nuevo cliente / captura manual --</option>
                  {clients
                    .filter((c) => c.activo)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombre} {c.telefono ? `(${c.telefono})` : ''}
                      </option>
                    ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nombre del cliente *
                </label>
                <input
                  type="text"
                  required
                  value={clienteNombre}
                  onChange={(e) => {
                    setClienteNombre(e.target.value);
                    setSavedResult(null);
                  }}
                  placeholder="Nombre completo o empresa"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Teléfono de contacto
                </label>
                <input
                  type="tel"
                  value={clienteTelefono}
                  onChange={(e) => {
                    setClienteTelefono(e.target.value);
                    setSavedResult(null);
                  }}
                  placeholder="Ej. 55 1234 5678"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Dirección de entrega
              </label>
              <input
                type="text"
                value={direccionEntrega}
                onChange={(e) => {
                  setDireccionEntrega(e.target.value);
                  setSavedResult(null);
                }}
                placeholder="Calle, número, colonia, municipio o recoge en sucursal"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
        </div>

        {/* DATOS DE VENTA */}
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="bg-[#0A2558] text-white px-4 py-2.5 text-xs font-bold tracking-wide">
            DATOS DE VENTA
          </div>
          <div className="p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Fecha *
                </label>
                <input
                  type="date"
                  value={fecha}
                  onChange={(e) => {
                    setFecha(e.target.value);
                    setSavedResult(null);
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Vendedor responsable *
                </label>
                {sellers.length > 0 ? (
                  <div className="space-y-1.5">
                    <select
                      value={vendedorId}
                      onChange={(e) => handleSelectSeller(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="">-- Seleccionar o escribir abajo --</option>
                      {sellers
                        .filter((s) => s.activo)
                        .map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.nombre}
                          </option>
                        ))}
                    </select>
                    <input
                      type="text"
                      value={vendedorNombre}
                      onChange={(e) => {
                        setVendedorNombre(e.target.value);
                        setVendedorId('');
                        setSavedResult(null);
                      }}
                      placeholder="Nombre del vendedor"
                      className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
                    />
                  </div>
                ) : (
                  <input
                    type="text"
                    required
                    value={vendedorNombre}
                    onChange={(e) => {
                      setVendedorNombre(e.target.value);
                      setSavedResult(null);
                    }}
                    placeholder="Nombre del vendedor"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Observaciones de entrega (visibles en PDF)
              </label>
              <input
                type="text"
                value={observacionesEntrega}
                onChange={(e) => {
                  setObservacionesEntrega(e.target.value);
                  setSavedResult(null);
                }}
                placeholder="Horario preferente, referencias de acceso, descarga..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Observaciones generales (visibles en PDF)
              </label>
              <input
                type="text"
                value={observacionesGenerales}
                onChange={(e) => {
                  setObservacionesGenerales(e.target.value);
                  setSavedResult(null);
                }}
                placeholder="Vigencia de cotización, condiciones comerciales..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Editable Products Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-4 py-3 bg-[#0A2558] text-white flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs sm:text-sm font-bold">
            PARTIDAS DE PRODUCTOS (PRECIO UNITARIO EDITABLE EN MXN)
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setPickerExtraMode(false);
                setPickerOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#1D63D6] hover:bg-[#2572F0] text-white text-xs font-bold rounded-lg cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              AGREGAR PRODUCTO
            </button>
            <button
              type="button"
              onClick={() => {
                openExtraModeInPicker('');
                setPickerOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/15 hover:bg-white/25 text-white text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
            >
              + Artículo extra
            </button>
            <button
              type="button"
              onClick={handleAddBlankRow}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white text-xs font-medium rounded-lg cursor-pointer whitespace-nowrap"
            >
              + Renglón libre
            </button>
          </div>
        </div>

        {/* Mobile Line Items Cards */}
        <div className="md:hidden divide-y divide-slate-200">
          {lines.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              No hay productos en la nota. Toca <strong>AGREGAR PRODUCTO</strong> para seleccionar del catálogo.
            </div>
          ) : (
            lines.map((row, idx) => {
              const catalogProd = row.productoId
                ? products.find((p) => p.id === row.productoId)
                : undefined;
              const measureOptions = catalogProd?.medidasDisponibles || [];
              const rowSubtotal = Number(
                (Math.max(0, row.cantidad) * Math.max(0, row.precioUnitario)).toFixed(2)
              );

              return (
                <div key={row.localId} className="p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-[#1D63D6]">
                      Partida #{idx + 1}
                    </span>
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-mono-num font-bold text-[#0A2558]">
                        {formatMXN(rowSubtotal)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveRow(row.localId)}
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg cursor-pointer"
                        aria-label="Eliminar partida"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Producto
                    </label>
                    <input
                      type="text"
                      value={row.productoNombre}
                      onChange={(e) =>
                        handleLineChange(row.localId, { productoNombre: e.target.value })
                      }
                      placeholder="Descripción del producto"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Calibre
                      </label>
                      <input
                        type="text"
                        value={row.calibre}
                        onChange={(e) =>
                          handleLineChange(row.localId, { calibre: e.target.value })
                        }
                        placeholder="Calibre"
                        className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Medida
                      </label>
                      {measureOptions.length > 1 ? (
                        <select
                          value={row.medida}
                          onChange={(e) =>
                            handleLineChange(row.localId, { medida: e.target.value })
                          }
                          className="w-full px-2 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                        >
                          {measureOptions.map((m) => (
                            <option key={m} value={m}>
                              {m}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          value={row.medida}
                          onChange={(e) =>
                            handleLineChange(row.localId, { medida: e.target.value })
                          }
                          placeholder="Medida"
                          className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
                        />
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Cantidad
                      </label>
                      <input
                        type="number"
                        min={0.01}
                        step="any"
                        value={row.cantidad}
                        onChange={(e) =>
                          handleLineChange(row.localId, {
                            cantidad: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-full px-2.5 py-2 text-center text-sm font-mono-num font-bold border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Precio Unitario (MXN)
                      </label>
                      <div className="relative">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                          $
                        </span>
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={row.precioUnitario === 0 ? '' : row.precioUnitario}
                          placeholder="0.00"
                          onChange={(e) =>
                            handleLineChange(row.localId, {
                              precioUnitario: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-full pl-6 pr-2.5 py-2 text-right text-sm font-mono-num font-semibold border border-slate-300 rounded-lg focus:ring-2 focus:ring-[#1D63D6]"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Tablet & Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="bg-[#EEF3FA] text-[#0A2558] text-xs font-bold border-b border-slate-200">
                <th className="py-2.5 px-3 w-24 text-center">Cantidad</th>
                <th className="py-2.5 px-3">Producto</th>
                <th className="py-2.5 px-3 w-28">Calibre</th>
                <th className="py-2.5 px-3 w-36">Medida</th>
                <th className="py-2.5 px-3 w-36 text-right">Precio Unitario (MXN)</th>
                <th className="py-2.5 px-3 w-32 text-right">Subtotal</th>
                <th className="py-2.5 px-2 w-12 text-center">Quitar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {lines.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-slate-500">
                    No hay productos en la nota. Haz clic en <strong>AGREGAR PRODUCTO</strong> para seleccionar del catálogo.
                  </td>
                </tr>
              ) : (
                lines.map((row) => {
                  const catalogProd = row.productoId
                    ? products.find((p) => p.id === row.productoId)
                    : undefined;
                  const measureOptions = catalogProd?.medidasDisponibles || [];
                  const rowSubtotal = Number(
                    (Math.max(0, row.cantidad) * Math.max(0, row.precioUnitario)).toFixed(2)
                  );

                  return (
                    <tr key={row.localId} className="hover:bg-slate-50/70">
                      <td className="p-2">
                        <input
                          type="number"
                          min={0.01}
                          step="any"
                          value={row.cantidad}
                          onChange={(e) =>
                            handleLineChange(row.localId, {
                              cantidad: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-full px-2 py-1.5 text-center text-sm font-mono-num font-bold border border-slate-300 rounded-lg"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="text"
                          value={row.productoNombre}
                          onChange={(e) =>
                            handleLineChange(row.localId, { productoNombre: e.target.value })
                          }
                          placeholder="Descripción del producto"
                          className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="text"
                          value={row.calibre}
                          onChange={(e) =>
                            handleLineChange(row.localId, { calibre: e.target.value })
                          }
                          placeholder="Calibre"
                          className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg"
                        />
                      </td>
                      <td className="p-2">
                        {measureOptions.length > 1 ? (
                          <select
                            value={row.medida}
                            onChange={(e) =>
                              handleLineChange(row.localId, { medida: e.target.value })
                            }
                            className="w-full px-2 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
                          >
                            {measureOptions.map((m) => (
                              <option key={m} value={m}>
                                {m}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="text"
                            value={row.medida}
                            onChange={(e) =>
                              handleLineChange(row.localId, { medida: e.target.value })
                            }
                            placeholder="Medida"
                            className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg"
                          />
                        )}
                      </td>
                      <td className="p-2">
                        <div className="relative">
                          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                            $
                          </span>
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            value={row.precioUnitario === 0 ? '' : row.precioUnitario}
                            placeholder="0.00"
                            onChange={(e) =>
                              handleLineChange(row.localId, {
                                precioUnitario: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className="w-full pl-6 pr-2.5 py-1.5 text-right text-sm font-mono-num font-semibold border border-slate-300 rounded-lg focus:ring-2 focus:ring-[#1D63D6]"
                          />
                        </div>
                      </td>
                      <td className="p-2 text-right font-mono-num font-bold text-[#0A2558]">
                        {formatMXN(rowSubtotal)}
                      </td>
                      <td className="p-2 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveRow(row.localId)}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg cursor-pointer"
                          title="Eliminar renglón"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bottom Summary: Private Internal Obs + Financial Totals + Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
          {isAdmin && (
            <div>
              <label className="flex items-center gap-1.5 text-xs font-bold text-[#0A2558] mb-1">
                <Lock className="w-3.5 h-3.5 text-amber-600" />
                Observaciones internas de administración (privado, NO aparece en el PDF)
              </label>
              <textarea
                rows={3}
                value={observacionInterna}
                onChange={(e) => setObservacionInterna(e.target.value)}
                placeholder="Indicaciones privadas para almacén, márgenes especiales o seguimiento interno..."
                className="w-full px-3 py-2 text-sm border border-amber-200 bg-amber-50/40 rounded-lg"
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Descuento (MXN)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={descuento}
                onChange={(e) => {
                  setDescuento(Math.max(0, Number(e.target.value) || 0));
                  setSavedResult(null);
                }}
                className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                IVA (%)
              </label>
              <select
                value={ivaPorcentaje}
                onChange={(e) => {
                  setIvaPorcentaje(Number(e.target.value));
                  setSavedResult(null);
                }}
                className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg bg-white"
              >
                <option value={0}>0% (Sin IVA / Neto)</option>
                <option value={16}>16% (IVA México)</option>
              </select>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-2 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal general:</span>
              <span className="font-mono-num font-semibold">{formatMXN(subtotalGeneral)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Descuento:</span>
              <span className="font-mono-num font-semibold">-{formatMXN(descuentoAplicado)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>IVA ({ivaPorcentaje}%):</span>
              <span className="font-mono-num font-semibold">{formatMXN(ivaMonto)}</span>
            </div>
            <div className="pt-2 border-t border-slate-200 flex justify-between items-center">
              <span className="text-base font-bold text-[#0A2558]">TOTAL MXN:</span>
              <span className="text-2xl font-extrabold font-mono-num text-[#0A2558]">
                {formatMXN(totalGeneral)}
              </span>
            </div>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={saving}
              onClick={persistNoteToDatabase}
              className="w-full py-3 px-4 bg-[#0A2558] hover:bg-[#0D3475] text-white text-sm font-bold rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {saving
                ? 'Guardando en base de datos...'
                : savedResult
                ? `Guardada (${savedResult.note.folio})`
                : 'Confirmar y Guardar Nota'}
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => ensureSavedAndRun('preview')}
                className="py-2.5 px-3 bg-[#1D63D6] hover:bg-[#1552B8] text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <FileText className="w-3.5 h-3.5" />
                Generar PDF
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => ensureSavedAndRun('download')}
                className="py-2.5 px-3 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                Descargar PDF
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => ensureSavedAndRun('preview')}
                className="py-2.5 px-3 border border-slate-300 hover:bg-slate-50 text-[#0A2558] text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Printer className="w-3.5 h-3.5" />
                Imprimir
              </button>

              {savedResult ? (
                <a
                  href={buildWhatsAppShareUrl(savedResult.note, savedResult.items)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  WhatsApp
                </a>
              ) : (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => ensureSavedAndRun('preview')}
                  className="py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  WhatsApp
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Product Picker & Extra Product Modal */}
      {pickerOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden shadow-xl">
            <div className="px-5 py-3.5 bg-[#0A2558] text-white flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold">
                {pickerExtraMode
                  ? 'Agregar Artículo Extra / Nuevo'
                  : 'Seleccionar Producto del Catálogo'}
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    pickerExtraMode
                      ? setPickerExtraMode(false)
                      : openExtraModeInPicker(pickerSearch.trim())
                  }
                  className="text-xs px-3 py-1 rounded bg-[#1D63D6] hover:bg-[#2572F0] text-white font-semibold cursor-pointer"
                >
                  {pickerExtraMode ? '← Volver al catálogo' : '+ Artículo extra'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPickerExtraMode(false);
                    setPickerOpen(false);
                  }}
                  className="text-xs px-2.5 py-1 rounded bg-white/15 hover:bg-white/25 cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
            </div>

            {pickerExtraMode ? (
              <form onSubmit={handleExtraPickerSubmit} className="p-5 space-y-3.5 overflow-y-auto">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nombre del artículo *
                  </label>
                  <input
                    type="text"
                    required
                    value={extraNombre}
                    onChange={(e) => setExtraNombre(e.target.value)}
                    placeholder="Ej. Canaleta, Ángulo estructural, Polín..."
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
                      step="any"
                      value={extraCantidad}
                      onChange={(e) => setExtraCantidad(Math.max(1, Number(e.target.value) || 1))}
                      className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Precio Unitario (MXN)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={extraPrecio}
                      onChange={(e) => setExtraPrecio(e.target.value)}
                      placeholder="0.00"
                      className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={extraSaveCatalog}
                    onChange={(e) => setExtraSaveCatalog(e.target.checked)}
                  />
                  Guardar también este artículo nuevo en el catálogo para futuras notas
                </label>

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setPickerExtraMode(false)}
                    className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                  >
                    Volver
                  </button>
                  <button
                    type="submit"
                    disabled={extraBusy}
                    className="px-4 py-2 bg-[#0A2558] hover:bg-[#0D3475] text-white text-xs font-bold rounded-lg cursor-pointer disabled:opacity-50"
                  >
                    {extraBusy ? 'Agregando...' : 'Agregar artículo extra a la nota'}
                  </button>
                </div>
              </form>
            ) : (
              <>
                <div className="p-4 border-b border-slate-200">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={pickerSearch}
                      onChange={(e) => setPickerSearch(e.target.value)}
                      placeholder="Escribe las primeras letras (ej. lam, gal, tub, ma, pi, sol)..."
                      className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
                      autoFocus
                    />
                  </div>
                </div>
                <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
                  {pickerFiltered.length === 0 ? (
                    <div className="p-8 text-center space-y-3">
                      <p className="text-sm font-semibold text-slate-700">
                        No se encontró "{pickerSearch.trim()}" en el catálogo
                      </p>
                      <button
                        type="button"
                        onClick={() => openExtraModeInPicker(pickerSearch.trim())}
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#1D63D6] hover:bg-[#1552B8] text-white text-xs font-bold rounded-xl cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Agregar "{pickerSearch.trim() || 'nuevo'}" como artículo extra
                      </button>
                    </div>
                  ) : (
                    pickerFiltered.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleAddCatalogProduct(p)}
                        className="w-full px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 text-left cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#0F1E3A] truncate">
                            {p.nombre}
                          </p>
                          <p className="text-xs text-slate-500">
                            {p.categoriaNombre} · {p.calibre} · {p.medida} ·{' '}
                            {p.hasReferencePrice
                              ? `Ref. ${formatMXN(p.precioReferencia)}`
                              : 'Precio variable'}
                          </p>
                        </div>
                        <span className="px-3 py-1 bg-[#0A2558] text-white text-xs font-semibold rounded-lg shrink-0">
                          Agregar
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
