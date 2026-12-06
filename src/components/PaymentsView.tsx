import React, { useMemo, useState } from 'react';
import { CreditCard, Plus, Search, X, Check } from 'lucide-react';
import type { User } from 'firebase/auth';
import { formatMXN, formatTodayISO } from '../lib/firebase';
import {
  fetchOrderDetails,
  markOrderCreditPending,
  registerOrderPayment,
} from '../lib/firestoreService';
import {
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  type OrderRecord,
  type PaymentMethod,
  type PaymentRecord,
} from '../types/acero';

interface PaymentsViewProps {
  user: User;
  operatorName: string;
  isAdmin: boolean;
  orders: OrderRecord[];
  onRefreshData: () => Promise<void>;
}

export const PaymentsView: React.FC<PaymentsViewProps> = ({
  user,
  operatorName,
  isAdmin,
  orders,
  onRefreshData,
}) => {
  const [search, setSearch] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('ALL');
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [loadingList, setLoadingList] = useState(false);

  const [monto, setMonto] = useState('');
  const [metodoPago, setMetodoPago] = useState<PaymentMethod>('Transferencia');
  const [fechaPago, setFechaPago] = useState(formatTodayISO());
  const [referencia, setReferencia] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [obsCobranza, setObsCobranza] = useState('');
  const [marcarComoCredito, setMarcarComoCredito] = useState(false);

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (o.estatus === 'Cancelado') return false;
      if (paymentFilter !== 'ALL' && o.estadoPago !== paymentFilter) return false;
      if (!q) return true;
      return (
        o.folio.toLowerCase().includes(q) ||
        o.clienteNombre.toLowerCase().includes(q) ||
        o.vendedorNombre.toLowerCase().includes(q)
      );
    });
  }, [orders, search, paymentFilter]);

  const summary = useMemo(() => {
    const active = orders.filter((o) => o.estatus !== 'Cancelado');
    return {
      totalVendido: active.reduce((s, o) => s + (o.total || 0), 0),
      totalPagado: active.reduce((s, o) => s + (o.totalPagado || 0), 0),
      totalPendiente: active.reduce((s, o) => s + (o.saldoPendiente || 0), 0),
    };
  }, [orders]);

  const openPaymentModal = async (order: OrderRecord) => {
    setSelectedOrder(order);
    setFeedback(null);
    setErrorMsg(null);
    setMonto('');
    setMetodoPago('Transferencia');
    setFechaPago(formatTodayISO());
    setReferencia('');
    setObservaciones('');
    setObsCobranza(order.observacionesCobranza || '');
    setMarcarComoCredito(order.estadoPago === 'Crédito pendiente');

    setLoadingList(true);
    try {
      const details = await fetchOrderDetails(order.id, isAdmin);
      setPayments(details.payments);
    } finally {
      setLoadingList(false);
    }
  };

  const handleRegisterPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setErrorMsg(null);
    setFeedback(null);

    const parsedAmount = Number(monto);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setErrorMsg('Ingresa un monto de pago válido mayor a $0.00 MXN.');
      return;
    }

    setSaving(true);
    try {
      const result = await registerOrderPayment(
        user,
        selectedOrder,
        {
          monto: parsedAmount,
          metodoPago,
          fechaPago,
          referencia,
          observaciones,
          observacionesCobranza: obsCobranza,
          marcarComoCredito,
        },
        operatorName
      );
      await onRefreshData();
      setSelectedOrder({
        ...selectedOrder,
        totalPagado: result.totalPagado,
        saldoPendiente: result.saldoPendiente,
        estadoPago: result.estadoPago,
        observacionesCobranza: obsCobranza,
      });
      const details = await fetchOrderDetails(selectedOrder.id, isAdmin);
      setPayments(details.payments);
      setMonto('');
      setReferencia('');
      setObservaciones('');
      setFeedback(
        `Pago registrado. Estado actual: ${result.estadoPago} · Saldo pendiente: ${formatMXN(
          result.saldoPendiente
        )}.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo registrar el pago.');
    } finally {
      setSaving(false);
    }
  };

  const handleMarkCredit = async () => {
    if (!selectedOrder) return;
    setErrorMsg(null);
    setSaving(true);
    try {
      await markOrderCreditPending(user, selectedOrder, obsCobranza, operatorName);
      await onRefreshData();
      setSelectedOrder({
        ...selectedOrder,
        estadoPago: 'Crédito pendiente',
        observacionesCobranza: obsCobranza,
      });
      setFeedback('Pedido marcado como Crédito pendiente.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo actualizar estado de crédito.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#0A2558]">Control de Pagos y Anticipos</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Registra múltiples pagos o anticipos por pedido. El saldo pendiente se calcula automáticamente y nunca se marca como Pagado con saldo restante.
          </p>
        </div>

        <div className="flex flex-wrap gap-3 text-xs">
          <div className="px-3.5 py-2 rounded-xl bg-[#F8FAFD] border border-slate-200">
            <span className="text-slate-500">Pagado: </span>
            <strong className="font-mono-num text-emerald-700">
              {formatMXN(summary.totalPagado)}
            </strong>
          </div>
          <div className="px-3.5 py-2 rounded-xl bg-[#F8FAFD] border border-slate-200">
            <span className="text-slate-500">Por cobrar: </span>
            <strong className="font-mono-num text-amber-700">
              {formatMXN(summary.totalPendiente)}
            </strong>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por folio o cliente..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
        </div>
        <select
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value)}
          className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
        >
          <option value="ALL">Todos los estados de pago</option>
          {PAYMENT_STATUSES.map((ps) => (
            <option key={ps} value={ps}>
              {ps}
            </option>
          ))}
        </select>
      </div>

      {/* Payments Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        {filteredOrders.length === 0 ? (
          <div className="p-10 text-center">
            <CreditCard className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">No hay pedidos en cobranza</p>
          </div>
        ) : (
          <>
            {/* Mobile Payment Cards */}
            <div className="md:hidden divide-y divide-slate-200">
              {filteredOrders.map((ord) => (
                <div key={ord.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono-num text-sm font-bold text-[#0A2558]">
                        {ord.folio}
                      </span>
                      <span className="ml-2 font-mono-num text-[11px] text-slate-500">
                        {ord.fecha}
                      </span>
                      <p className="text-sm font-bold text-[#0F1E3A] mt-0.5">
                        {ord.clienteNombre}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-bold ${
                        ord.estadoPago === 'Pagado'
                          ? 'text-emerald-700'
                          : ord.estadoPago === 'No pagado'
                          ? 'text-red-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {ord.estadoPago}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-xs bg-[#F8FAFD] border border-slate-200 rounded-lg p-2.5">
                    <div>
                      <p className="text-[11px] text-slate-500">Total</p>
                      <p className="font-mono-num font-bold text-[#0F1E3A]">
                        {formatMXN(ord.total)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">Pagado</p>
                      <p className="font-mono-num font-bold text-emerald-700">
                        {formatMXN(ord.totalPagado)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">Saldo</p>
                      <p className="font-mono-num font-bold text-[#0A2558]">
                        {formatMXN(ord.saldoPendiente)}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openPaymentModal(ord)}
                    className="w-full py-2 bg-[#0A2558] hover:bg-[#1D63D6] text-white text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Registrar Pago
                  </button>
                </div>
              ))}
            </div>

            {/* Tablet & Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[860px]">
              <thead>
                <tr className="bg-[#0A2558] text-white text-xs font-bold">
                  <th className="py-3 px-3">Folio</th>
                  <th className="py-3 px-3">Fecha</th>
                  <th className="py-3 px-3">Cliente</th>
                  <th className="py-3 px-3">Estado de pago</th>
                  <th className="py-3 px-3 text-right">Total</th>
                  <th className="py-3 px-3 text-right">Pagado</th>
                  <th className="py-3 px-3 text-right">Saldo Pendiente</th>
                  <th className="py-3 px-3 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {filteredOrders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3 font-mono-num font-bold text-[#0A2558]">
                      {ord.folio}
                    </td>
                    <td className="py-2.5 px-3 font-mono-num text-slate-600">{ord.fecha}</td>
                    <td className="py-2.5 px-3 font-semibold text-[#0F1E3A]">
                      {ord.clienteNombre}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`text-xs font-bold ${
                          ord.estadoPago === 'Pagado'
                            ? 'text-emerald-700'
                            : ord.estadoPago === 'No pagado'
                            ? 'text-red-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {ord.estadoPago}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-num font-semibold">
                      {formatMXN(ord.total)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-num font-semibold text-emerald-700">
                      {formatMXN(ord.totalPagado)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-num font-bold text-[#0A2558]">
                      {formatMXN(ord.saldoPendiente)}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => openPaymentModal(ord)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0A2558] hover:bg-[#1D63D6] text-white text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Registrar Pago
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

      {/* Register Payment Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden shadow-xl">
            <div className="px-5 py-3.5 bg-[#0A2558] text-white flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold">
                  Pagos del Pedido {selectedOrder.folio} — {selectedOrder.clienteNombre}
                </h3>
                <p className="text-xs text-blue-200 font-mono-num">
                  Total: {formatMXN(selectedOrder.total)} · Pagado:{' '}
                  {formatMXN(selectedOrder.totalPagado)} · Saldo:{' '}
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
              {errorMsg && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {errorMsg}
                </div>
              )}
              {feedback && (
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
                  <Check className="w-4 h-4 shrink-0" />
                  <span>{feedback}</span>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <form
                  onSubmit={handleRegisterPayment}
                  className="border border-slate-200 rounded-xl p-4 space-y-3"
                >
                  <h4 className="text-sm font-bold text-[#0A2558]">Registrar Abono / Anticipo</h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Monto (MXN) *
                      </label>
                      <input
                        type="number"
                        min={0.01}
                        step="0.01"
                        required
                        value={monto}
                        onChange={(e) => setMonto(e.target.value)}
                        placeholder={String(selectedOrder.saldoPendiente)}
                        className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Método de pago
                      </label>
                      <select
                        value={metodoPago}
                        onChange={(e) => setMetodoPago(e.target.value as PaymentMethod)}
                        className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                      >
                        {PAYMENT_METHODS.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Fecha de pago
                      </label>
                      <input
                        type="date"
                        value={fechaPago}
                        onChange={(e) => setFechaPago(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Referencia / Folio banco
                      </label>
                      <input
                        type="text"
                        value={referencia}
                        onChange={(e) => setReferencia(e.target.value)}
                        placeholder="Opcional"
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Observaciones del pago
                    </label>
                    <input
                      type="text"
                      value={observaciones}
                      onChange={(e) => setObservaciones(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Observaciones de cobranza del pedido
                    </label>
                    <input
                      type="text"
                      value={obsCobranza}
                      onChange={(e) => setObsCobranza(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                    />
                  </div>

                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={marcarComoCredito}
                      onChange={(e) => setMarcarComoCredito(e.target.checked)}
                    />
                    Si queda saldo, marcar como Crédito pendiente
                  </label>

                  <div className="flex flex-col gap-2 pt-1">
                    <button
                      type="submit"
                      disabled={saving}
                      className="w-full py-2.5 bg-[#0A2558] hover:bg-[#0D3475] text-white text-xs font-bold rounded-lg cursor-pointer disabled:opacity-50"
                    >
                      {saving ? 'Guardando pago...' : 'Confirmar y Registrar Pago'}
                    </button>
                    {selectedOrder.saldoPendiente > 0.01 && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={handleMarkCredit}
                        className="w-full py-2 border border-amber-300 text-amber-800 hover:bg-amber-50 text-xs font-semibold rounded-lg cursor-pointer"
                      >
                        Marcar como Crédito pendiente sin abono
                      </button>
                    )}
                  </div>
                </form>

                {/* Payment History */}
                <div className="border border-slate-200 rounded-xl p-4 space-y-3">
                  <h4 className="text-sm font-bold text-[#0A2558]">
                    Historial de Pagos ({payments.length})
                  </h4>
                  {loadingList ? (
                    <p className="text-xs text-slate-500">Cargando pagos...</p>
                  ) : payments.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      Este pedido aún no tiene pagos ni anticipos registrados.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto text-xs">
                      {payments.map((p) => (
                        <div key={p.id} className="py-2.5 space-y-0.5">
                          <div className="flex justify-between font-bold text-[#0F1E3A]">
                            <span>
                              {p.fechaPago} · {p.metodoPago}
                            </span>
                            <span className="font-mono-num text-emerald-700">
                              {formatMXN(p.monto)}
                            </span>
                          </div>
                          {p.referencia && (
                            <p className="text-slate-600">Ref: {p.referencia}</p>
                          )}
                          {p.observaciones && (
                            <p className="text-slate-500">{p.observaciones}</p>
                          )}
                          <p className="text-[11px] text-slate-400">
                            Registrado por: {p.registradoPor}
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
