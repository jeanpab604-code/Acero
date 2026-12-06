/**
 * Security Rules Contract Matrix for ACERO VENTAS
 * Mirrors firestore.rules invariants verified via `npx eslint firestore.rules`
 */

export interface SecurityRuleCheck {
  collection: string;
  scenario: string;
  expectedAllow: boolean;
}

export const FIRESTORE_SECURITY_CHECKS: SecurityRuleCheck[] = [
  {
    collection: 'notes',
    scenario: 'Unauthenticated read or write attempt',
    expectedAllow: false,
  },
  {
    collection: 'notes',
    scenario: 'Atomic creation of note without matching order in transaction',
    expectedAllow: false,
  },
  {
    collection: 'notes',
    scenario: 'Authenticated owner creates note + items + order + initial movement in runTransaction',
    expectedAllow: true,
  },
  {
    collection: 'notes/items',
    scenario: 'Attempt to mutate or delete historical note line item',
    expectedAllow: false,
  },
  {
    collection: 'orders',
    scenario: 'Attempt to mark estadoPago = Pagado while saldoPendiente > 0.01',
    expectedAllow: false,
  },
  {
    collection: 'orders',
    scenario: 'Non-admin update attempt when order estatus is Entregado or Cancelado',
    expectedAllow: false,
  },
  {
    collection: 'orders/movements',
    scenario: 'Attempt to edit or delete movement audit log entry',
    expectedAllow: false,
  },
  {
    collection: 'orders/internalNotes',
    scenario: 'Non-admin read or write attempt on private internal observations',
    expectedAllow: false,
  },
  {
    collection: 'orders/internalNotes',
    scenario: 'Admin creates private internal incident or warehouse observation',
    expectedAllow: true,
  },
];
