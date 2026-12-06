import React, { useEffect, useState } from 'react';
import {
  Lock,
  ShieldCheck,
  KeyRound,
  ArrowRight,
  CheckCircle2,
  UserCheck,
  Mail,
  QrCode,
} from 'lucide-react';
import {
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
} from 'firebase/auth';
import { auth } from '../lib/firebase';
import { QrShareModal } from './QrShareModal';

const DEFAULT_ADMIN_EMAIL = 'jeanpab604@gmail.com';

interface AdminAuthStatus {
  username: string;
  envConfigured: boolean;
  needsFirstRunSetup: boolean;
  authenticated: boolean;
  operatorName: string | null;
}

interface LoginScreenProps {
  firebaseReady: boolean;
  staticMode?: boolean;
  hasFirebaseUser: boolean;
  firebaseUserEmail: string | null;
  onGoogleLogin: () => Promise<void>;
  operatorToken: string | null;
  onOperatorAuthenticated: (token: string, username: string) => void;
  authError: string | null;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  firebaseReady,
  staticMode = false,
  hasFirebaseUser,
  firebaseUserEmail,
  onGoogleLogin,
  operatorToken,
  onOperatorAuthenticated,
  authError,
}) => {
  const [status, setStatus] = useState<AdminAuthStatus | null>(
    staticMode
      ? {
          username: 'EDacero',
          envConfigured: false,
          needsFirstRunSetup: false,
          authenticated: false,
          operatorName: null,
        }
      : null
  );
  const [identifier, setIdentifier] = useState('EDacero');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);

  useEffect(() => {
    if (staticMode) {
      setStatus({
        username: 'EDacero',
        envConfigured: false,
        needsFirstRunSetup: false,
        authenticated: false,
        operatorName: null,
      });
      return;
    }

    let active = true;
    fetch('/api/admin-auth/status', {
      headers: operatorToken ? { Authorization: `Bearer ${operatorToken}` } : {},
    })
      .then((res) => {
        const ct = res.headers.get('content-type') || '';
        if (!res.ok || !ct.includes('application/json')) throw new Error('status_error');
        return res.json();
      })
      .then((data: AdminAuthStatus) => {
        if (active) {
          setStatus(data);
          if (data.username) setIdentifier(data.username);
        }
      })
      .catch(() => {
        if (active) {
          setStatus({
            username: 'EDacero',
            envConfigured: true,
            needsFirstRunSetup: false,
            authenticated: false,
            operatorName: null,
          });
        }
      });
    return () => {
      active = false;
    };
  }, [operatorToken, staticMode]);

  const mapFirebaseAuthError = (code: string | undefined, message: string): string => {
    switch (code) {
      case 'auth/operation-not-allowed':
        return 'Falta activar el acceso con "Correo electrónico/contraseña" en Firebase Console (Authentication → Sign-in method). Mientras tanto, usa el botón "Continuar con Google" abajo.';
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
        return 'Usuario/correo o contraseña incorrectos en Firebase. Si aún no vinculas contraseña a tu correo, entra una vez con "Continuar con Google" abajo y actívalo en Configuración → Acceso sin Google.';
      case 'auth/too-many-requests':
        return 'Demasiados intentos seguidos. Espera unos minutos o continúa con Google.';
      default:
        return message || 'No se pudo iniciar sesión en la nube.';
    }
  };

  const authenticateOperatorBackend = async (
    usernameCandidate: string,
    pwd: string,
    isFirstSetup: boolean
  ): Promise<{ ok: boolean; token?: string; username?: string; error?: string }> => {
    const endpoint = isFirstSetup ? '/api/admin-auth/claim' : '/api/admin-auth/login';
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: usernameCandidate, password: pwd }),
    });
    const data = (await res.json()) as { token?: string; username?: string; error?: string };
    if (!res.ok || !data.token) {
      return { ok: false, error: data.error || 'Usuario o contraseña incorrectos.' };
    }
    return { ok: true, token: data.token, username: data.username || usernameCandidate };
  };

  const handleUnifiedSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setInfoMsg(null);
    if (!status) return;

    const cleanId = identifier.trim();
    if (!cleanId || !password) {
      setLocalError('Ingresa tu usuario o correo y tu contraseña.');
      return;
    }

    const isEmailInput = cleanId.includes('@');

    // Static hosting mode (100% free hosting without Node backend): Firebase Auth handles security
    if (staticMode) {
      setBusy(true);
      try {
        const emailToUse = isEmailInput
          ? cleanId
          : cleanId.toUpperCase() === 'EDACERO' || cleanId.toUpperCase() === 'ACEROED'
          ? DEFAULT_ADMIN_EMAIL
          : '';
        if (!emailToUse) {
          setLocalError('Ingresa tu correo electrónico o el usuario EDacero.');
          return;
        }
        const cred = await signInWithEmailAndPassword(auth, emailToUse, password);
        if (!cred.user.emailVerified) {
          await sendEmailVerification(cred.user).catch(() => undefined);
          setLocalError(
            `Tu cuenta (${cred.user.email}) necesita verificación de correo para acceder a la base de datos. Revisa tu bandeja de entrada o entra con Google.`
          );
          return;
        }
        onOperatorAuthenticated('firebase-static', isEmailInput ? cred.user.displayName || 'EDacero' : cleanId);
      } catch (fbErr) {
        const code = (fbErr as { code?: string })?.code;
        const msg = fbErr instanceof Error ? fbErr.message : '';
        setLocalError(mapFirebaseAuthError(code, msg));
      } finally {
        setBusy(false);
      }
      return;
    }

    if (status.needsFirstRunSetup && !isEmailInput) {
      if (password.length < 6) {
        setLocalError('La contraseña inicial debe tener al menos 6 caracteres.');
        return;
      }
      if (password !== confirmPassword) {
        setLocalError('Las contraseñas no coinciden.');
        return;
      }
    }

    setBusy(true);
    try {
      if (!isEmailInput) {
        const opRes = await authenticateOperatorBackend(
          cleanId,
          password,
          Boolean(status.needsFirstRunSetup)
        );
        if (!opRes.ok || !opRes.token) {
          setLocalError(opRes.error || 'Usuario o contraseña incorrectos.');
          return;
        }

        if (!hasFirebaseUser) {
          try {
            const cred = await signInWithEmailAndPassword(auth, DEFAULT_ADMIN_EMAIL, password);
            if (!cred.user.emailVerified) {
              await sendEmailVerification(cred.user).catch(() => undefined);
              setLocalError(
                `Tu cuenta (${cred.user.email}) necesita verificación de correo para acceder a la base de datos. Revisa tu bandeja de entrada o entra con Google una vez.`
              );
              return;
            }
          } catch (fbErr) {
            const code = (fbErr as { code?: string })?.code;
            const msg = fbErr instanceof Error ? fbErr.message : '';
            setLocalError(mapFirebaseAuthError(code, msg));
            return;
          }
        }

        onOperatorAuthenticated(opRes.token, opRes.username || cleanId);
        return;
      }

      let activeUser = auth.currentUser;
      if (!activeUser || activeUser.email?.toLowerCase() !== cleanId.toLowerCase()) {
        try {
          const cred = await signInWithEmailAndPassword(auth, cleanId, password);
          activeUser = cred.user;
        } catch (fbErr) {
          const code = (fbErr as { code?: string })?.code;
          const msg = fbErr instanceof Error ? fbErr.message : '';
          setLocalError(mapFirebaseAuthError(code, msg));
          return;
        }
      }

      if (!activeUser.emailVerified) {
        await sendEmailVerification(activeUser).catch(() => undefined);
        setLocalError(
          `Enviamos un correo de verificación a ${activeUser.email}. Confírmalo para poder leer y guardar en la base de datos.`
        );
        return;
      }

      if (!operatorToken) {
        const opRes = await authenticateOperatorBackend(
          status.username,
          password,
          Boolean(status.needsFirstRunSetup)
        );
        if (opRes.ok && opRes.token) {
          onOperatorAuthenticated(opRes.token, opRes.username || status.username);
        } else {
          setIdentifier(status.username);
          setPassword('');
          setInfoMsg(
            `Correo ${activeUser.email} conectado. Ahora ingresa la contraseña de operador (${status.username}) para finalizar.`
          );
        }
      }
    } catch {
      setLocalError('Error de conexión con el servidor.');
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordReset = async () => {
    setLocalError(null);
    setInfoMsg(null);
    const targetEmail = identifier.includes('@') ? identifier.trim() : DEFAULT_ADMIN_EMAIL;
    try {
      await sendPasswordResetEmail(auth, targetEmail);
      setInfoMsg(
        `Si ${targetEmail} tiene acceso con contraseña habilitado, recibirás un enlace para restablecerla.`
      );
    } catch (err) {
      const code = (err as { code?: string })?.code;
      setLocalError(
        code === 'auth/operation-not-allowed'
          ? 'El proveedor Correo/Contraseña aún no está activado en Firebase Console.'
          : 'No se pudo enviar el correo de recuperación.'
      );
    }
  };

  const handleGoogleClick = async () => {
    setLocalError(null);
    setInfoMsg(null);
    setGoogleBusy(true);
    try {
      await onGoogleLogin();
    } finally {
      setGoogleBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F6FA] flex flex-col lg:flex-row">
      {/* Left Brand Showcase */}
      <div className="lg:w-[46%] bg-[#0A2558] text-white relative overflow-hidden flex flex-col justify-between p-8 lg:p-12">
        <div
          className="absolute inset-0 opacity-25 bg-cover bg-center"
          style={{ backgroundImage: "url('/assets/brand/hero-steel.png')" }}
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#061A3E]/95 via-[#0A2558]/90 to-[#0D3475]/80" />

        <div className="relative z-10">
          <div className="bg-white rounded-xl p-2 inline-block shadow-sm">
            <img
              src="/assets/aistudio/PERFIL_1_9d95eda7.jpeg"
              alt="ACERO VENTAS"
              className="h-20 sm:h-24 w-auto object-contain rounded-lg"
              referrerPolicy="no-referrer"
            />
          </div>
          <h1 className="mt-6 sm:mt-8 text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight leading-tight text-balance">
            ACERO QUE CONSTRUYE <span className="text-[#38BDF8]">CONFIANZA</span>
          </h1>
          <p className="mt-3 text-blue-100 text-sm sm:text-base max-w-md leading-relaxed">
            Plataforma integral de ventas, cotizaciones con precios editables, generación de notas PDF, control de pedidos y cobranza.
          </p>
        </div>

        <div className="relative z-10 mt-8 lg:mt-10 grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-white/15 pt-6 text-sm">
          <div>
            <p className="font-semibold text-white">Calidad de primera</p>
            <p className="text-blue-200 text-xs mt-0.5">Catálogo técnico completo</p>
          </div>
          <div>
            <p className="font-semibold text-white">Resistencia para durar</p>
            <p className="text-blue-200 text-xs mt-0.5">Respaldo persistente en nube</p>
          </div>
          <div>
            <p className="font-semibold text-white">Confianza en tu proyecto</p>
            <p className="text-blue-200 text-xs mt-0.5">Control de surtido y entregas</p>
          </div>
        </div>
      </div>

      {/* Right Authentication Panel */}
      <div className="flex-1 flex items-center justify-center p-5 sm:p-10">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 shadow-sm">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-10 h-10 rounded-xl bg-[#0A2558] text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-[#0F1E3A]">Acceso Administrativo</h2>
              <p className="text-xs text-slate-500">Ingresa con tu usuario y contraseña</p>
            </div>
          </div>

          {(authError || localError) && (
            <div className="mb-4 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed">
              {localError || authError}
            </div>
          )}

          {infoMsg && (
            <div className="mb-4 p-3.5 rounded-lg bg-blue-50 border border-blue-200 text-xs text-[#0A2558] leading-relaxed">
              {infoMsg}
            </div>
          )}

          {/* Primary Single-Step Form: Usuario / Correo y Contraseña */}
          {!operatorToken ? (
            <form onSubmit={handleUnifiedSubmit} className="space-y-3.5">
              {!staticMode && status?.needsFirstRunSetup && (
                <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs text-[#0A2558]">
                  Configuración inicial: establece la contraseña segura para el usuario{' '}
                  <strong>{status.username}</strong>.
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Usuario o correo electrónico
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    required
                    autoComplete="username"
                    className="w-full pl-9 pr-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D63D6] bg-white"
                    placeholder="EDacero o correo@ejemplo.com"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-slate-700">Contraseña</label>
                  <button
                    type="button"
                    onClick={handlePasswordReset}
                    className="text-[11px] font-medium text-[#1D63D6] hover:underline cursor-pointer"
                  >
                    ¿Olvidaste tu contraseña?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={6}
                    autoComplete="current-password"
                    className="w-full pl-9 pr-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D63D6] bg-white"
                    placeholder="Ingresa tu contraseña"
                  />
                </div>
              </div>

              {!staticMode && status?.needsFirstRunSetup && !identifier.includes('@') && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Confirmar contraseña inicial
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                      minLength={6}
                      className="w-full pl-9 pr-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D63D6] bg-white"
                      placeholder="Repite la contraseña"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={busy || !status || !firebaseReady}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-[#0A2558] hover:bg-[#0D3475] text-white text-sm font-bold rounded-xl transition-colors cursor-pointer disabled:opacity-50"
              >
                <span>
                  {busy
                    ? 'Verificando acceso...'
                    : !staticMode && status?.needsFirstRunSetup
                    ? 'Guardar contraseña y entrar'
                    : 'Iniciar Sesión'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          ) : (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
              <span>Operador {identifier} verificado. Conecta tu cuenta abajo para entrar.</span>
            </div>
          )}

          {/* Secondary Cloud Account Status / Optional Google Login */}
          <div className="mt-5 pt-5 border-t border-slate-200 space-y-2.5">
            {hasFirebaseUser ? (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
                <UserCheck className="w-4 h-4 shrink-0 text-emerald-700" />
                <span className="truncate">Nube conectada: {firebaseUserEmail}</span>
              </div>
            ) : (
              <>
                <p className="text-[11px] text-center text-slate-500">
                  O conecta directamente con tu cuenta Google autorizada
                </p>
                <button
                  type="button"
                  disabled={!firebaseReady || googleBusy}
                  onClick={handleGoogleClick}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 border border-slate-300 hover:bg-slate-50 text-[#0A2558] text-xs font-bold rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                >
                  <span>{googleBusy ? 'Conectando...' : 'Continuar con Google'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setQrOpen(true)}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 text-xs font-semibold text-[#1D63D6] hover:bg-blue-50 rounded-xl transition-colors cursor-pointer"
            >
              <QrCode className="w-4 h-4" />
              Abrir en mi celular (Código QR)
            </button>
          </div>
        </div>
      </div>
      <QrShareModal open={qrOpen} onClose={() => setQrOpen(false)} />
    </div>
  );
};
