# Especificación de Seguridad — ACERO VENTAS

## 1. Modelo de Roles y Autenticación
- **Firebase Auth (Google Login + correo verificado)**: Requerido para todas las operaciones de Firestore (`request.auth != null && request.auth.token.email_verified == true`).
- **Bootstrap de Administrador**: El usuario `jeanpab604@gmail.com` (con correo verificado) o cualquier UID registrado en `/admins/{uid}` tiene privilegios administrativos completos (`isAdmin()`).
- **Credencial de Operador (`ACEROED`)**: Verificada en backend (`/api/admin-auth/*`) mediante `crypto.scryptSync` + `crypto.timingSafeEqual`, respaldada por `ACERO_ADMIN_PASSCODE` en servidor o archivo local protegido `.acero-admin-store.json` (excluido en `.gitignore`). El token de sesión se mantiene únicamente en memoria de React (sin almacenamiento en `localStorage`).

## 2. Reglas de Acceso a Firestore (`firestore.rules`)
- **Denegación por defecto**: Toda ruta no declarada explícitamente queda bloqueada (`allow read, write: if false;`).
- **Aislamiento de consultas (`list`)**: Ninguna colección permite lectura abierta; todas evalúan `isAdmin() || existing().ownerId == request.auth.uid` (o `existing().uid == request.auth.uid` en `/users`).
- **Integridad atómica Nota ↔ Pedido**: La creación de `/notes/{noteId}` exige `existsAfter(/databases/$(database)/documents/orders/$(incoming().orderId))` y viceversa, garantizando persistencia transaccional conjunta.
- **Inmutabilidad y protección financiera**:
  - Los renglones `/notes/{noteId}/items/{itemId}` son de solo creación (conservan precios históricos intactos ante cambios en el catálogo).
  - `/orders/{orderId}` prohíbe explícitamente `estadoPago == 'Pagado'` cuando `saldoPendiente > 0.01`, y bloquea actualizaciones de usuarios no administradores cuando `estatus in ['Entregado', 'Cancelado']`.
  - `/orders/{orderId}/movements/{movementId}` es estrictamente append-only (`allow update, delete: if false;`).
  - `/orders/{orderId}/internalNotes/{internalId}` es exclusivo de `isAdmin()`, nunca expuesto en el PDF del cliente ni en mensajes de WhatsApp.
