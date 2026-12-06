import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider } from './lib/firebase';
import {
  ensureInitialSetup,
  fetchAllAppData,
  isUserAdmin,
  saveProduct,
} from './lib/firestoreService';
import { LoginScreen } from './components/LoginScreen';
import { SidebarLayout } from './components/SidebarLayout';
import { DashboardHome } from './components/DashboardHome';
import { CatalogView } from './components/CatalogView';
import { NewNoteView } from './components/NewNoteView';
import { HistoryView } from './components/HistoryView';
import { OrdersControlView } from './components/OrdersControlView';
import { PaymentsView } from './components/PaymentsView';
import { ClientsView, EmployeesView, SellersView } from './components/DirectoryViews';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import { PdfPreviewModal } from './components/PdfPreviewModal';
import type {
  BusinessSettings,
  Category,
  Client,
  Employee,
  NavSection,
  NoteItem,
  NoteLineDraft,
  OrderRecord,
  Product,
  SalesNote,
  Seller,
} from './types/acero';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  // Operator session token held strictly in React memory (never localStorage)
  const [operatorToken, setOperatorToken] = useState<string | null>(null);
  const [operatorName, setOperatorName] = useState<string>('EDacero');
  const [backendAvailable, setBackendAvailable] = useState<boolean | null>(null);

  // Navigation & UI state
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('ALL');
  const [loadingData, setLoadingData] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Persistent Firestore Data
  const [settings, setSettings] = useState<BusinessSettings | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [notes, setNotes] = useState<SalesNote[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);

  // Active Draft Lines ("Tu Pedido" & "Nueva Nota")
  const [draftLines, setDraftLines] = useState<NoteLineDraft[]>([]);
  const [duplicateSourceFolio, setDuplicateSourceFolio] = useState<string | undefined>(undefined);

  // PDF Preview Modal
  const [pdfPreview, setPdfPreview] = useState<{ note: SalesNote; items: NoteItem[] } | null>(
    null
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setFirebaseUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/admin-auth/status')
      .then(async (res) => {
        const ct = res.headers.get('content-type') || '';
        if (!res.ok || !ct.includes('application/json')) {
          if (active) setBackendAvailable(false);
          return;
        }
        const data = (await res.json()) as { username?: string };
        if (active) {
          setBackendAvailable(true);
          if (data.username) setOperatorName(data.username);
        }
      })
      .catch(() => {
        if (active) setBackendAvailable(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const loadAppData = useCallback(async (u: User) => {
    setLoadingData(true);
    setLoadError(null);
    try {
      await ensureInitialSetup(u);
      const data = await fetchAllAppData(u);
      setCategories(data.categories);
      setProducts(data.products);
      setClients(data.clients);
      setSellers(data.sellers);
      setEmployees(data.employees);
      setNotes(data.notes);
      setOrders(data.orders);
      setSettings(data.settings);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'No se pudo sincronizar el catálogo o los pedidos con la base de datos.'
      );
    } finally {
      setLoadingData(false);
    }
  }, []);

  const staticMode = backendAvailable === false;
  const isFullyAuthenticated = Boolean(firebaseUser && (operatorToken || staticMode));

  useEffect(() => {
    if (authReady && backendAvailable !== null && firebaseUser && (operatorToken || staticMode)) {
      void loadAppData(firebaseUser);
    }
  }, [authReady, backendAvailable, firebaseUser, operatorToken, staticMode, loadAppData]);

  const handleGoogleLogin = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'No se pudo completar el inicio de sesión con Google.'
      );
    }
  };

  const handleLogout = async () => {
    if (operatorToken) {
      try {
        await fetch('/api/admin-auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${operatorToken}` },
        });
      } catch {
        // Ignore network errors on logout
      }
    }
    setOperatorToken(null);
    await signOut(auth);
  };

  const handleAddProductToCart = (
    product: Product,
    customMedida?: string,
    qty = 1
  ) => {
    const medida = customMedida || product.medida;
    const unitPrice = product.hasReferencePrice ? product.precioReferencia : 0;

    setDraftLines((prev) => {
      const existing = prev.find(
        (l) => l.productoId === product.id && l.medida === medida
      );
      if (existing) {
        return prev.map((l) =>
          l.localId === existing.localId
            ? {
                ...l,
                cantidad: l.cantidad + qty,
                subtotal: Number(((l.cantidad + qty) * l.precioUnitario).toFixed(2)),
              }
            : l
        );
      }
      const next: NoteLineDraft = {
        localId: `line-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        productoId: product.id,
        productoNombre: product.nombre,
        categoriaNombre: product.categoriaNombre,
        calibre: product.calibre,
        medida,
        cantidad: qty,
        precioUnitario: unitPrice,
        subtotal: Number((qty * unitPrice).toFixed(2)),
        imagenUrl: product.imagenUrl,
      };
      return [...prev, next];
    });
  };

  const handleUpdateCartItem = (localId: string, patch: Partial<NoteLineDraft>) => {
    setDraftLines((prev) =>
      prev.map((row) => {
        if (row.localId !== localId) return row;
        const next = { ...row, ...patch };
        next.subtotal = Number((next.cantidad * next.precioUnitario).toFixed(2));
        return next;
      })
    );
  };

  const handleRemoveCartItem = (localId: string) => {
    setDraftLines((prev) => prev.filter((r) => r.localId !== localId));
  };

  const handleAddExtraItem = async (extra: {
    nombre: string;
    categoriaId?: string;
    calibre: string;
    medida: string;
    cantidad: number;
    precioUnitario: number;
    saveToCatalog?: boolean;
  }) => {
    const cleanName = extra.nombre.trim();
    if (!cleanName) return;
    const qty = Math.max(1, Number(extra.cantidad) || 1);
    const unitPrice = Math.max(0, Number(extra.precioUnitario) || 0);
    const cat =
      categories.find((c) => c.id === extra.categoriaId) || categories[0];

    let createdProductId: string | undefined;
    if (extra.saveToCatalog && firebaseUser && cat) {
      createdProductId = await saveProduct(
        firebaseUser,
        {
          id: '',
          nombre: cleanName,
          categoriaId: cat.id,
          categoriaNombre: cat.nombre,
          calibre: extra.calibre.trim() || 'Estándar',
          medida: extra.medida.trim() || 'Estándar',
          medidasDisponibles: extra.medida.trim() ? [extra.medida.trim()] : [],
          unidad: 'Pieza',
          precioReferencia: 0,
          hasReferencePrice: false,
          descripcion: `${cleanName} ${extra.calibre} ${extra.medida}`.trim(),
          imagenUrl: cat.imagenUrl || '/assets/brand/cat-laminas.png',
          activo: true,
        },
        true
      );
      await loadAppData(firebaseUser);
    }

    const line: NoteLineDraft = {
      localId: `extra-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      productoId: createdProductId,
      productoNombre: cleanName,
      categoriaNombre: cat?.nombre,
      calibre: extra.calibre.trim(),
      medida: extra.medida.trim(),
      cantidad: qty,
      precioUnitario: unitPrice,
      subtotal: Number((qty * unitPrice).toFixed(2)),
      imagenUrl: cat?.imagenUrl,
    };
    setDraftLines((prev) => [...prev, line]);
  };

  const handleDuplicateNote = (note: SalesNote, items: NoteItem[]) => {
    const clonedLines: NoteLineDraft[] = items.map((it, idx) => ({
      localId: `dup-${Date.now()}-${idx}`,
      productoId: it.productoId,
      productoNombre: it.productoNombre,
      categoriaNombre: it.categoriaNombre,
      calibre: it.calibre,
      medida: it.medida,
      cantidad: it.cantidad,
      precioUnitario: it.precioUnitario,
      subtotal: it.subtotal,
    }));
    setDraftLines(clonedLines);
    setDuplicateSourceFolio(note.folio);
    setActiveSection('nueva-nota');
  };

  const pendingOrdersCount = useMemo(
    () =>
      orders.filter((o) =>
        ['Pedido recibido', 'Pendiente de surtir', 'En preparación'].includes(o.estatus)
      ).length,
    [orders]
  );

  const cartTotalWithIva = useMemo(() => {
    const sub = draftLines.reduce((s, r) => s + r.cantidad * r.precioUnitario, 0);
    return Number((sub * 1.16).toFixed(2));
  }, [draftLines]);

  if (!authReady || backendAvailable === null) {
    return (
      <div className="min-h-screen bg-[#F3F6FA] flex items-center justify-center">
        <div className="text-center space-y-3">
          <img
            src="/assets/aistudio/PERFIL_1_9d95eda7.jpeg"
            alt="ACERO VENTAS"
            className="h-20 w-auto mx-auto object-contain rounded-xl shadow-xs"
          />
          <p className="text-sm font-semibold text-[#0A2558]">Cargando ACERO VENTAS...</p>
        </div>
      </div>
    );
  }

  if (!isFullyAuthenticated || !firebaseUser) {
    return (
      <LoginScreen
        firebaseReady={authReady}
        staticMode={staticMode}
        hasFirebaseUser={Boolean(firebaseUser)}
        firebaseUserEmail={firebaseUser?.email || null}
        onGoogleLogin={handleGoogleLogin}
        operatorToken={operatorToken}
        onOperatorAuthenticated={(token, uname) => {
          setOperatorToken(token);
          setOperatorName(uname);
        }}
        authError={authError}
      />
    );
  }

  const adminFlag = isUserAdmin(firebaseUser);

  return (
    <SidebarLayout
      activeSection={activeSection}
      onNavigate={setActiveSection}
      operatorName={operatorName}
      userEmail={firebaseUser.email || ''}
      onLogout={handleLogout}
      pendingOrdersCount={pendingOrdersCount}
      cartCount={draftLines.length}
      cartTotal={cartTotalWithIva}
      onOpenCartOrNewNote={() => setActiveSection('nueva-nota')}
    >
      {loadError && (
        <div className="mb-4 bg-rose-50 border border-rose-200 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm text-rose-900">
          <span>
            <strong>Error de sincronización:</strong> {loadError}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadAppData(firebaseUser)}
              className="px-3 py-1.5 rounded-lg bg-[#0A2558] text-white text-xs font-semibold hover:bg-[#143778] transition-colors cursor-pointer"
            >
              Reintentar
            </button>
            <button
              type="button"
              onClick={() => setLoadError(null)}
              className="px-2.5 py-1.5 rounded-lg border border-rose-200 bg-white text-rose-700 text-xs font-semibold hover:bg-rose-100 transition-colors cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}
      {loadingData && categories.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-600">
          Sincronizando catálogo, notas y pedidos con la base de datos...
        </div>
      ) : (
        <>
          {activeSection === 'dashboard' && (
            <DashboardHome
              categories={categories}
              products={products}
              notes={notes}
              orders={orders}
              sellers={sellers}
              cart={draftLines}
              onUpdateCartItem={handleUpdateCartItem}
              onRemoveCartItem={handleRemoveCartItem}
              onClearCart={() => setDraftLines([])}
              onAddProductToCart={(p, m) => handleAddProductToCart(p, m, 1)}
              onAddExtraToCart={handleAddExtraItem}
              onSelectCategoryInCatalog={(catId) => {
                setSelectedCategoryId(catId);
                setActiveSection('catalogo');
              }}
              onGoToNewNote={() => setActiveSection('nueva-nota')}
              onGoToOrders={() => setActiveSection('pedidos')}
              onGoToPayments={() => setActiveSection('pagos')}
            />
          )}

          {activeSection === 'catalogo' && (
            <CatalogView
              user={firebaseUser}
              categories={categories}
              products={products}
              selectedCategoryId={selectedCategoryId}
              onSelectCategory={setSelectedCategoryId}
              onAddToCart={(p, m, q) => handleAddProductToCart(p, m, q)}
              onRefreshData={() => loadAppData(firebaseUser)}
              isAdmin={adminFlag}
            />
          )}

          {activeSection === 'nueva-nota' && (
            <NewNoteView
              user={firebaseUser}
              operatorName={operatorName}
              isAdmin={adminFlag}
              settings={settings}
              categories={categories}
              products={products}
              clients={clients}
              sellers={sellers}
              lines={draftLines}
              onSetLines={setDraftLines}
              onAddExtraProduct={handleAddExtraItem}
              onNoteSaved={async () => {
                await loadAppData(firebaseUser);
              }}
              onOpenPdfPreview={(note, items) => setPdfPreview({ note, items })}
              duplicateSourceFolio={duplicateSourceFolio}
              onClearDuplicateSource={() => setDuplicateSourceFolio(undefined)}
            />
          )}

          {activeSection === 'historial' && (
            <HistoryView
              notes={notes}
              orders={orders}
              sellers={sellers}
              employees={employees}
              settings={settings}
              isAdmin={adminFlag}
              onOpenPdfPreview={(note, items) => setPdfPreview({ note, items })}
              onDuplicateNote={handleDuplicateNote}
            />
          )}

          {activeSection === 'pedidos' && (
            <OrdersControlView
              user={firebaseUser}
              operatorName={operatorName}
              isAdmin={adminFlag}
              orders={orders}
              sellers={sellers}
              employees={employees}
              onRefreshData={() => loadAppData(firebaseUser)}
            />
          )}

          {activeSection === 'clientes' && (
            <ClientsView
              user={firebaseUser}
              clients={clients}
              onRefresh={() => loadAppData(firebaseUser)}
            />
          )}

          {activeSection === 'vendedores' && (
            <SellersView
              user={firebaseUser}
              sellers={sellers}
              onRefresh={() => loadAppData(firebaseUser)}
            />
          )}

          {activeSection === 'almacen' && (
            <EmployeesView
              user={firebaseUser}
              employees={employees}
              onRefresh={() => loadAppData(firebaseUser)}
            />
          )}

          {activeSection === 'pagos' && (
            <PaymentsView
              user={firebaseUser}
              operatorName={operatorName}
              isAdmin={adminFlag}
              orders={orders}
              onRefreshData={() => loadAppData(firebaseUser)}
            />
          )}

          {activeSection === 'reportes' && <ReportsView notes={notes} orders={orders} />}

          {activeSection === 'configuracion' && (
            <SettingsView
              firebaseUser={firebaseUser}
              settings={settings}
              operatorToken={operatorToken}
              operatorName={operatorName}
              userEmail={firebaseUser.email || ''}
              onRefresh={() => loadAppData(firebaseUser)}
            />
          )}
        </>
      )}

      {pdfPreview && (
        <PdfPreviewModal
          note={pdfPreview.note}
          items={pdfPreview.items}
          settings={settings}
          onClose={() => setPdfPreview(null)}
        />
      )}
    </SidebarLayout>
  );
}
