import React, { useState } from 'react';
import {
  Home,
  Package,
  FilePlus2,
  History,
  ClipboardList,
  Users,
  UserCheck,
  Warehouse,
  CreditCard,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  X,
  Calendar,
  Bell,
  ShieldCheck,
  Handshake,
  HardHat,
  ShoppingCart,
  QrCode,
} from 'lucide-react';
import { formatMXN, formatSpanishDateHeader } from '../lib/firebase';
import { QrShareModal } from './QrShareModal';
import type { NavSection } from '../types/acero';

interface SidebarLayoutProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  operatorName: string;
  userEmail: string;
  onLogout: () => void;
  pendingOrdersCount: number;
  cartCount: number;
  cartTotal: number;
  onOpenCartOrNewNote: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: Home },
  { id: 'catalogo', label: 'Catálogo', icon: Package },
  { id: 'nueva-nota', label: 'Nueva nota', icon: FilePlus2 },
  { id: 'historial', label: 'Historial de notas', icon: History },
  { id: 'pedidos', label: 'Control de pedidos', icon: ClipboardList },
  { id: 'clientes', label: 'Clientes', icon: Users },
  { id: 'vendedores', label: 'Vendedores', icon: UserCheck },
  { id: 'almacen', label: 'Personal de almacén', icon: Warehouse },
  { id: 'pagos', label: 'Pagos', icon: CreditCard },
  { id: 'reportes', label: 'Reportes', icon: BarChart3 },
  { id: 'configuracion', label: 'Configuración', icon: Settings },
];

export const SidebarLayout: React.FC<SidebarLayoutProps> = ({
  activeSection,
  onNavigate,
  operatorName,
  userEmail,
  onLogout,
  pendingOrdersCount,
  cartCount,
  cartTotal,
  onOpenCartOrNewNote,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const todayLabel = formatSpanishDateHeader();

  const handleSelectNav = (id: NavSection) => {
    onNavigate(id);
    setMobileMenuOpen(false);
  };

  const SidebarContent = (
    <div className="flex flex-col h-full bg-[#0A2558] text-white select-none">
      {/* Unmodified Logo Card */}
      <div className="p-3.5 bg-white border-b border-slate-200 flex items-center justify-between">
        <button
          type="button"
          onClick={() => handleSelectNav('dashboard')}
          className="flex items-center justify-center w-full cursor-pointer"
        >
          <img
            src="/assets/aistudio/PERFIL_1_9d95eda7.jpeg"
            alt="ACERO VENTAS"
            className="h-20 w-auto object-contain rounded-lg"
            referrerPolicy="no-referrer"
          />
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900 rounded-lg cursor-pointer"
          aria-label="Cerrar menú"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectNav(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] font-medium transition-colors text-left cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-[#1D63D6] text-white shadow-xs'
                  : 'text-blue-100 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Operator & Logout */}
      <div className="px-3.5 py-3 border-t border-white/15 bg-[#071D46]">
        <div className="flex items-center gap-2.5 mb-2.5">
          <div className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center text-white font-bold text-xs shrink-0">
            {operatorName.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="text-[11px] text-blue-200 leading-tight">Bienvenido(a)</p>
            <p className="text-sm font-bold text-white truncate">{operatorName}</p>
            <p className="text-[11px] text-blue-300 truncate">{userEmail}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg border border-white/25 text-xs font-semibold text-white hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5" />
          Cerrar Sesión
        </button>
      </div>

      {/* Bottom Slogan Steel Visual */}
      <div className="relative h-28 overflow-hidden hidden lg:block">
        <img
          src="/assets/brand/hero-steel.png"
          alt="Estructura de acero"
          className="w-full h-full object-cover"
          referrerPolicy="no-referrer"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#061A3E] via-[#0A2558]/70 to-transparent flex items-end p-3">
          <p className="text-xs font-extrabold italic leading-tight tracking-wide text-white">
            ACERO QUE
            <br />
            CONSTRUYE
            <br />
            <span className="text-[#38BDF8]">CONFIANZA</span>
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F3F6FA]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 sticky top-0 h-screen z-30 shadow-sm">
        {SidebarContent}
      </aside>

      {/* Mobile / Tablet Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[82vw] h-full z-10 shadow-xl">
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Institutional Header Bar */}
        <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-2.5 sticky top-0 z-20 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-[#0A2558] hover:bg-slate-50 cursor-pointer shrink-0"
              aria-label="Abrir menú"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/assets/aistudio/PERFIL_1_9d95eda7.jpeg"
                alt="ACERO VENTAS"
                className="h-10 sm:h-11 w-auto object-contain rounded-md shrink-0"
                referrerPolicy="no-referrer"
              />
              <span className="font-display font-extrabold text-[#0A2558] text-base sm:text-lg tracking-tight whitespace-nowrap hidden lg:inline">
                ACERO VENTAS
              </span>
            </div>

            {/* 3 Institutional Trust Pillars from Reference Mockup */}
            <div className="hidden xl:flex items-center gap-6 ml-4 pl-6 border-l border-slate-200">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#0A2558] shrink-0" />
                <div className="leading-tight">
                  <p className="text-xs font-bold text-[#0A2558]">Calidad</p>
                  <p className="text-[11px] text-slate-500">de primera</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Handshake className="w-4 h-4 text-[#0A2558] shrink-0" />
                <div className="leading-tight">
                  <p className="text-xs font-bold text-[#0A2558]">Resistencia</p>
                  <p className="text-[11px] text-slate-500">para durar</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <HardHat className="w-4 h-4 text-[#0A2558] shrink-0" />
                <div className="leading-tight">
                  <p className="text-xs font-bold text-[#0A2558]">Confianza</p>
                  <p className="text-[11px] text-slate-500">en tu proyecto</p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 bg-[#0A2558] text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0">
              <Calendar className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span>{todayLabel}</span>
            </div>

            <button
              type="button"
              onClick={() => setQrOpen(true)}
              className="p-2 rounded-lg border border-slate-200 text-[#0A2558] hover:bg-slate-50 transition-colors cursor-pointer shrink-0"
              title="Código QR para abrir en celular o compartir"
              aria-label="Código QR"
            >
              <QrCode className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('pedidos')}
              className="relative p-2 rounded-lg border border-slate-200 text-[#0A2558] hover:bg-slate-50 transition-colors cursor-pointer shrink-0"
              title="Pedidos pendientes por surtir o entregar"
            >
              <Bell className="w-4 h-4" />
              {pendingOrdersCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {pendingOrdersCount}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 pb-20 lg:pb-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>

        {/* Mobile Compact Sticky Cart Bar (only when items in cart & not already in nueva-nota, <= 12% viewport) */}
        {cartCount > 0 && activeSection !== 'nueva-nota' && (
          <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#0A2558] text-white px-4 py-2.5 border-t border-white/15 flex items-center justify-between gap-3 shadow-lg">
            <div className="flex items-center gap-2.5 min-w-0">
              <ShoppingCart className="w-4 h-4 text-[#38BDF8] shrink-0" />
              <span className="text-xs font-semibold truncate">
                Tu Pedido ({cartCount}) · <strong className="font-mono-num">{formatMXN(cartTotal)}</strong>
              </span>
            </div>
            <button
              type="button"
              onClick={onOpenCartOrNewNote}
              className="px-3.5 py-1.5 bg-[#1D63D6] hover:bg-[#2572F0] text-white text-xs font-bold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              Ir a Nueva Nota
            </button>
          </div>
        )}
        <QrShareModal open={qrOpen} onClose={() => setQrOpen(false)} />
      </div>
    </div>
  );
};
