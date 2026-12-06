import React, { useState } from 'react';
import { Plus, Edit3, Users, UserCheck, Warehouse, X, Search } from 'lucide-react';
import type { User } from 'firebase/auth';
import { saveClient, saveEmployee, saveSeller } from '../lib/firestoreService';
import type { Client, Employee, EmployeeRole, Seller } from '../types/acero';

// --- CLIENTES ---
export const ClientsView: React.FC<{
  user: User;
  clients: Client[];
  onRefresh: () => Promise<void>;
}> = ({ user, clients, onRefresh }) => {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [isNew, setIsNew] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    id: '',
    nombre: '',
    telefono: '',
    correo: '',
    rfc: '',
    direccionEntrega: '',
    notas: '',
    activo: true,
  });

  const filtered = clients.filter(
    (c) =>
      !search.trim() ||
      c.nombre.toLowerCase().includes(search.toLowerCase()) ||
      c.telefono.toLowerCase().includes(search.toLowerCase())
  );

  const openNew = () => {
    setIsNew(true);
    setForm({
      id: '',
      nombre: '',
      telefono: '',
      correo: '',
      rfc: '',
      direccionEntrega: '',
      notas: '',
      activo: true,
    });
    setModalOpen(true);
  };

  const openEdit = (c: Client) => {
    setIsNew(false);
    setForm({
      id: c.id,
      nombre: c.nombre,
      telefono: c.telefono,
      correo: c.correo || '',
      rfc: c.rfc || '',
      direccionEntrega: c.direccionEntrega,
      notas: c.notas || '',
      activo: c.activo,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nombre.trim()) return;
    setSaving(true);
    try {
      await saveClient(user, form, isNew);
      await onRefresh();
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#0A2558]">Directorio de Clientes</h1>
          <p className="text-xs text-slate-500">Administra clientes frecuentes y direcciones de entrega.</p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0A2558] hover:bg-[#0D3475] text-white text-xs font-bold rounded-xl cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Nuevo Cliente
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-4">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar cliente por nombre o teléfono..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
        </div>

        {filtered.length === 0 ? (
          <div className="py-10 text-center">
            <Users className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">No hay clientes registrados</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filtered.map((c) => (
              <div key={c.id} className="border border-slate-200 rounded-xl p-4 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#0A2558]">{c.nombre}</h3>
                  <button
                    type="button"
                    onClick={() => openEdit(c)}
                    className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-xs text-slate-600">Tel: {c.telefono || '—'}</p>
                <p className="text-xs text-slate-600 line-clamp-2">
                  Dirección: {c.direccionEntrega || '—'}
                </p>
                {c.rfc && <p className="text-[11px] text-slate-500">RFC: {c.rfc}</p>}
              </div>
            ))}
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md overflow-hidden shadow-xl">
            <div className="px-5 py-3.5 bg-[#0A2558] text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">{isNew ? 'Nuevo Cliente' : 'Editar Cliente'}</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-3">
              <input
                type="text"
                required
                placeholder="Nombre completo o razón social *"
                value={form.nombre}
                onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <input
                type="tel"
                placeholder="Teléfono"
                value={form.telefono}
                onChange={(e) => setForm((f) => ({ ...f, telefono: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <input
                type="email"
                placeholder="Correo electrónico (opcional)"
                value={form.correo}
                onChange={(e) => setForm((f) => ({ ...f, correo: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                placeholder="RFC (opcional)"
                value={form.rfc}
                onChange={(e) => setForm((f) => ({ ...f, rfc: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                placeholder="Dirección de entrega"
                value={form.direccionEntrega}
                onChange={(e) => setForm((f) => ({ ...f, direccionEntrega: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <textarea
                rows={2}
                placeholder="Notas del cliente"
                value={form.notas}
                onChange={(e) => setForm((f) => ({ ...f, notas: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.activo}
                  onChange={(e) => setForm((f) => ({ ...f, activo: e.target.checked }))}
                />
                Cliente activo
              </label>
              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 bg-[#0A2558] text-white text-xs font-bold rounded-lg cursor-pointer"
              >
                {saving ? 'Guardando...' : 'Guardar Cliente'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

// --- VENDEDORES ---
export const SellersView: React.FC<{
  user: User;
  sellers: Seller[];
  onRefresh: () => Promise<void>;
}> = ({ user, sellers, onRefresh }) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [isNew, setIsNew] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ id: '', nombre: '', telefono: '', zona: '', activo: true });

  const openNew = () => {
    setIsNew(true);
    setForm({ id: '', nombre: '', telefono: '', zona: '', activo: true });
    setModalOpen(true);
  };

  const openEdit = (s: Seller) => {
    setIsNew(false);
    setForm({
      id: s.id,
      nombre: s.nombre,
      telefono: s.telefono || '',
      zona: s.zona || '',
      activo: s.activo,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nombre.trim()) return;
    setSaving(true);
    try {
      await saveSeller(user, form, isNew);
      await onRefresh();
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#0A2558]">Vendedores</h1>
          <p className="text-xs text-slate-500">Administra el equipo comercial asignado a notas y pedidos.</p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0A2558] hover:bg-[#0D3475] text-white text-xs font-bold rounded-xl cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Nuevo Vendedor
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-4">
        {sellers.length === 0 ? (
          <div className="py-10 text-center">
            <UserCheck className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">No hay vendedores registrados</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {sellers.map((s) => (
              <div key={s.id} className="border border-slate-200 rounded-xl p-4 space-y-1">
                <div className="flex items-start justify-between">
                  <h3 className="text-sm font-bold text-[#0A2558]">{s.nombre}</h3>
                  <button
                    type="button"
                    onClick={() => openEdit(s)}
                    className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-xs text-slate-600">Tel: {s.telefono || '—'}</p>
                <p className="text-xs text-slate-600">Zona: {s.zona || 'General'}</p>
                <p className={`text-[11px] font-semibold ${s.activo ? 'text-emerald-700' : 'text-slate-400'}`}>
                  {s.activo ? 'Activo' : 'Inactivo'}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md overflow-hidden shadow-xl">
            <div className="px-5 py-3.5 bg-[#0A2558] text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">{isNew ? 'Nuevo Vendedor' : 'Editar Vendedor'}</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-3">
              <input
                type="text"
                required
                placeholder="Nombre del vendedor *"
                value={form.nombre}
                onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <input
                type="tel"
                placeholder="Teléfono"
                value={form.telefono}
                onChange={(e) => setForm((f) => ({ ...f, telefono: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                placeholder="Zona o sucursal"
                value={form.zona}
                onChange={(e) => setForm((f) => ({ ...f, zona: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.activo}
                  onChange={(e) => setForm((f) => ({ ...f, activo: e.target.checked }))}
                />
                Vendedor activo
              </label>
              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 bg-[#0A2558] text-white text-xs font-bold rounded-lg cursor-pointer"
              >
                {saving ? 'Guardando...' : 'Guardar Vendedor'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

// --- PERSONAL DE ALMACÉN Y REPARTO ---
export const EmployeesView: React.FC<{
  user: User;
  employees: Employee[];
  onRefresh: () => Promise<void>;
}> = ({ user, employees, onRefresh }) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [isNew, setIsNew] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<{
    id: string;
    nombre: string;
    rol: EmployeeRole;
    telefono: string;
    activo: boolean;
  }>({ id: '', nombre: '', rol: 'Surtidor', telefono: '', activo: true });

  const openNew = () => {
    setIsNew(true);
    setForm({ id: '', nombre: '', rol: 'Surtidor', telefono: '', activo: true });
    setModalOpen(true);
  };

  const openEdit = (emp: Employee) => {
    setIsNew(false);
    setForm({
      id: emp.id,
      nombre: emp.nombre,
      rol: emp.rol,
      telefono: emp.telefono || '',
      activo: emp.activo,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nombre.trim()) return;
    setSaving(true);
    try {
      await saveEmployee(user, form, isNew);
      await onRefresh();
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#0A2558]">Personal de Almacén y Entregas</h1>
          <p className="text-xs text-slate-500">
            Directorio de encargados de surtido y reparto asignables a cada pedido.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0A2558] hover:bg-[#0D3475] text-white text-xs font-bold rounded-xl cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Nuevo Empleado
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-4">
        {employees.length === 0 ? (
          <div className="py-10 text-center">
            <Warehouse className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">No hay personal registrado</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {employees.map((emp) => (
              <div key={emp.id} className="border border-slate-200 rounded-xl p-4 space-y-1">
                <div className="flex items-start justify-between">
                  <h3 className="text-sm font-bold text-[#0A2558]">{emp.nombre}</h3>
                  <button
                    type="button"
                    onClick={() => openEdit(emp)}
                    className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-xs font-semibold text-[#1D63D6]">
                  Rol: {emp.rol === 'Almacen' ? 'Almacén / General' : emp.rol}
                </p>
                <p className="text-xs text-slate-600">Tel: {emp.telefono || '—'}</p>
                <p className={`text-[11px] font-semibold ${emp.activo ? 'text-emerald-700' : 'text-slate-400'}`}>
                  {emp.activo ? 'Activo' : 'Inactivo'}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md overflow-hidden shadow-xl">
            <div className="px-5 py-3.5 bg-[#0A2558] text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">{isNew ? 'Nuevo Empleado' : 'Editar Empleado'}</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-3">
              <input
                type="text"
                required
                placeholder="Nombre completo *"
                value={form.nombre}
                onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <select
                value={form.rol}
                onChange={(e) => setForm((f) => ({ ...f, rol: e.target.value as EmployeeRole }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="Surtidor">Surtidor</option>
                <option value="Repartidor">Repartidor</option>
                <option value="Almacen">Almacén (Surtido y Entrega)</option>
              </select>
              <input
                type="tel"
                placeholder="Teléfono"
                value={form.telefono}
                onChange={(e) => setForm((f) => ({ ...f, telefono: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.activo}
                  onChange={(e) => setForm((f) => ({ ...f, activo: e.target.checked }))}
                />
                Personal activo
              </label>
              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 bg-[#0A2558] text-white text-xs font-bold rounded-lg cursor-pointer"
              >
                {saving ? 'Guardando...' : 'Guardar Empleado'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
