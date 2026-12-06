import React, { useMemo, useState } from 'react';
import { BarChart3, Download } from 'lucide-react';
import { formatMXN } from '../lib/firebase';
import type { OrderRecord, SalesNote } from '../types/acero';

interface ReportsViewProps {
  notes: SalesNote[];
  orders: OrderRecord[];
}

export const ReportsView: React.FC<ReportsViewProps> = ({ notes, orders }) => {
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (dateFrom && o.fecha < dateFrom) return false;
      if (dateTo && o.fecha > dateTo) return false;
      return true;
    });
  }, [orders, dateFrom, dateTo]);

  const bySeller = useMemo(() => {
    const map = new Map<string, { count: number; total: number; pagado: number; saldo: number }>();
    for (const o of filteredOrders) {
      if (o.estatus === 'Cancelado') continue;
      const key = o.vendedorNombre || 'Sin vendedor';
      const cur = map.get(key) || { count: 0, total: 0, pagado: 0, saldo: 0 };
      cur.count += 1;
      cur.total += o.total || 0;
      cur.pagado += o.totalPagado || 0;
      cur.saldo += o.saldoPendiente || 0;
      map.set(key, cur);
    }
    return Array.from(map.entries()).sort((a, b) => b[1].total - a[1].total);
  }, [filteredOrders]);

  const byStatus = useMemo(() => {
    const map = new Map<string, { count: number; total: number }>();
    for (const o of filteredOrders) {
      const cur = map.get(o.estatus) || { count: 0, total: 0 };
      cur.count += 1;
      cur.total += o.total || 0;
      map.set(o.estatus, cur);
    }
    return Array.from(map.entries());
  }, [filteredOrders]);

  const exportCsv = () => {
    const headers = [
      'Folio',
      'Fecha',
      'Modalidad',
      'Cliente',
      'Vendedor',
      'Estatus',
      'EstadoPago',
      'TotalMXN',
      'PagadoMXN',
      'SaldoMXN',
    ];
    const rows = filteredOrders.map((o) => [
      o.folio,
      o.fecha,
      o.modalidad,
      `"${(o.clienteNombre || '').replace(/"/g, '""')}"`,
      `"${(o.vendedorNombre || '').replace(/"/g, '""')}"`,
      o.estatus,
      o.estadoPago,
      o.total.toFixed(2),
      o.totalPagado.toFixed(2),
      o.saldoPendiente.toFixed(2),
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ACERO_VENTAS_Reporte_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#0A2558]">Reportes Comerciales y Cobranza</h1>
          <p className="text-xs text-slate-500">
            Resumen real basado en {notes.length} notas y {orders.length} pedidos almacenados en Firestore.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
          />
          <button
            type="button"
            onClick={exportCsv}
            disabled={filteredOrders.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0A2558] hover:bg-[#0D3475] text-white text-xs font-bold rounded-xl cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            Exportar CSV
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Sales by Seller */}
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-4 py-3 bg-[#0A2558] text-white text-sm font-bold flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#38BDF8]" />
            Ventas por Vendedor
          </div>
          {bySeller.length === 0 ? (
            <p className="p-6 text-xs text-slate-500 text-center">Sin operaciones en el rango seleccionado.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm min-w-[460px]">
                <thead>
                  <tr className="bg-[#EEF3FA] text-[#0A2558] font-bold">
                    <th className="py-2.5 px-3">Vendedor</th>
                    <th className="py-2.5 px-3 text-center">Notas</th>
                    <th className="py-2.5 px-3 text-right">Total</th>
                    <th className="py-2.5 px-3 text-right">Pagado</th>
                    <th className="py-2.5 px-3 text-right">Saldo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {bySeller.map(([name, st]) => (
                    <tr key={name}>
                      <td className="py-2.5 px-3 font-semibold text-[#0F1E3A]">{name}</td>
                      <td className="py-2.5 px-3 text-center font-mono-num">{st.count}</td>
                      <td className="py-2.5 px-3 text-right font-mono-num font-bold text-[#0A2558]">
                        {formatMXN(st.total)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num text-emerald-700">
                        {formatMXN(st.pagado)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num text-amber-700">
                        {formatMXN(st.saldo)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Orders by Status */}
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-4 py-3 bg-[#0A2558] text-white text-sm font-bold">
            Distribución por Estatus de Pedido
          </div>
          {byStatus.length === 0 ? (
            <p className="p-6 text-xs text-slate-500 text-center">Sin pedidos en el rango seleccionado.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm min-w-[340px]">
                <thead>
                  <tr className="bg-[#EEF3FA] text-[#0A2558] font-bold">
                    <th className="py-2.5 px-3">Estatus</th>
                    <th className="py-2.5 px-3 text-center">Cantidad</th>
                    <th className="py-2.5 px-3 text-right">Monto Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {byStatus.map(([status, st]) => (
                    <tr key={status}>
                      <td className="py-2.5 px-3 font-semibold text-[#0F1E3A]">{status}</td>
                      <td className="py-2.5 px-3 text-center font-mono-num">{st.count}</td>
                      <td className="py-2.5 px-3 text-right font-mono-num font-bold text-[#0A2558]">
                        {formatMXN(st.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
