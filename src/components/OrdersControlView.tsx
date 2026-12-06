import React, { useMemo, useState } from 'react';
import {
  ClipboardList,
  Truck,
  UserCheck,
  Lock,
  History,
  X,
  Check,
  Search,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { formatMXN } from '../lib/firebase';
import {
  addInternalObservation,
  assignOrderLogistics,
  fetchOrderDetails,
  updateOrderStatus,
} from '../lib/firestoreService';
import {
  INTERNAL_OBSERVATION_TYPES,
  ORDER_STATUSES,
  type Employee,
  type InternalObservationRecord,
  type InternalObservationType,
  type MovementRecord,
  type OrderRecord,
  type OrderStatus,
  type Seller,
} from '../types/acero';

interface OrdersControlViewProps {
  user: User;
  operatorName: string;
  isAdmin: boolean;
  orders: OrderRecord[];
  sellers: Seller[];
  employees: Employee[];
  onRefreshData: () => Promise<void>;
}

export const OrdersControlView: React.FC<OrdersControlViewProps> = ({
  user,
  operatorName,
  isAdmin,
  orders,
  sellers,
  employees,
  onRefreshData,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [movements, setMovements] = useState<MovementRecord[]>([]);
  const [internalNotes, setInternalNotes] = useState<InternalObservationRecord[]>([]);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Editable assignment/logistics fields
  const [newStatus, setNewStatus] = useState<OrderStatus>('Pedido recibido');
  const [statusNote, setStatusNote] = useState('');
  const [vendedorNombre, setVendedorNombre] = useState('');
  const [surtidorId, setSurtidorId] = useState('');
  const [repartidorId, setRepartidorId] = useState('');
  const [fechaEntrega, setFechaEntrega] = useState('');
  const [horaEntrega, setHoraEntrega] = useState('');
  const [obsAlmacen, setObsAlmacen] = useState('');
  const [obsEntrega, setObsEntrega] = useState('');

  // Internal observation form
  const [intTipo, setIntTipo] = useState<InternalObservationType>('Incidencia');
  const [intMensaje, setIntMensaje] = useState('');

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'ALL' && o.estatus !== statusFilter) return false;
      if (!q) return true;
      return (
        o.folio.toLowerCase().includes(q) ||
        o.clienteNombre.toLowerCase().includes(q) ||
        o.vendedorNombre.toLowerCase().includes(q) ||
        (o.responsableSurtidoNombre || '').toLowerCase().includes(q)
      );
    });
  }, [orders, search, statusFilter]);

  const surtidores = useMemo(
    () => employees.filter((e) => e.activo && (e.rol === 'Surtidor' || e.rol === 'Almacen')),
    [employees]
  );
  const repartidores = useMemo(
    () => employees.filter((e) => e.activo && (e.rol === 'Repartidor' || e.rol === 'Almacen')),
    [employees]
  );

  const openManageOrder = async (order: OrderRecord) => {
    setSelectedOrder(order);
    setFeedback(null);
    setNewStatus(order.estatus);
    setStatusNote('');
    setVendedorNombre(order.vendedorNombre);
    setSurtidorId(order.responsableSurtidoId || '');
    setRepartidorId(order.responsableEntregaId || '');
    setFechaEntrega(order.fechaProgramadaEntrega || '');
    setHoraEntrega(order.horaEntrega || '');
    setObsAlmacen(order.observacionesAlmacen || '');
    setObsEntrega(order.observacionesEntrega || '');
    setIntMensaje('');

    setLoadingDetails(true);
    try {
      const details = await fetchOrderDetails(order.id, isAdmin);
      setMovements(details.movements);
      setInternalNotes(details.internalNotes);
    } finally {
      setLoadingDetails(false);
    }
  };

  const reloadSelectedDetails = async (orderId: string) => {
    const details = await fetchOrderDetails(orderId, isAdmin);
    setMovements(details.movements);
    setInternalNotes(details.internalNotes);
  };

  const handleStatusChange = async () => {
    if (!selectedOrder) return;
    setSaving(true);
    setFeedback(null);
    try {
      await updateOrderStatus(user, selectedOrder, newStatus, operatorName, statusNote);
      await onRefreshData();
      setSelectedOrder({ ...selectedOrder, estatus: newStatus });
      setStatusNote('');
      await reloadSelectedDetails(selectedOrder.id);
      setFeedback(`Estatus actualizado a "${newStatus}" con registro de fecha, hora y usuario.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'No se pudo cambiar el estatus.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveLogistics = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setSaving(true);
    setFeedback(null);
    try {
      const surtidor = employees.find((emp) => emp.id === surtidorId);
      const repartidor = employees.find((emp) => emp.id === repartidorId);
      const seller = sellers.find((s) => s.nombre === vendedorNombre);

      await assignOrderLogistics(
        user,
        selectedOrder,
        {
          vendedorId: seller?.id || selectedOrder.vendedorId || '',
          vendedorNombre,
          responsableSurtidoId: surtidor?.id || '',
          responsableSurtidoNombre: surtidor?.nombre || '',
          responsableEntregaId: repartidor?.id || '',
          responsableEntregaNombre: repartidor?.nombre || '',
          fechaProgramadaEntrega: fechaEntrega,
          horaEntrega,
          observacionesAlmacen: obsAlmacen,
          observacionesEntrega: obsEntrega,
        },
        operatorName
      );
      await onRefreshData();
      setSelectedOrder({
        ...selectedOrder,
        vendedorNombre,
        responsableSurtidoId: surtidor?.id || '',
        responsableSurtidoNombre: surtidor?.nombre || '',
        responsableEntregaId: repartidor?.id || '',
        responsableEntregaNombre: repartidor?.nombre || '',
        fechaProgramadaEntrega: fechaEntrega,
        horaEntrega,
        observacionesAlmacen: obsAlmacen,
        observacionesEntrega: obsEntrega,
      });
      await reloadSelectedDetails(selectedOrder.id);
      setFeedback('Responsables y programación de entrega guardados.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'No se pudo guardar la asignación.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddInternalNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder || !intMensaje.trim()) return;
    setSaving(true);
    setFeedback(null);
    try {
      await addInternalObservation(user, {
        orderId: selectedOrder.id,
        noteId: selectedOrder.noteId,
        folio: selectedOrder.folio,
        tipo: intTipo,
        mensaje: intMensaje,
        autorNombre: operatorName,
      });
      setIntMensaje('');
      await reloadSelectedDetails(selectedOrder.id);
      setFeedback('Observación interna privada registrada (oculta en PDF).');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'No se pudo registrar observación.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-2xl p-5">
        <h1 className="text-xl font-bold text-[#0A2558]">Control y Seguimiento de Pedidos</h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          Asigna responsables de surtido y entrega, programa fechas, cambia estatus y registra incidencias internas.
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por folio, cliente, vendedor o surtidor..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
        >
          <option value="ALL">Todos los estatus</option>
          {ORDER_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </div>

      {/* Orders Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        {filteredOrders.length === 0 ? (
          <div className="p-10 text-center">
            <ClipboardList className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">No hay pedidos para mostrar</p>
          </div>
        ) : (
          <>
            {/* Mobile Order Cards */}
            <div className="md:hidden divide-y divide-slate-200">
              {filteredOrders.map((ord) => (
                <div key={ord.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono-num text-sm font-bold text-[#0A2558]">
                        {ord.folio}
                      </span>
                      <span
                        className={`ml-2 text-xs font-bold ${
                          ord.estatus === 'Entregado'
                            ? 'text-emerald-700'
                            : ord.estatus === 'Cancelado'
                            ? 'text-red-700'
                            : 'text-[#1D63D6]'
                        }`}
                      >
                        {ord.estatus}
                      </span>
                      <p className="text-sm font-bold text-[#0F1E3A] mt-0.5">
                        {ord.clienteNombre}
                      </p>
                    </div>
                    <span className="font-mono-num text-sm font-extrabold text-[#0A2558]">
                      {formatMXN(ord.total)}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 text-xs text-slate-600">
                    <p>
                      <span className="text-slate-400">Vendedor:</span> {ord.vendedorNombre}
                    </p>
                    <p>
                      <span className="text-slate-400">Surtido:</span>{' '}
                      {ord.responsableSurtidoNombre || 'Sin asignar'}
                    </p>
                    <p>
                      <span className="text-slate-400">Entrega:</span>{' '}
                      {ord.responsableEntregaNombre || 'Sin asignar'}
                    </p>
                    <p className="font-mono-num">
                      <span className="text-slate-400">Fecha:</span>{' '}
                      {ord.fechaProgramadaEntrega
                        ? `${ord.fechaProgramadaEntrega} ${ord.horaEntrega || ''}`.trim()
                        : '—'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => openManageOrder(ord)}
                    className="w-full py-2 bg-[#0A2558] hover:bg-[#1D63D6] text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
                  >
                    Administrar Pedido
                  </button>
                </div>
              ))}
            </div>

            {/* Tablet & Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[960px]">
              <thead>
                <tr className="bg-[#0A2558] text-white text-xs font-bold">
                  <th className="py-3 px-3">Folio</th>
                  <th className="py-3 px-3">Cliente</th>
                  <th className="py-3 px-3">Estatus</th>
                  <th className="py-3 px-3">Vendedor</th>
                  <th className="py-3 px-3">Resp. Surtido</th>
                  <th className="py-3 px-3">Resp. Entrega</th>
                  <th className="py-3 px-3">Prog. Entrega</th>
                  <th className="py-3 px-3 text-right">Total</th>
                  <th className="py-3 px-3 text-right">Gestionar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {filteredOrders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3 font-mono-num font-bold text-[#0A2558]">
                      {ord.folio}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-[#0F1E3A]">
                      {ord.clienteNombre}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`text-xs font-bold ${
                          ord.estatus === 'Entregado'
                            ? 'text-emerald-700'
                            : ord.estatus === 'Cancelado'
                            ? 'text-red-700'
                            : 'text-[#1D63D6]'
                        }`}
                      >
                        {ord.estatus}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">{ord.vendedorNombre}</td>
                    <td className="py-2.5 px-3 text-slate-700">
                      {ord.responsableSurtidoNombre || 'Sin asignar'}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">
                      {ord.responsableEntregaNombre || 'Sin asignar'}
                    </td>
                    <td className="py-2.5 px-3 font-mono-num text-slate-600">
                      {ord.fechaProgramadaEntrega
                        ? `${ord.fechaProgramadaEntrega} ${ord.horaEntrega || ''}`.trim()
                        : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-num font-bold text-[#0A2558]">
                      {formatMXN(ord.total)}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => openManageOrder(ord)}
                        className="px-3 py-1.5 bg-[#0A2558] hover:bg-[#1D63D6] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Administrar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Order Management Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden shadow-xl">
            <div className="px-5 py-3.5 bg-[#0A2558] text-white flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold">
                  Pedido {selectedOrder.folio} — {selectedOrder.clienteNombre}
                </h3>
                <p className="text-xs text-blue-200">
                  Estatus actual: {selectedOrder.estatus} · Pago: {selectedOrder.estadoPago} · Saldo:{' '}
                  {formatMXN(selectedOrder.saldoPendiente)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {feedback && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
                  <Check className="w-4 h-4 shrink-0" />
                  <span>{feedback}</span>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Status Update */}
                <div className="border border-slate-200 rounded-xl p-4 space-y-3">
                  <h4 className="text-sm font-bold text-[#0A2558] flex items-center gap-2">
                    <Truck className="w-4 h-4" />
                    Cambiar Estatus del Pedido
                  </h4>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value as OrderStatus)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {ORDER_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={statusNote}
                    onChange={(e) => setStatusNote(e.target.value)}
                    placeholder="Comentario del cambio de estatus (opcional)"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleStatusChange}
                    className="w-full py-2.5 bg-[#0A2558] hover:bg-[#0D3475] text-white text-xs font-bold rounded-lg cursor-pointer disabled:opacity-50"
                  >
                    Guardar Estatus
                  </button>
                </div>

                {/* Responsible & Schedule Assignment */}
                <form
                  onSubmit={handleSaveLogistics}
                  className="border border-slate-200 rounded-xl p-4 space-y-3"
                >
                  <h4 className="text-sm font-bold text-[#0A2558] flex items-center gap-2">
                    <UserCheck className="w-4 h-4" />
                    Responsables y Entrega
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Vendedor responsable
                      </label>
                      <input
                        type="text"
                        value={vendedorNombre}
                        onChange={(e) => setVendedorNombre(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Encargado de surtir
                      </label>
                      <select
                        value={surtidorId}
                        onChange={(e) => setSurtidorId(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="">-- Sin asignar --</option>
                        {surtidores.map((emp) => (
                          <option key={emp.id} value={emp.id}>
                            {emp.nombre} ({emp.rol})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Encargado de entregar
                      </label>
                      <select
                        value={repartidorId}
                        onChange={(e) => setRepartidorId(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="">-- Sin asignar --</option>
                        {repartidores.map((emp) => (
                          <option key={emp.id} value={emp.id}>
                            {emp.nombre} ({emp.rol})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Fecha entrega
                        </label>
                        <input
                          type="date"
                          value={fechaEntrega}
                          onChange={(e) => setFechaEntrega(e.target.value)}
                          className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Hora
                        </label>
                        <input
                          type="time"
                          value={horaEntrega}
                          onChange={(e) => setHoraEntrega(e.target.value)}
                          className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-lg"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Observaciones para almacén
                    </label>
                    <input
                      type="text"
                      value={obsAlmacen}
                      onChange={(e) => setObsAlmacen(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Observaciones de entrega
                    </label>
                    <input
                      type="text"
                      value={obsEntrega}
                      onChange={(e) => setObsEntrega(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full py-2.5 bg-[#1D63D6] hover:bg-[#1552B8] text-white text-xs font-bold rounded-lg cursor-pointer disabled:opacity-50"
                  >
                    Guardar Asignación y Logística
                  </button>
                </form>
              </div>

              {/* Private Admin Observations & Movement History */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {isAdmin && (
                  <div className="border border-amber-200 bg-amber-50/30 rounded-xl p-4 space-y-3">
                    <h4 className="text-sm font-bold text-[#0A2558] flex items-center gap-2">
                      <Lock className="w-4 h-4 text-amber-600" />
                      Observaciones Internas Privadas (Ocultas en PDF)
                    </h4>
                    <form onSubmit={handleAddInternalNote} className="space-y-2">
                      <select
                        value={intTipo}
                        onChange={(e) => setIntTipo(e.target.value as InternalObservationType)}
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                      >
                        {INTERNAL_OBSERVATION_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                      <textarea
                        rows={2}
                        value={intMensaje}
                        onChange={(e) => setIntMensaje(e.target.value)}
                        placeholder="Registrar incidencia, material faltante, cambio o problema de entrega..."
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                      />
                      <button
                        type="submit"
                        disabled={saving || !intMensaje.trim()}
                        className="px-3.5 py-2 bg-[#0A2558] text-white text-xs font-bold rounded-lg cursor-pointer disabled:opacity-50"
                      >
                        Guardar Observación Interna
                      </button>
                    </form>

                    <div className="divide-y divide-amber-200/70 max-h-40 overflow-y-auto text-xs">
                      {internalNotes.map((note) => (
                        <div key={note.id} className="py-2">
                          <p className="font-bold text-[#0A2558]">{note.tipo}</p>
                          <p className="text-slate-700">{note.mensaje}</p>
                          <p className="text-[11px] text-slate-500">Por {note.autorNombre}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="border border-slate-200 rounded-xl p-4 space-y-3">
                  <h4 className="text-sm font-bold text-[#0A2558] flex items-center gap-2">
                    <History className="w-4 h-4" />
                    Bitácora de Movimientos
                  </h4>
                  {loadingDetails ? (
                    <p className="text-xs text-slate-500">Cargando movimientos...</p>
                  ) : (
                    <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto text-xs">
                      {movements.map((m) => (
                        <div key={m.id} className="py-2">
                          <p className="font-semibold text-[#0F1E3A]">{m.descripcion}</p>
                          <p className="text-[11px] text-slate-500">
                            {m.tipo} · Usuario: {m.usuarioNombre} ({m.usuarioEmail})
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
