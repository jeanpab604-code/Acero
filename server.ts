import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ADMIN_USERNAME = (process.env.ACERO_ADMIN_USER || 'ACEROED').trim() || 'ACEROED';
const STORE_PATH = path.resolve(__dirname, '.acero-admin-store.json');
const SESSION_SECRET = process.env.ADMIN_SESSION_SECRET || crypto.randomBytes(32).toString('hex');

interface StoredAdminAuth {
  username: string;
  salt: string;
  hash: string;
  updatedAt: string;
}

const activeTokens = new Map<string, { username: string; expiresAt: number }>();

function readStoredAuth(): StoredAdminAuth | null {
  try {
    if (!fs.existsSync(STORE_PATH)) return null;
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as StoredAdminAuth;
    if (parsed && parsed.username && parsed.salt && parsed.hash) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function writeStoredAuth(record: StoredAdminAuth): void {
  fs.writeFileSync(STORE_PATH, JSON.stringify(record, null, 2), { mode: 0o600 });
}

function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { salt: actualSalt, hash: derived };
}

function verifyPasswordHash(password: string, salt: string, expectedHex: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function verifyEnvPasscode(candidate: string, envPasscode: string): boolean {
  const a = Buffer.from(candidate, 'utf8');
  const b = Buffer.from(envPasscode, 'utf8');
  const maxLen = Math.max(a.length, b.length, 1);
  const padA = Buffer.alloc(maxLen);
  const padB = Buffer.alloc(maxLen);
  a.copy(padA);
  b.copy(padB);
  return crypto.timingSafeEqual(padA, padB) && a.length === b.length;
}

function issueToken(username: string): string {
  const payload = `${username}.${Date.now()}.${crypto.randomBytes(16).toString('hex')}`;
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('hex');
  const token = `${payload}.${sig}`;
  activeTokens.set(token, {
    username,
    expiresAt: Date.now() + 1000 * 60 * 60 * 12,
  });
  return token;
}

function getBearerToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (!auth || typeof auth !== 'string') return null;
  if (!auth.startsWith('Bearer ')) return null;
  return auth.slice(7).trim() || null;
}

function verifySession(req: Request): { username: string } | null {
  const token = getBearerToken(req);
  if (!token) return null;
  const session = activeTokens.get(token);
  if (!session) return null;
  if (Date.now() > session.expiresAt) {
    activeTokens.delete(token);
    return null;
  }
  return { username: session.username };
}

function requireOperatorAuth(req: Request, res: Response, next: NextFunction): void {
  const session = verifySession(req);
  if (!session) {
    res.status(401).json({ error: 'Sesión de operador requerida o expirada.' });
    return;
  }
  next();
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'acero-ventas' });
  });

  app.get('/api/admin-auth/status', (req: Request, res: Response) => {
    const envPasscode = (process.env.ACERO_ADMIN_PASSCODE || '').trim();
    const stored = readStoredAuth();
    const session = verifySession(req);

    res.json({
      username: ADMIN_USERNAME,
      envConfigured: envPasscode.length > 0,
      needsFirstRunSetup: envPasscode.length === 0 && stored === null,
      authenticated: session !== null,
      operatorName: session?.username || null,
    });
  });

  app.post('/api/admin-auth/claim', (req: Request, res: Response) => {
    const envPasscode = (process.env.ACERO_ADMIN_PASSCODE || '').trim();
    const stored = readStoredAuth();
    if (envPasscode.length > 0 || stored !== null) {
      res.status(409).json({ error: 'Las credenciales iniciales ya han sido configuradas.' });
      return;
    }

    const body = req.body as { username?: unknown; password?: unknown };
    const username = typeof body.username === 'string' ? body.username.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (username.toUpperCase() !== ADMIN_USERNAME.toUpperCase()) {
      res.status(400).json({ error: `El usuario administrador inicial debe ser ${ADMIN_USERNAME}.` });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'La contraseña debe tener entre 6 y 128 caracteres.' });
      return;
    }

    const { salt, hash } = hashPassword(password);
    writeStoredAuth({
      username: ADMIN_USERNAME,
      salt,
      hash,
      updatedAt: new Date().toISOString(),
    });

    const token = issueToken(ADMIN_USERNAME);
    res.json({
      ok: true,
      token,
      username: ADMIN_USERNAME,
    });
  });

  app.post('/api/admin-auth/login', (req: Request, res: Response) => {
    const body = req.body as { username?: unknown; password?: unknown };
    const username = typeof body.username === 'string' ? body.username.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!username || !password) {
      res.status(400).json({ error: 'Ingresa usuario y contraseña.' });
      return;
    }
    if (username.toUpperCase() !== ADMIN_USERNAME.toUpperCase()) {
      res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
      return;
    }

    const envPasscode = (process.env.ACERO_ADMIN_PASSCODE || '').trim();
    if (envPasscode.length > 0) {
      if (!verifyEnvPasscode(password, envPasscode)) {
        res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
        return;
      }
      const token = issueToken(ADMIN_USERNAME);
      res.json({ ok: true, token, username: ADMIN_USERNAME });
      return;
    }

    const stored = readStoredAuth();
    if (!stored) {
      res.status(412).json({ error: 'Primero debes configurar la contraseña inicial del administrador.' });
      return;
    }

    if (!verifyPasswordHash(password, stored.salt, stored.hash)) {
      res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
      return;
    }

    const token = issueToken(ADMIN_USERNAME);
    res.json({ ok: true, token, username: ADMIN_USERNAME });
  });

  app.post('/api/admin-auth/change-password', requireOperatorAuth, (req: Request, res: Response) => {
    const envPasscode = (process.env.ACERO_ADMIN_PASSCODE || '').trim();
    if (envPasscode.length > 0) {
      res.status(400).json({
        error: 'La contraseña administrativa está administrada por el secreto ACERO_ADMIN_PASSCODE del entorno. Actualízala en Configuración de Secretos o elimínala para gestionarla desde el panel.',
      });
      return;
    }

    const body = req.body as { currentPassword?: unknown; newPassword?: unknown };
    const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

    if (newPassword.length < 6 || newPassword.length > 128) {
      res.status(400).json({ error: 'La nueva contraseña debe tener entre 6 y 128 caracteres.' });
      return;
    }

    const stored = readStoredAuth();
    if (!stored || !verifyPasswordHash(currentPassword, stored.salt, stored.hash)) {
      res.status(401).json({ error: 'La contraseña actual es incorrecta.' });
      return;
    }

    const { salt, hash } = hashPassword(newPassword);
    writeStoredAuth({
      username: ADMIN_USERNAME,
      salt,
      hash,
      updatedAt: new Date().toISOString(),
    });

    res.json({ ok: true, message: 'Contraseña actualizada correctamente.' });
  });

  app.post('/api/admin-auth/logout', (req: Request, res: Response) => {
    const token = getBearerToken(req);
    if (token) {
      activeTokens.delete(token);
    }
    res.json({ ok: true });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ACERO VENTAS server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
