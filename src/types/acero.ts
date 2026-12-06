import type { Timestamp } from 'firebase/firestore';

export type NoteModalidad = 'Cotización' | 'Nota de pedido';

export type OrderStatus =
  | 'Cotización'
  | 'Pedido recibido'
  | 'Pendiente de surtir'
  | 'En preparación'
  | 'Surtido completo'
  | 'Listo para entregar'
  | 'En ruta de entrega'
  | 'Entregado'
  | 'Cancelado';

export const ORDER_STATUSES: OrderStatus[] = [
  'Cotización',
  'Pedido recibido',
  'Pendiente de surtir',
  'En preparación',
  'Surtido completo',
  'Listo para entregar',
  'En ruta de entrega',
  'Entregado',
  'Cancelado',
];

export type PaymentStatus =
  | 'No pagado'
  | 'Anticipo recibido'
  | 'Pago parcial'
  | 'Pagado'
  | 'Crédito pendiente';

export const PAYMENT_STATUSES: PaymentStatus[] = [
  'No pagado',
  'Anticipo recibido',
  'Pago parcial',
  'Pagado',
  'Crédito pendiente',
];

export type PaymentMethod =
  | 'Efectivo'
  | 'Transferencia'
  | 'Tarjeta'
  | 'Cheque'
  | 'Depósito'
  | 'Otro';

export const PAYMENT_METHODS: PaymentMethod[] = [
  'Efectivo',
  'Transferencia',
  'Tarjeta',
  'Cheque',
  'Depósito',
  'Otro',
];

export type EmployeeRole = 'Surtidor' | 'Repartidor' | 'Almacen';

export type MovementType =
  | 'CREACION'
  | 'ESTATUS'
  | 'ASIGNACION'
  | 'PAGO'
  | 'INCIDENCIA'
  | 'EDICION';

export type InternalObservationType =
  | 'Incidencia'
  | 'Material faltante'
  | 'Indicación almacén'
  | 'Cambio'
  | 'Problema entrega';

export const INTERNAL_OBSERVATION_TYPES: InternalObservationType[] = [
  'Incidencia',
  'Material faltante',
  'Indicación almacén',
  'Cambio',
  'Problema entrega',
];

export type NavSection =
  | 'dashboard'
  | 'catalogo'
  | 'nueva-nota'
  | 'historial'
  | 'pedidos'
  | 'clientes'
  | 'vendedores'
  | 'almacen'
  | 'pagos'
  | 'reportes'
  | 'configuracion';

export interface Category {
  id: string;
  nombre: string;
  slug: string;
  descripcion?: string;
  imagenUrl?: string;
  orden: number;
  activo: boolean;
  ownerId: string;
  createdAt?: Timestamp | unknown;
  updatedAt?: Timestamp | unknown;
}

export interface Product {
  id: string;
  nombre: string;
  categoriaId: string;
  categoriaNombre: string;
  calibre: string;
  medida: string;
  medidasDisponibles?: string[];
  unidad: string;
  precioReferencia: number;
  hasReferencePrice: boolean;
  descripcion?: string;
  imagenUrl?: string;
  activo: boolean;
  ownerId: string;
  createdAt?: Timestamp | unknown;
  updatedAt?: Timestamp | unknown;
}

export interface Client {
  id: string;
  nombre: string;
  telefono: string;
  correo?: string;
  rfc?: string;
  direccionEntrega: string;
  notas?: string;
  activo: boolean;
  ownerId: string;
  createdAt?: Timestamp | unknown;
  updatedAt?: Timestamp | unknown;
}

export interface Seller {
  id: string;
  nombre: string;
  telefono?: string;
  zona?: string;
  activo: boolean;
  ownerId: string;
  createdAt?: Timestamp | unknown;
  updatedAt?: Timestamp | unknown;
}

export interface Employee {
  id: string;
  nombre: string;
  rol: EmployeeRole;
  telefono?: string;
  activo: boolean;
  ownerId: string;
  createdAt?: Timestamp | unknown;
  updatedAt?: Timestamp | unknown;
}

export interface BusinessSettings {
  id: string;
  folioActual: number;
  prefijoFolio: string;
  empresaNombre: string;
  eslogan: string;
  telefonoEmpresa?: string;
  direccionEmpresa?: string;
  ivaPorDefecto: number;
  moneda: 'MXN';
  catalogSeeded: boolean;
  ownerId: string;
  createdAt?: Timestamp | unknown;
  updatedAt?: Timestamp | unknown;
}

export interface NoteLineDraft {
  localId: string;
  productoId?: string;
  productoNombre: string;
  categoriaNombre?: string;
  calibre: string;
  medida: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
  imagenUrl?: string;
}

export interface SalesNote {
  id: string;
  folio: string;
  folioNumero: number;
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
  subtotal: number;
  descuento: number;
  ivaPorcentaje: number;
  ivaMonto: number;
  total: number;
  itemsCount: number;
  orderId: string;
  pdfRef?: string;
  duplicadaDe?: string;
  ownerId: string;
  createdByEmail: string;
  createdAt?: Timestamp | unknown;
  updatedAt?: Timestamp | unknown;
}

export interface NoteItem {
  id: string;
  noteId: string;
  productoId?: string;
  productoNombre: string;
  categoriaNombre?: string;
  calibre: string;
  medida: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
  orden: number;
  ownerId: string;
  createdAt?: Timestamp | unknown;
}

export interface OrderRecord {
  id: string;
  noteId: string;
  folio: string;
  modalidad: NoteModalidad;
  fecha: string;
  clienteNombre: string;
  clienteTelefono?: string;
  vendedorId?: string;
  vendedorNombre: string;
  direccionEntrega?: string;
  estatus: OrderStatus;
  estadoPago: PaymentStatus;
  total: number;
  totalPagado: number;
  saldoPendiente: number;
  responsableSurtidoId?: string;
  responsableSurtidoNombre?: string;
  responsableEntregaId?: string;
  responsableEntregaNombre?: string;
  fechaProgramadaEntrega?: string;
  horaEntrega?: string;
  observacionesAlmacen?: string;
  observacionesEntrega?: string;
  observacionesCobranza?: string;
  ownerId: string;
  createdAt?: Timestamp | unknown;
  updatedAt?: Timestamp | unknown;
}

export interface PaymentRecord {
  id: string;
  orderId: string;
  noteId: string;
  folio: string;
  monto: number;
  metodoPago: PaymentMethod;
  fechaPago: string;
  referencia?: string;
  observaciones?: string;
  registradoPor: string;
  ownerId: string;
  createdAt?: Timestamp | unknown;
}

export interface MovementRecord {
  id: string;
  orderId: string;
  noteId: string;
  folio: string;
  tipo: MovementType;
  estatusAnterior?: string;
  estatusNuevo?: string;
  descripcion: string;
  usuarioNombre: string;
  usuarioEmail: string;
  ownerId: string;
  createdAt?: Timestamp | unknown;
}

export interface InternalObservationRecord {
  id: string;
  orderId: string;
  noteId: string;
  tipo: InternalObservationType;
  mensaje: string;
  autorNombre: string;
  autorEmail: string;
  ownerId: string;
  createdAt?: Timestamp | unknown;
}
