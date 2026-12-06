import React, { useMemo, useState } from 'react';
import {
  Search,
  Eye,
  Download,
  Printer,
  Copy,
  X,
  History,
  CreditCard,
  FileText,
} from 'lucide-react';
import { formatMXN } from '../lib/firebase';
import { fetchNoteItems, fetchOrderDetails } from '../lib/firestoreService';
import { downloadSalesNotePdf } from '../lib/pdfGenerator';
import {
  ORDER_STATUSES,
  PAYMENT_STATUSES,
  type BusinessSettings,
  type Employee,
  type MovementRecord,
  type NoteItem,
  type OrderRecord,
  type PaymentRecord,
  type SalesNote,
  type Seller,
} from '../types/acero';

interface HistoryViewProps {
  notes: SalesNote[];
  orders: OrderRecord[];
  sellers: Seller[];
  employees: Employee[];
  settings: BusinessSettings | null;
  isAdmin: boolean;
  onOpenPdfPreview: (note: SalesNote, items: NoteItem[]) => void;
  onDuplicateNote: (note: SalesNote, items: NoteItem[]) => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  notes,
  orders,
  sellers,
  employees,
  settings,
  isAdmin,
  onOpenPdfPreview,
  onDuplicateNote,
}) => {
  const [searchText, setSearchText] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [filterSeller, setFilterSeller] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [filterSurtidor, setFilterSurtidor] = useState('ALL');
  const [filterPayment, setFilterPayment] = useState('ALL');

  const [detailLoading, setDetailLoading] = useState(false);
  const [detailData, setDetailData] = useState<{
    note: SalesNote;
    order?: OrderRecord;
    items: NoteItem[];
    payments: PaymentRecord[];
    movements: MovementRecord[];
  } | null>(null);

  const orderByNoteId = useMemo(() => {
    const map = new Map<string, OrderRecord>();
    orders.forEach((o) => map.set(o.noteId, o));
    return map;
  }, [orders]);

  const sellerNames = useMemo(() => {
    const set = new Set<string>();
    sellers.forEach((s) => set.add(s.nombre));
    notes.forEach((n) => {
      if (n.vendedorNombre) set.add(n.vendedorNombre);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [sellers, notes]);

  const surtidorNames = useMemo(() => {
    const set = new Set<string>();
    employees.forEach((e) => set.add(e.nombre));
    orders.forEach((o) => {
      if (o.responsableSurtidoNombre) set.add(o.responsableSurtidoNombre);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [employees, orders]);

  const filteredNotes = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return notes.filter((n) => {
      const ord = orderByNoteId.get(n.id);
      if (q) {
        const hit =
          n.folio.toLowerCase().includes(q) ||
          n.clienteNombre.toLowerCase().includes(q) ||
          n.vendedorNombre.toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (filterDate && n.fecha !== filterDate) return false;
      if (filterSeller !== 'ALL' && n.vendedorNombre !== filterSeller) return false;
      if (filterStatus !== 'ALL' && ord?.estatus !== filterStatus) return false;
      if (filterSurtidor !== 'ALL' && ord?.responsableSurtidoNombre !== filterSurtidor) {
        return false;
      }
      if (filterPayment !== 'ALL' && ord?.estadoPago !== filterPayment) return false;
      return true;
    });
  }, [
    notes,
    orderByNoteId,
    searchText,
    filterDate,
    filterSeller,
    filterStatus,
    filterSurtidor,
    filterPayment,
  ]);

  const openNoteDetail = async (note: SalesNote) => {
    setDetailLoading(true);
    const ord = orderByNoteId.get(note.id);
    setDetailData({ note, order: ord, items: [], payments: [], movements: [] });
    try {
      const items = await fetchNoteItems(note.id);
      const details = ord
        ? await fetchOrderDetails(ord.id, isAdmin)
        : { payments: [], movements: [], internalNotes: [] };
      setDetailData({
        note,
        order: ord,
        items,
        payments: details.payments,
        movements: details.movements,
      });
    } finally {
      setDetailLoading(false);
    }
  };

  const handleQuickPdf = async (note: SalesNote, mode: 'download' | 'preview') => {
    const items = await fetchNoteItems(note.id);
    if (mode === 'download') {
      await downloadSalesNotePdf(note, items, settings);
    } else {
      onOpenPdfPreview(note, items);
    }
  };

  const handleDuplicate = async (note: SalesNote) => {
    const items = await fetchNoteItems(note.id);
    onDuplicateNote(note, items);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-2xl p-5">
        <h1 className="text-xl font-bold text-[#0A2558]">Historial de Notas</h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          Consulta notas históricas conservando sus precios originales, descarga nuevamente el PDF, duplica pedidos o revisa pagos y movimientos.
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-2.5">
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Buscar por Folio o Cliente..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
          </div>

          <input
            type="date"
            value={filterDate}
            onChange={(e) => setFilterDate(e.target.value)}
            aria-label="Filtrar por fecha"
            className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
          />

          <select
            value={filterSeller}
            onChange={(e) => setFilterSeller(e.target.value)}
            className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="ALL">Vendedor (Todos)</option>
            {sellerNames.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="ALL">Estatus (Todos)</option>
            {ORDER_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            value={filterPayment}
            onChange={(e) => setFilterPayment(e.target.value)}
            className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="ALL">Pago (Todos)</option>
            {PAYMENT_STATUSES.map((ps) => (
              <option key={ps} value={ps}>
                {ps}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <select
              value={filterSurtidor}
              onChange={(e) => setFilterSurtidor(e.target.value)}
              className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="ALL">Responsable de surtir (Todos)</option>
              {surtidorNames.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>

            {(searchText ||
              filterDate ||
              filterSeller !== 'ALL' ||
              filterStatus !== 'ALL' ||
              filterSurtidor !== 'ALL' ||
              filterPayment !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setSearchText('');
                  setFilterDate('');
                  setFilterSeller('ALL');
                  setFilterStatus('ALL');
                  setFilterSurtidor('ALL');
                  setFilterPayment('ALL');
                }}
                className="text-xs font-semibold text-[#1D63D6] hover:underline cursor-pointer"
              >
                Limpiar filtros
              </button>
            )}
          </div>

          <span className="text-xs text-slate-500 font-mono-num">
            {filteredNotes.length} notas encontradas
          </span>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        {filteredNotes.length === 0 ? (
          <div className="p-10 text-center">
            <FileText className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">No hay notas registradas con estos filtros</p>
          </div>
        ) : (
          <>
            {/* Mobile Notes Cards */}
            <div className="md:hidden divide-y divide-slate-200">
              {filteredNotes.map((note) => {
                const ord = orderByNoteId.get(note.id);
                return (
                  <div key={note.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono-num text-sm font-bold text-[#0A2558]">
                          {note.folio}
                        </span>
                        <span className="ml-2 text-[11px] font-mono-num text-slate-500">
                          {note.fecha}
                        </span>
                        <p className="text-sm font-bold text-[#0F1E3A] mt-0.5">
                          {note.clienteNombre}
                        </p>
                      </div>
                      <span className="font-mono-num text-sm font-extrabold text-[#0A2558]">
                        {formatMXN(note.total)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                      <span>{note.modalidad}</span>
                      <span>·</span>
                      <span>Vendedor: {note.vendedorNombre}</span>
                      <span>·</span>
                      <span className="font-medium text-[#0A2558]">
                        {ord?.estatus || 'Registrada'}
                      </span>
                      <span>·</span>
                      <span
                        className={`font-semibold ${
                          ord?.estadoPago === 'Pagado'
                            ? 'text-emerald-700'
                            : ord?.estadoPago === 'No pagado'
                            ? 'text-slate-600'
                            : 'text-amber-700'
                        }`}
                      >
                        {ord?.estadoPago || 'No pagado'}
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => openNoteDetail(note)}
                        className="py-2 px-2 rounded-lg border border-slate-200 text-xs font-semibold text-[#0A2558] flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Ver
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickPdf(note, 'download')}
                        className="py-2 px-2 rounded-lg border border-slate-200 text-xs font-semibold text-[#1D63D6] flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickPdf(note, 'preview')}
                        className="py-2 px-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Imprimir
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicate(note)}
                        className="py-2 px-2 rounded-lg border border-slate-200 text-xs font-semibold text-emerald-700 flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        Duplicar
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Tablet & Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[920px]">
              <thead>
                <tr className="bg-[#0A2558] text-white text-xs font-bold">
                  <th className="py-3 px-3">Folio</th>
                  <th className="py-3 px-3">Fecha</th>
                  <th className="py-3 px-3">Modalidad</th>
                  <th className="py-3 px-3">Cliente</th>
                  <th className="py-3 px-3">Vendedor</th>
                  <th className="py-3 px-3">Estatus</th>
                  <th className="py-3 px-3">Pago</th>
                  <th className="py-3 px-3 text-right">Total MXN</th>
                  <th className="py-3 px-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {filteredNotes.map((note) => {
                  const ord = orderByNoteId.get(note.id);
                  return (
                    <tr key={note.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-mono-num font-bold text-[#0A2558]">
                        {note.folio}
                      </td>
                      <td className="py-2.5 px-3 font-mono-num text-slate-600">{note.fecha}</td>
                      <td className="py-2.5 px-3 text-slate-700">{note.modalidad}</td>
                      <td className="py-2.5 px-3 font-semibold text-[#0F1E3A]">
                        {note.clienteNombre}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">{note.vendedorNombre}</td>
                      <td className="py-2.5 px-3 font-medium text-[#0A2558]">
                        {ord?.estatus || 'Registrada'}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`text-xs font-semibold ${
                            ord?.estadoPago === 'Pagado'
                              ? 'text-emerald-700'
                              : ord?.estadoPago === 'No pagado'
                              ? 'text-slate-600'
                              : 'text-amber-700'
                          }`}
                        >
                          {ord?.estadoPago || 'No pagado'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num font-bold text-[#0A2558]">
                        {formatMXN(note.total)}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openNoteDetail(note)}
                            className="p-1.5 rounded-lg hover:bg-slate-100 text-[#0A2558] cursor-pointer"
                            title="Abrir detalle, movimientos y pagos"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleQuickPdf(note, 'download')}
                            className="p-1.5 rounded-lg hover:bg-slate-100 text-[#1D63D6] cursor-pointer"
                            title="Descargar PDF nuevamente"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleQuickPdf(note, 'preview')}
                            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-700 cursor-pointer"
                            title="Imprimir / Vista previa PDF"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDuplicate(note)}
                            className="p-1.5 rounded-lg hover:bg-slate-100 text-emerald-700 cursor-pointer"
                            title="Duplicar pedido en Nueva Nota"
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Note Historical Detail Modal */}
      {detailData && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden shadow-xl">
            <div className="px-5 py-3.5 bg-[#0A2558] text-white flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold">
                  {detailData.note.modalidad} {detailData.note.folio} — {detailData.note.clienteNombre}
                </h3>
                <p className="text-xs text-blue-200">
                  Fecha: {detailData.note.fecha} · Vendedor: {detailData.note.vendedorNombre} · Precios históricos inalterables
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailData(null)}
                className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {detailLoading ? (
                <p className="text-sm text-slate-500">Cargando detalle de la nota...</p>
              ) : (
                <>
                  {/* Original Items Table */}
                  <div className="border border-slate-200 rounded-xl overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs sm:text-sm min-w-[560px]">
                      <thead>
                        <tr className="bg-[#EEF3FA] text-[#0A2558] font-bold">
                          <th className="py-2 px-3 text-center">Cant.</th>
                          <th className="py-2 px-3">Producto</th>
                          <th className="py-2 px-3">Calibre</th>
                          <th className="py-2 px-3">Medida</th>
                          <th className="py-2 px-3 text-right">P. Unitario</th>
                          <th className="py-2 px-3 text-right">Subtotal</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {detailData.items.map((it) => (
                          <tr key={it.id}>
                            <td className="py-2 px-3 text-center font-mono-num font-bold">
                              {it.cantidad}
                            </td>
                            <td className="py-2 px-3">{it.productoNombre}</td>
                            <td className="py-2 px-3 text-slate-600">{it.calibre}</td>
                            <td className="py-2 px-3 text-slate-600">{it.medida}</td>
                            <td className="py-2 px-3 text-right font-mono-num">
                              {formatMXN(it.precioUnitario)}
                            </td>
                            <td className="py-2 px-3 text-right font-mono-num font-bold text-[#0A2558]">
                              {formatMXN(it.subtotal)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Totals + Payments + Movements */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="border border-slate-200 rounded-xl p-4 space-y-2">
                      <div className="flex items-center gap-2 text-xs font-bold text-[#0A2558]">
                        <CreditCard className="w-4 h-4" />
                        Pagos registrados ({detailData.payments.length})
                      </div>
                      {detailData.order && (
                        <p className="text-xs text-slate-600 font-mono-num">
                          Total: {formatMXN(detailData.order.total)} · Pagado:{' '}
                          {formatMXN(detailData.order.totalPagado)} · Saldo:{' '}
                          {formatMXN(detailData.order.saldoPendiente)}
                        </p>
                      )}
                      {detailData.payments.length === 0 ? (
                        <p className="text-xs text-slate-500">Sin pagos registrados aún.</p>
                      ) : (
                        <ul className="divide-y divide-slate-100 text-xs">
                          {detailData.payments.map((p) => (
                            <li key={p.id} className="py-1.5 flex justify-between gap-2">
                              <span>
                                {p.fechaPago} · {p.metodoPago} {p.referencia ? `(${p.referencia})` : ''}
                              </span>
                              <span className="font-mono-num font-bold text-emerald-700">
                                {formatMXN(p.monto)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="border border-slate-200 rounded-xl p-4 space-y-2">
                      <div className="flex items-center gap-2 text-xs font-bold text-[#0A2558]">
                        <History className="w-4 h-4" />
                        Historial de movimientos ({detailData.movements.length})
                      </div>
                      {detailData.movements.length === 0 ? (
                        <p className="text-xs text-slate-500">Sin movimientos adicionales.</p>
                      ) : (
                        <ul className="divide-y divide-slate-100 text-xs max-h-48 overflow-y-auto">
                          {detailData.movements.map((m) => (
                            <li key={m.id} className="py-1.5">
                              <p className="font-semibold text-[#0F1E3A]">{m.descripcion}</p>
                              <p className="text-[11px] text-slate-500">
                                {m.tipo} · {m.usuarioNombre}
                              </p>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  onDuplicateNote(detailData.note, detailData.items);
                  setDetailData(null);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold rounded-lg cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                Duplicar Pedido
              </button>
              <button
                type="button"
                onClick={() => downloadSalesNotePdf(detailData.note, detailData.items, settings)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0A2558] hover:bg-[#0D3475] text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Descargar PDF
              </button>
              <button
                type="button"
                onClick={() => onOpenPdfPreview(detailData.note, detailData.items)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#1D63D6] hover:bg-[#1552B8] text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Imprimir / Ver PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
