import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  deleteDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  INITIAL_CATEGORIES,
  INITIAL_PRODUCTS,
  buildProductVariantSignature,
} from '../data/initialCatalog';
import type {
  BusinessSettings,
  Category,
  Client,
  Employee,
  InternalObservationRecord,
  InternalObservationType,
  MovementRecord,
  NoteItem,
  NoteLineDraft,
  NoteModalidad,
  OrderRecord,
  OrderStatus,
  PaymentMethod,
  PaymentRecord,
  PaymentStatus,
  Product,
  SalesNote,
  Seller,
} from '../types/acero';

const ADMIN_EMAIL = 'jeanpab604@gmail.com';

export function isUserAdmin(user: User | null): boolean {
  if (!user) return false;
  return user.email === ADMIN_EMAIL && user.emailVerified;
}

function generateId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 9);
  const ts = Date.now().toString(36);
  return `${prefix}-${ts}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function formatFolio(prefix: string, num: number): string {
  return `${prefix}-${String(num).padStart(4, '0')}`;
}

export async function ensureInitialSetup(user: User): Promise<BusinessSettings> {
  const uid = user.uid;
  const email = user.email || 'usuario@aceroventas.mx';
  const displayName = user.displayName || 'ACEROED';

  // Ensure user profile exists
  try {
    const userRef = doc(db, 'users', uid);
    const userSnap = await getDoc(userRef);
    if (!userSnap.exists()) {
      const role = isUserAdmin(user) ? 'admin' : 'vendedor';
      await setDoc(userRef, {
        uid,
        email,
        displayName,
        role,
        activo: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
  }

  // Ensure settings/config and catalog seeding run once
  const settingsRef = doc(db, 'settings', 'config');
  try {
    const snap = await getDoc(settingsRef);
    if (snap.exists()) {
      const data = snap.data() as BusinessSettings;
      await seedCatalogBatch(user);
      if (!data.catalogSeeded) {
        await updateDoc(settingsRef, {
          catalogSeeded: true,
          updatedAt: serverTimestamp(),
        });
        return { ...data, catalogSeeded: true };
      }
      return data;
    }

    await seedCatalogBatch(user);
    const initialSettings: Omit<BusinessSettings, 'createdAt' | 'updatedAt'> & {
      createdAt: unknown;
      updatedAt: unknown;
    } = {
      id: 'config',
      folioActual: 0,
      prefijoFolio: 'AV',
      empresaNombre: 'ACERO VENTAS',
      eslogan: 'ACERO QUE CONSTRUYE CONFIANZA',
      telefonoEmpresa: '',
      direccionEmpresa: '',
      ivaPorDefecto: 16,
      moneda: 'MXN',
      catalogSeeded: true,
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(settingsRef, initialSettings);
    return initialSettings as BusinessSettings;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'settings/config');
  }
}

export interface CatalogSyncResult {
  addedCategories: number;
  addedProducts: number;
  skippedDuplicates: number;
  totalCatalog: number;
}

export async function syncBaseCatalog(user: User): Promise<CatalogSyncResult> {
  const uid = user.uid;
  try {
    const [existingCatSnap, existingProdSnap] = await Promise.all([
      getDocs(scopedQuery('categories', user, 100)),
      getDocs(scopedQuery('products', user, 500)),
    ]);

    const existingCatIds = new Set(existingCatSnap.docs.map((d) => d.id));
    const existingProdIds = new Set(existingProdSnap.docs.map((d) => d.id));
    const existingSignatures = new Set(
      existingProdSnap.docs.map((d) => buildProductVariantSignature(d.data() as Product))
    );

    const catBatch = writeBatch(db);
    let addedCategories = 0;

    for (const cat of INITIAL_CATEGORIES) {
      if (existingCatIds.has(cat.id)) continue;
      const catRef = doc(db, 'categories', cat.id);
      catBatch.set(catRef, {
        id: cat.id,
        nombre: cat.nombre,
        slug: cat.slug,
        descripcion: cat.descripcion,
        imagenUrl: cat.imagenUrl,
        orden: cat.orden,
        activo: true,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      existingCatIds.add(cat.id);
      addedCategories += 1;
    }

    if (addedCategories > 0) {
      await catBatch.commit();
    }

    const prodBatch = writeBatch(db);
    let addedProducts = 0;
    let skippedDuplicates = 0;

    for (const prod of INITIAL_PRODUCTS) {
      const sig = buildProductVariantSignature(prod);
      if (existingProdIds.has(prod.id) || existingSignatures.has(sig)) {
        skippedDuplicates += 1;
        continue;
      }
      const prodRef = doc(db, 'products', prod.id);
      prodBatch.set(prodRef, {
        id: prod.id,
        nombre: prod.nombre,
        categoriaId: prod.categoriaId,
        categoriaNombre: prod.categoriaNombre,
        calibre: prod.calibre,
        medida: prod.medida,
        medidasDisponibles: prod.medidasDisponibles,
        unidad: prod.unidad,
        precioReferencia: 0,
        hasReferencePrice: false,
        descripcion: prod.descripcion,
        imagenUrl: prod.imagenUrl,
        activo: true,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      existingProdIds.add(prod.id);
      existingSignatures.add(sig);
      addedProducts += 1;
    }

    if (addedProducts > 0) {
      await prodBatch.commit();
    }

    return {
      addedCategories,
      addedProducts,
      skippedDuplicates,
      totalCatalog: existingProdSnap.size + addedProducts,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'products/seed');
  }
}

async function seedCatalogBatch(user: User): Promise<void> {
  await syncBaseCatalog(user);
}

function scopedQuery(colName: string, user: User, maxItems = 200) {
  const colRef = collection(db, colName);
  if (isUserAdmin(user)) {
    return query(colRef, limit(maxItems));
  }
  return query(colRef, where('ownerId', '==', user.uid), limit(maxItems));
}

export async function fetchAllAppData(user: User): Promise<{
  categories: Category[];
  products: Product[];
  clients: Client[];
  sellers: Seller[];
  employees: Employee[];
  notes: SalesNote[];
  orders: OrderRecord[];
  settings: BusinessSettings | null;
}> {
  try {
    const [
      catSnap,
      prodSnap,
      clientSnap,
      sellerSnap,
      empSnap,
      noteSnap,
      orderSnap,
      settingsSnap,
    ] = await Promise.all([
      getDocs(scopedQuery('categories', user, 100)),
      getDocs(scopedQuery('products', user, 500)),
      getDocs(scopedQuery('clients', user, 250)),
      getDocs(scopedQuery('sellers', user, 100)),
      getDocs(scopedQuery('employees', user, 100)),
      getDocs(scopedQuery('notes', user, 250)),
      getDocs(scopedQuery('orders', user, 250)),
      getDoc(doc(db, 'settings', 'config')),
    ]);

    const categories = catSnap.docs
      .map((d) => d.data() as Category)
      .sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0));

    const products = prodSnap.docs
      .map((d) => d.data() as Product)
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

    const clients = clientSnap.docs
      .map((d) => d.data() as Client)
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

    const sellers = sellerSnap.docs
      .map((d) => d.data() as Seller)
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

    const employees = empSnap.docs
      .map((d) => d.data() as Employee)
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

    const notes = noteSnap.docs
      .map((d) => d.data() as SalesNote)
      .sort((a, b) => (b.folioNumero ?? 0) - (a.folioNumero ?? 0));

    const orders = orderSnap.docs
      .map((d) => d.data() as OrderRecord)
      .sort((a, b) => b.folio.localeCompare(a.folio));

    const settings = settingsSnap.exists() ? (settingsSnap.data() as BusinessSettings) : null;

    return {
      categories,
      products,
      clients,
      sellers,
      employees,
      notes,
      orders,
      settings,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'appData');
  }
}

export interface SaveNotePayload {
  modalidad: NoteModalidad;
  fecha: string;
  clienteId?: string;
  clienteNombre: string;
  clienteTelefono?: string;
  vendedorId?: string;
  vendedorNombre: string;
  direccionEntrega?: string;
  observacionesGenerales?: string;
  observacionesEntrega?: string;
  observacionInternaInicial?: string;
  descuento: number;
  ivaPorcentaje: number;
  items: NoteLineDraft[];
  duplicadaDe?: string;
  operatorName: string;
}

export async function saveSalesNoteAtomic(
  user: User,
  payload: SaveNotePayload
): Promise<{ note: SalesNote; items: NoteItem[]; order: OrderRecord; folioActual: number }> {
  if (!payload.clienteNombre.trim()) {
    throw new Error('El nombre del cliente es obligatorio.');
  }
  if (!payload.vendedorNombre.trim()) {
    throw new Error('El nombre del vendedor es obligatorio.');
  }
  if (payload.items.length === 0) {
    throw new Error('Agrega al menos un producto a la nota.');
  }

  const uid = user.uid;
  const userEmail = user.email || 'usuario@aceroventas.mx';
  const noteId = generateId('note');
  const orderId = generateId('ord');
  const settingsRef = doc(db, 'settings', 'config');

  // Recompute all totals authoritatively
  const normalizedItems = payload.items.map((item, idx) => {
    const qty = Math.max(0.01, Number(item.cantidad) || 0);
    const unitPrice = Math.max(0, Number(item.precioUnitario) || 0);
    const subtotal = Number((qty * unitPrice).toFixed(2));
    return {
      id: generateId('itm'),
      noteId,
      ...(item.productoId ? { productoId: item.productoId } : {}),
      productoNombre: item.productoNombre.trim().slice(0, 200),
      ...(item.categoriaNombre ? { categoriaNombre: item.categoriaNombre.trim().slice(0, 120) } : {}),
      calibre: (item.calibre || '-').trim().slice(0, 40),
      medida: (item.medida || '-').trim().slice(0, 80),
      cantidad: qty,
      precioUnitario: unitPrice,
      subtotal,
      orden: idx + 1,
      ownerId: uid,
    };
  });

  const subtotalGeneral = Number(
    normalizedItems.reduce((sum, it) => sum + it.subtotal, 0).toFixed(2)
  );
  const descuento = Math.max(0, Math.min(subtotalGeneral, Number(payload.descuento) || 0));
  const baseImponible = Math.max(0, Number((subtotalGeneral - descuento).toFixed(2)));
  const ivaPct = Math.max(0, Math.min(100, Number(payload.ivaPorcentaje) || 0));
  const ivaMonto = Number(((baseImponible * ivaPct) / 100).toFixed(2));
  const total = Number((baseImponible + ivaMonto).toFixed(2));

  try {
    const result = await runTransaction(db, async (tx) => {
      const settingsSnap = await tx.get(settingsRef);
      let currentFolio = 0;
      let prefix = 'AV';
      if (settingsSnap.exists()) {
        const sData = settingsSnap.data() as BusinessSettings;
        currentFolio = sData.folioActual || 0;
        prefix = sData.prefijoFolio || 'AV';
      }
      const nextFolioNum = currentFolio + 1;
      const folio = formatFolio(prefix, nextFolioNum);

      if (settingsSnap.exists()) {
        tx.update(settingsRef, {
          folioActual: nextFolioNum,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(settingsRef, {
          id: 'config',
          folioActual: nextFolioNum,
          prefijoFolio: 'AV',
          empresaNombre: 'ACERO VENTAS',
          eslogan: 'ACERO QUE CONSTRUYE CONFIANZA',
          ivaPorDefecto: 16,
          moneda: 'MXN',
          catalogSeeded: true,
          ownerId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const noteDoc: Record<string, unknown> = {
        id: noteId,
        folio,
        folioNumero: nextFolioNum,
        modalidad: payload.modalidad,
        fecha: payload.fecha,
        clienteNombre: payload.clienteNombre.trim().slice(0, 160),
        vendedorNombre: payload.vendedorNombre.trim().slice(0, 140),
        subtotal: subtotalGeneral,
        descuento,
        ivaPorcentaje: ivaPct,
        ivaMonto,
        total,
        itemsCount: normalizedItems.length,
        orderId,
        pdfRef: `ACERO_VENTAS_${folio}.pdf`,
        ownerId: uid,
        createdByEmail: userEmail,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (payload.clienteId) noteDoc.clienteId = payload.clienteId;
      if (payload.clienteTelefono?.trim()) noteDoc.clienteTelefono = payload.clienteTelefono.trim().slice(0, 40);
      if (payload.vendedorId) noteDoc.vendedorId = payload.vendedorId;
      if (payload.direccionEntrega?.trim()) noteDoc.direccionEntrega = payload.direccionEntrega.trim().slice(0, 400);
      if (payload.observacionesGenerales?.trim()) noteDoc.observacionesGenerales = payload.observacionesGenerales.trim().slice(0, 1000);
      if (payload.observacionesEntrega?.trim()) noteDoc.observacionesEntrega = payload.observacionesEntrega.trim().slice(0, 1000);
      if (payload.duplicadaDe?.trim()) noteDoc.duplicadaDe = payload.duplicadaDe.trim().slice(0, 64);

      const initialStatus: OrderStatus =
        payload.modalidad === 'Cotización' ? 'Cotización' : 'Pedido recibido';

      const orderDoc: Record<string, unknown> = {
        id: orderId,
        noteId,
        folio,
        modalidad: payload.modalidad,
        fecha: payload.fecha,
        clienteNombre: payload.clienteNombre.trim().slice(0, 160),
        vendedorNombre: payload.vendedorNombre.trim().slice(0, 140),
        estatus: initialStatus,
        estadoPago: 'No pagado' as PaymentStatus,
        total,
        totalPagado: 0,
        saldoPendiente: total,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (payload.clienteTelefono?.trim()) orderDoc.clienteTelefono = payload.clienteTelefono.trim().slice(0, 40);
      if (payload.vendedorId) orderDoc.vendedorId = payload.vendedorId;
      if (payload.direccionEntrega?.trim()) orderDoc.direccionEntrega = payload.direccionEntrega.trim().slice(0, 400);
      if (payload.observacionesEntrega?.trim()) orderDoc.observacionesEntrega = payload.observacionesEntrega.trim().slice(0, 1000);

      tx.set(doc(db, 'notes', noteId), noteDoc);
      tx.set(doc(db, 'orders', orderId), orderDoc);

      for (const item of normalizedItems) {
        tx.set(doc(db, 'notes', noteId, 'items', item.id), {
          ...item,
          createdAt: serverTimestamp(),
        });
      }

      const movId = generateId('mov');
      tx.set(doc(db, 'orders', orderId, 'movements', movId), {
        id: movId,
        orderId,
        noteId,
        folio,
        tipo: 'CREACION',
        estatusNuevo: initialStatus,
        descripcion: `${payload.modalidad} ${folio} generada por ${payload.vendedorNombre.trim()} (${normalizedItems.length} partidas).`,
        usuarioNombre: payload.operatorName || displayNameFallback(user),
        usuarioEmail: userEmail,
        ownerId: uid,
        createdAt: serverTimestamp(),
      });

      return {
        note: noteDoc as unknown as SalesNote,
        items: normalizedItems as NoteItem[],
        order: orderDoc as unknown as OrderRecord,
        folioActual: nextFolioNum,
      };
    });

    // Save private internal note separately if admin provided one
    if (payload.observacionInternaInicial?.trim() && isUserAdmin(user)) {
      await addInternalObservation(user, {
        orderId: result.order.id,
        noteId: result.note.id,
        tipo: 'Indicación almacén',
        mensaje: payload.observacionInternaInicial.trim(),
        autorNombre: payload.operatorName || displayNameFallback(user),
      });
    }

    return result;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'notes/atomic');
  }
}

function displayNameFallback(user: User): string {
  return user.displayName || user.email || 'ACEROED';
}

export async function fetchNoteItems(noteId: string): Promise<NoteItem[]> {
  const path = `notes/${noteId}/items`;
  try {
    const q = query(collection(db, 'notes', noteId, 'items'), orderBy('orden', 'asc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as NoteItem);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchOrderDetails(
  orderId: string,
  includeInternal: boolean
): Promise<{
  payments: PaymentRecord[];
  movements: MovementRecord[];
  internalNotes: InternalObservationRecord[];
}> {
  try {
    const [paySnap, movSnap, intSnap] = await Promise.all([
      getDocs(query(collection(db, 'orders', orderId, 'payments'), orderBy('createdAt', 'desc'), limit(100))),
      getDocs(query(collection(db, 'orders', orderId, 'movements'), orderBy('createdAt', 'desc'), limit(100))),
      includeInternal
        ? getDocs(query(collection(db, 'orders', orderId, 'internalNotes'), orderBy('createdAt', 'desc'), limit(100)))
        : Promise.resolve(null),
    ]);

    return {
      payments: paySnap.docs.map((d) => d.data() as PaymentRecord),
      movements: movSnap.docs.map((d) => d.data() as MovementRecord),
      internalNotes: intSnap ? intSnap.docs.map((d) => d.data() as InternalObservationRecord) : [],
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `orders/${orderId}/details`);
  }
}

export async function updateOrderStatus(
  user: User,
  order: OrderRecord,
  newStatus: OrderStatus,
  operatorName: string,
  nota?: string
): Promise<void> {
  const uid = user.uid;
  const email = user.email || 'usuario@aceroventas.mx';
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', order.id), {
      estatus: newStatus,
      updatedAt: serverTimestamp(),
    });
    const movId = generateId('mov');
    batch.set(doc(db, 'orders', order.id, 'movements', movId), {
      id: movId,
      orderId: order.id,
      noteId: order.noteId,
      folio: order.folio,
      tipo: 'ESTATUS',
      estatusAnterior: order.estatus,
      estatusNuevo: newStatus,
      descripcion: nota?.trim()
        ? `Cambio de estatus de "${order.estatus}" a "${newStatus}": ${nota.trim()}`
        : `Cambio de estatus de "${order.estatus}" a "${newStatus}".`,
      usuarioNombre: operatorName || displayNameFallback(user),
      usuarioEmail: email,
      ownerId: uid,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
  }
}

export async function assignOrderLogistics(
  user: User,
  order: OrderRecord,
  updates: {
    vendedorId?: string;
    vendedorNombre: string;
    responsableSurtidoId?: string;
    responsableSurtidoNombre?: string;
    responsableEntregaId?: string;
    responsableEntregaNombre?: string;
    fechaProgramadaEntrega?: string;
    horaEntrega?: string;
    observacionesAlmacen?: string;
    observacionesEntrega?: string;
  },
  operatorName: string
): Promise<void> {
  const uid = user.uid;
  const email = user.email || 'usuario@aceroventas.mx';
  try {
    const batch = writeBatch(db);
    const updatePayload: Record<string, unknown> = {
      vendedorNombre: updates.vendedorNombre.trim() || order.vendedorNombre,
      updatedAt: serverTimestamp(),
    };
    if (updates.vendedorId !== undefined) updatePayload.vendedorId = updates.vendedorId;
    if (updates.responsableSurtidoId !== undefined) updatePayload.responsableSurtidoId = updates.responsableSurtidoId;
    if (updates.responsableSurtidoNombre !== undefined) updatePayload.responsableSurtidoNombre = updates.responsableSurtidoNombre;
    if (updates.responsableEntregaId !== undefined) updatePayload.responsableEntregaId = updates.responsableEntregaId;
    if (updates.responsableEntregaNombre !== undefined) updatePayload.responsableEntregaNombre = updates.responsableEntregaNombre;
    if (updates.fechaProgramadaEntrega !== undefined) updatePayload.fechaProgramadaEntrega = updates.fechaProgramadaEntrega;
    if (updates.horaEntrega !== undefined) updatePayload.horaEntrega = updates.horaEntrega;
    if (updates.observacionesAlmacen !== undefined) updatePayload.observacionesAlmacen = updates.observacionesAlmacen;
    if (updates.observacionesEntrega !== undefined) updatePayload.observacionesEntrega = updates.observacionesEntrega;

    batch.update(doc(db, 'orders', order.id), updatePayload);

    const parts: string[] = [];
    if (updates.responsableSurtidoNombre) parts.push(`Surtido: ${updates.responsableSurtidoNombre}`);
    if (updates.responsableEntregaNombre) parts.push(`Entrega: ${updates.responsableEntregaNombre}`);
    if (updates.fechaProgramadaEntrega) parts.push(`Prog: ${updates.fechaProgramadaEntrega} ${updates.horaEntrega || ''}`.trim());

    const movId = generateId('mov');
    batch.set(doc(db, 'orders', order.id, 'movements', movId), {
      id: movId,
      orderId: order.id,
      noteId: order.noteId,
      folio: order.folio,
      tipo: 'ASIGNACION',
      descripcion: `Actualización de responsables y logística (${parts.join(' · ') || 'Vendedor/Observaciones'}).`,
      usuarioNombre: operatorName || displayNameFallback(user),
      usuarioEmail: email,
      ownerId: uid,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
  }
}

export async function registerOrderPayment(
  user: User,
  order: OrderRecord,
  payment: {
    monto: number;
    metodoPago: PaymentMethod;
    fechaPago: string;
    referencia?: string;
    observaciones?: string;
    observacionesCobranza?: string;
    marcarComoCredito?: boolean;
  },
  operatorName: string
): Promise<{ totalPagado: number; saldoPendiente: number; estadoPago: PaymentStatus }> {
  const monto = Number(payment.monto);
  if (!Number.isFinite(monto) || monto <= 0) {
    throw new Error('El monto del pago debe ser mayor a $0.00 MXN.');
  }
  const uid = user.uid;
  const email = user.email || 'usuario@aceroventas.mx';
  const orderRef = doc(db, 'orders', order.id);

  try {
    const existingPaymentsSnap = await getDocs(
      query(collection(db, 'orders', order.id, 'payments'), limit(100))
    );
    const existingCount = existingPaymentsSnap.size;

    const result = await runTransaction(db, async (tx) => {
      const freshOrderSnap = await tx.get(orderRef);
      if (!freshOrderSnap.exists()) {
        throw new Error('Pedido no encontrado.');
      }
      const freshOrder = freshOrderSnap.data() as OrderRecord;
      const newTotalPagado = Number(((freshOrder.totalPagado || 0) + monto).toFixed(2));
      const rawSaldo = Number((freshOrder.total - newTotalPagado).toFixed(2));
      const newSaldo = rawSaldo <= 0.01 ? 0 : rawSaldo;

      let newEstadoPago: PaymentStatus = 'No pagado';
      if (newSaldo === 0) {
        newEstadoPago = 'Pagado';
      } else if (payment.marcarComoCredito) {
        newEstadoPago = 'Crédito pendiente';
      } else if (existingCount === 0) {
        newEstadoPago = 'Anticipo recibido';
      } else {
        newEstadoPago = 'Pago parcial';
      }

      const paymentId = generateId('pay');
      const payDoc: Record<string, unknown> = {
        id: paymentId,
        orderId: freshOrder.id,
        noteId: freshOrder.noteId,
        folio: freshOrder.folio,
        monto,
        metodoPago: payment.metodoPago,
        fechaPago: payment.fechaPago,
        registradoPor: operatorName || displayNameFallback(user),
        ownerId: uid,
        createdAt: serverTimestamp(),
      };
      if (payment.referencia?.trim()) payDoc.referencia = payment.referencia.trim().slice(0, 120);
      if (payment.observaciones?.trim()) payDoc.observaciones = payment.observaciones.trim().slice(0, 500);

      tx.set(doc(db, 'orders', freshOrder.id, 'payments', paymentId), payDoc);

      const orderUpdate: Record<string, unknown> = {
        totalPagado: newTotalPagado,
        saldoPendiente: newSaldo,
        estadoPago: newEstadoPago,
        updatedAt: serverTimestamp(),
      };
      if (payment.observacionesCobranza !== undefined) {
        orderUpdate.observacionesCobranza = payment.observacionesCobranza.trim().slice(0, 1000);
      }
      tx.update(orderRef, orderUpdate);

      const movId = generateId('mov');
      tx.set(doc(db, 'orders', freshOrder.id, 'movements', movId), {
        id: movId,
        orderId: freshOrder.id,
        noteId: freshOrder.noteId,
        folio: freshOrder.folio,
        tipo: 'PAGO',
        estatusNuevo: newEstadoPago,
        descripcion: `Pago registrado por $${monto.toFixed(2)} MXN (${payment.metodoPago}). Saldo pendiente: $${newSaldo.toFixed(2)} MXN.`,
        usuarioNombre: operatorName || displayNameFallback(user),
        usuarioEmail: email,
        ownerId: uid,
        createdAt: serverTimestamp(),
      });

      return {
        totalPagado: newTotalPagado,
        saldoPendiente: newSaldo,
        estadoPago: newEstadoPago,
      };
    });

    return result;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `orders/${order.id}/payments`);
  }
}

export async function markOrderCreditPending(
  user: User,
  order: OrderRecord,
  observacionesCobranza: string,
  operatorName: string
): Promise<void> {
  if (order.saldoPendiente <= 0.01) {
    throw new Error('Este pedido no tiene saldo pendiente.');
  }
  const uid = user.uid;
  const email = user.email || 'usuario@aceroventas.mx';
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', order.id), {
      estadoPago: 'Crédito pendiente',
      observacionesCobranza: observacionesCobranza.trim().slice(0, 1000),
      updatedAt: serverTimestamp(),
    });
    const movId = generateId('mov');
    batch.set(doc(db, 'orders', order.id, 'movements', movId), {
      id: movId,
      orderId: order.id,
      noteId: order.noteId,
      folio: order.folio,
      tipo: 'PAGO',
      estatusNuevo: 'Crédito pendiente',
      descripcion: `Pedido marcado como Crédito pendiente. Saldo: $${order.saldoPendiente.toFixed(2)} MXN.`,
      usuarioNombre: operatorName || displayNameFallback(user),
      usuarioEmail: email,
      ownerId: uid,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
  }
}

export async function addInternalObservation(
  user: User,
  input: {
    orderId: string;
    noteId: string;
    folio?: string;
    tipo: InternalObservationType;
    mensaje: string;
    autorNombre: string;
  }
): Promise<void> {
  const uid = user.uid;
  const email = user.email || 'usuario@aceroventas.mx';
  const id = generateId('int');
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'orders', input.orderId, 'internalNotes', id), {
      id,
      orderId: input.orderId,
      noteId: input.noteId,
      tipo: input.tipo,
      mensaje: input.mensaje.trim().slice(0, 1000),
      autorNombre: input.autorNombre.trim().slice(0, 140),
      autorEmail: email,
      ownerId: uid,
      createdAt: serverTimestamp(),
    });
    const movId = generateId('mov');
    batch.set(doc(db, 'orders', input.orderId, 'movements', movId), {
      id: movId,
      orderId: input.orderId,
      noteId: input.noteId,
      folio: input.folio || 'INTERNO',
      tipo: 'INCIDENCIA',
      descripcion: `[Observación interna - ${input.tipo}] ${input.mensaje.trim().slice(0, 450)}`,
      usuarioNombre: input.autorNombre.trim().slice(0, 140),
      usuarioEmail: email,
      ownerId: uid,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `orders/${input.orderId}/internalNotes`);
  }
}

// --- CRUD HELPERS ---

export async function saveProduct(
  user: User,
  product: Omit<Product, 'ownerId' | 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<string> {
  const id = isNew ? generateId('prod') : product.id;
  const ref = doc(db, 'products', id);
  try {
    if (isNew) {
      await setDoc(ref, {
        id,
        nombre: product.nombre.trim().slice(0, 180),
        categoriaId: product.categoriaId,
        categoriaNombre: product.categoriaNombre.trim().slice(0, 120),
        calibre: product.calibre.trim().slice(0, 40),
        medida: product.medida.trim().slice(0, 80),
        medidasDisponibles: (product.medidasDisponibles || []).slice(0, 15),
        unidad: product.unidad.trim().slice(0, 40) || 'Pieza',
        precioReferencia: Math.max(0, Number(product.precioReferencia) || 0),
        hasReferencePrice: Boolean(product.hasReferencePrice),
        ...(product.descripcion ? { descripcion: product.descripcion.trim().slice(0, 400) } : {}),
        ...(product.imagenUrl ? { imagenUrl: product.imagenUrl.trim().slice(0, 500) } : {}),
        activo: product.activo,
        ownerId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        nombre: product.nombre.trim().slice(0, 180),
        categoriaId: product.categoriaId,
        categoriaNombre: product.categoriaNombre.trim().slice(0, 120),
        calibre: product.calibre.trim().slice(0, 40),
        medida: product.medida.trim().slice(0, 80),
        medidasDisponibles: (product.medidasDisponibles || []).slice(0, 15),
        unidad: product.unidad.trim().slice(0, 40) || 'Pieza',
        precioReferencia: Math.max(0, Number(product.precioReferencia) || 0),
        hasReferencePrice: Boolean(product.hasReferencePrice),
        descripcion: (product.descripcion || '').trim().slice(0, 400),
        imagenUrl: (product.imagenUrl || '').trim().slice(0, 500),
        activo: product.activo,
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, `products/${id}`);
  }
}

export async function removeProduct(productId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `products/${productId}`);
  }
}

export async function saveClient(
  user: User,
  client: Omit<Client, 'ownerId' | 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<Client> {
  const id = isNew ? generateId('cli') : client.id;
  const ref = doc(db, 'clients', id);
  try {
    const baseData: Record<string, unknown> = {
      id,
      nombre: client.nombre.trim().slice(0, 160),
      telefono: (client.telefono || '').trim().slice(0, 40),
      direccionEntrega: (client.direccionEntrega || '').trim().slice(0, 400),
      activo: client.activo,
    };
    if (client.correo?.trim()) baseData.correo = client.correo.trim().slice(0, 160);
    if (client.rfc?.trim()) baseData.rfc = client.rfc.trim().slice(0, 30);
    if (client.notas?.trim()) baseData.notas = client.notas.trim().slice(0, 500);

    if (isNew) {
      await setDoc(ref, {
        ...baseData,
        ownerId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...baseData,
        updatedAt: serverTimestamp(),
      });
    }
    return { ...(baseData as unknown as Client), ownerId: user.uid };
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, `clients/${id}`);
  }
}

export async function saveSeller(
  user: User,
  seller: Omit<Seller, 'ownerId' | 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const id = isNew ? generateId('ven') : seller.id;
  const ref = doc(db, 'sellers', id);
  try {
    const payload: Record<string, unknown> = {
      id,
      nombre: seller.nombre.trim().slice(0, 140),
      activo: seller.activo,
    };
    if (seller.telefono?.trim()) payload.telefono = seller.telefono.trim().slice(0, 40);
    if (seller.zona?.trim()) payload.zona = seller.zona.trim().slice(0, 120);

    if (isNew) {
      await setDoc(ref, {
        ...payload,
        ownerId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, `sellers/${id}`);
  }
}

export async function saveEmployee(
  user: User,
  employee: Omit<Employee, 'ownerId' | 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const id = isNew ? generateId('emp') : employee.id;
  const ref = doc(db, 'employees', id);
  try {
    const payload: Record<string, unknown> = {
      id,
      nombre: employee.nombre.trim().slice(0, 140),
      rol: employee.rol,
      activo: employee.activo,
    };
    if (employee.telefono?.trim()) payload.telefono = employee.telefono.trim().slice(0, 40);

    if (isNew) {
      await setDoc(ref, {
        ...payload,
        ownerId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, `employees/${id}`);
  }
}

export async function updateBusinessSettings(
  updates: Partial<Pick<BusinessSettings, 'prefijoFolio' | 'empresaNombre' | 'eslogan' | 'telefonoEmpresa' | 'direccionEmpresa' | 'ivaPorDefecto' | 'folioActual'>>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'settings', 'config'), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'settings/config');
  }
}
