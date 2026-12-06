import React, { useState } from 'react';
import { KeyRound, Save, Check, Shield, UserCheck, QrCode } from 'lucide-react';
import {
  EmailAuthProvider,
  linkWithCredential,
  sendPasswordResetEmail,
  type User,
} from 'firebase/auth';
import { auth } from '../lib/firebase';
import { updateBusinessSettings } from '../lib/firestoreService';
import { QrSharePanel } from './QrShareModal';
import type { BusinessSettings } from '../types/acero';

interface SettingsViewProps {
  firebaseUser: User;
  settings: BusinessSettings | null;
  operatorToken: string | null;
  operatorName: string;
  userEmail: string;
  onRefresh: () => Promise<void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  firebaseUser,
  settings,
  operatorToken,
  operatorName,
  userEmail,
  onRefresh,
}) => {
  const [empresaNombre, setEmpresaNombre] = useState(settings?.empresaNombre || 'ACERO VENTAS');
  const [eslogan, setEslogan] = useState(
    settings?.eslogan || 'ACERO QUE CONSTRUYE CONFIANZA'
  );
  const [telefonoEmpresa, setTelefonoEmpresa] = useState(settings?.telefonoEmpresa || '');
  const [direccionEmpresa, setDireccionEmpresa] = useState(settings?.direccionEmpresa || '');
  const [prefijoFolio, setPrefijoFolio] = useState(settings?.prefijoFolio || 'AV');
  const [ivaPorDefecto, setIvaPorDefecto] = useState(String(settings?.ivaPorDefecto ?? 16));
  const [savingBiz, setSavingBiz] = useState(false);
  const [bizMsg, setBizMsg] = useState<string | null>(null);

  // Password change state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [pwdSuccess, setPwdSuccess] = useState<string | null>(null);

  // Direct email/password linking state
  const [linkPwd, setLinkPwd] = useState('');
  const [linkingPwd, setLinkingPwd] = useState(false);
  const [linkMsg, setLinkMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [hasPasswordProvider, setHasPasswordProvider] = useState(() =>
    firebaseUser.providerData.some((p) => p.providerId === 'password')
  );

  const handleSaveBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBiz(true);
    setBizMsg(null);
    try {
      await updateBusinessSettings({
        empresaNombre: empresaNombre.trim() || 'ACERO VENTAS',
        eslogan: eslogan.trim() || 'ACERO QUE CONSTRUYE CONFIANZA',
        telefonoEmpresa: telefonoEmpresa.trim(),
        direccionEmpresa: direccionEmpresa.trim(),
        prefijoFolio: prefijoFolio.trim().toUpperCase() || 'AV',
        ivaPorDefecto: Math.max(0, Math.min(100, Number(ivaPorDefecto) || 0)),
      });
      await onRefresh();
      setBizMsg('Configuración comercial guardada en Firestore.');
    } finally {
      setSavingBiz(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError(null);
    setPwdSuccess(null);

    if (newPassword.length < 6) {
      setPwdError('La nueva contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdError('La confirmación de contraseña no coincide.');
      return;
    }
    if (!operatorToken) {
      setPwdError('Sesión de operador no activa.');
      return;
    }

    setSavingPwd(true);
    try {
      const res = await fetch('/api/admin-auth/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${operatorToken}`,
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setPwdError(data.error || 'No se pudo cambiar la contraseña.');
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwdSuccess(data.message || 'Contraseña actualizada correctamente.');
    } catch {
      setPwdError('Error de conexión con el servidor.');
    } finally {
      setSavingPwd(false);
    }
  };

  const handleLinkDirectPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLinkMsg(null);
    if (!firebaseUser.email) {
      setLinkMsg({ type: 'err', text: 'La cuenta activa no tiene correo electrónico.' });
      return;
    }
    if (linkPwd.length < 6) {
      setLinkMsg({ type: 'err', text: 'La contraseña debe tener al menos 6 caracteres.' });
      return;
    }
    setLinkingPwd(true);
    try {
      const cred = EmailAuthProvider.credential(firebaseUser.email, linkPwd);
      await linkWithCredential(firebaseUser, cred);
      setHasPasswordProvider(true);
      setLinkPwd('');
      setLinkMsg({
        type: 'ok',
        text: `¡Listo! Ahora puedes iniciar sesión en tu celular o PC directo con ${operatorName} (o ${firebaseUser.email}) y esta contraseña, sin usar Google.`,
      });
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/provider-already-linked') {
        setHasPasswordProvider(true);
        setLinkMsg({
          type: 'ok',
          text: 'Esta cuenta ya tiene acceso directo con usuario y contraseña habilitado.',
        });
      } else if (code === 'auth/operation-not-allowed') {
        setLinkMsg({
          type: 'err',
          text: 'Primero habilita "Correo electrónico/contraseña" en Firebase Console (Authentication → Sign-in method) y vuelve a intentarlo.',
        });
      } else if (code === 'auth/requires-recent-login') {
        setLinkMsg({
          type: 'err',
          text: 'Cierra sesión y vuelve a entrar con Google para confirmar tu identidad antes de vincular la contraseña.',
        });
      } else {
        setLinkMsg({
          type: 'err',
          text: err instanceof Error ? err.message : 'No se pudo vincular la contraseña.',
        });
      }
    } finally {
      setLinkingPwd(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-2xl p-5">
        <h1 className="text-xl font-bold text-[#0A2558]">Configuración del Sistema</h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          Administra datos comerciales del PDF, folios consecutivos y seguridad de acceso del operador {operatorName}.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Business Settings */}
        <form
          onSubmit={handleSaveBusiness}
          className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3.5"
        >
          <h2 className="text-base font-bold text-[#0A2558]">Datos Comerciales y Folios</h2>

          {bizMsg && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
              <Check className="w-4 h-4 shrink-0" />
              <span>{bizMsg}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nombre comercial
            </label>
            <input
              type="text"
              value={empresaNombre}
              onChange={(e) => setEmpresaNombre(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Eslogan</label>
            <input
              type="text"
              value={eslogan}
              onChange={(e) => setEslogan(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Teléfono de sucursal
              </label>
              <input
                type="text"
                value={telefonoEmpresa}
                onChange={(e) => setTelefonoEmpresa(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Prefijo de folio
              </label>
              <input
                type="text"
                maxLength={10}
                value={prefijoFolio}
                onChange={(e) => setPrefijoFolio(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Dirección comercial (aparece en encabezado PDF)
            </label>
            <input
              type="text"
              value={direccionEmpresa}
              onChange={(e) => setDireccionEmpresa(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                IVA por defecto (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={ivaPorDefecto}
                onChange={(e) => setIvaPorDefecto(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Último folio emitido
              </label>
              <div className="px-3 py-2 text-sm font-mono-num bg-slate-50 border border-slate-200 rounded-lg text-slate-700">
                {settings?.folioActual ?? 0}
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={savingBiz}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0A2558] hover:bg-[#0D3475] text-white text-xs font-bold rounded-xl cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {savingBiz ? 'Guardando...' : 'Guardar Configuración'}
          </button>
        </form>

        {/* Security & Password Change */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <Shield className="w-5 h-5 text-[#0A2558]" />
            <h2 className="text-base font-bold text-[#0A2558]">Seguridad y Cambio de Contraseña</h2>
          </div>

          <div className="p-3.5 rounded-xl bg-[#F8FAFD] border border-slate-200 text-xs space-y-1">
            <p>
              <strong>Operador activo:</strong> {operatorName}
            </p>
            <p>
              <strong>Cuenta en nube verificada:</strong> {userEmail}
            </p>
          </div>

          {pwdError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {pwdError}
            </div>
          )}
          {pwdSuccess && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
              <Check className="w-4 h-4 shrink-0" />
              <span>{pwdSuccess}</span>
            </div>
          )}

          {operatorToken && operatorToken !== 'firebase-static' ? (
            <form onSubmit={handleChangePassword} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Contraseña actual
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nueva contraseña (mínimo 6 caracteres)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Confirmar nueva contraseña
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <button
                type="submit"
                disabled={savingPwd}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#1D63D6] hover:bg-[#1552B8] text-white text-xs font-bold rounded-xl cursor-pointer disabled:opacity-50"
              >
                <KeyRound className="w-4 h-4" />
                {savingPwd ? 'Actualizando...' : 'Actualizar Contraseña'}
              </button>
            </form>
          ) : (
            <div className="space-y-2.5">
              <p className="text-xs text-slate-600">
                Sesión en modo nube directo (alojamiento gratuito). Puedes restablecer o cambiar tu contraseña recibiendo un enlace oficial en <strong>{userEmail}</strong>.
              </p>
              <button
                type="button"
                disabled={savingPwd || !userEmail}
                onClick={async () => {
                  setPwdError(null);
                  setPwdSuccess(null);
                  setSavingPwd(true);
                  try {
                    await sendPasswordResetEmail(auth, userEmail);
                    setPwdSuccess(`Enviamos un enlace de cambio de contraseña a ${userEmail}.`);
                  } catch {
                    setPwdError('No se pudo enviar el correo de cambio de contraseña.');
                  } finally {
                    setSavingPwd(false);
                  }
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#1D63D6] hover:bg-[#1552B8] text-white text-xs font-bold rounded-xl cursor-pointer disabled:opacity-50"
              >
                <KeyRound className="w-4 h-4" />
                {savingPwd ? 'Enviando enlace...' : 'Enviar enlace de cambio de contraseña'}
              </button>
            </div>
          )}

          {/* Direct Password Linking for Google-free mobile login */}
          <div className="pt-4 border-t border-slate-200 space-y-2.5">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-[#0A2558]" />
              <h3 className="text-sm font-bold text-[#0A2558]">
                Acceso directo en celular/PC sin Google
              </h3>
            </div>

            {hasPasswordProvider ? (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
                <Check className="w-4 h-4 shrink-0" />
                <span>
                  Activado: puedes entrar directo con <strong>{operatorName}</strong> o{' '}
                  <strong>{userEmail}</strong> y tu contraseña.
                </span>
              </div>
            ) : (
              <form onSubmit={handleLinkDirectPassword} className="space-y-2.5">
                <p className="text-xs text-slate-600">
                  Vincula tu contraseña de operador (<strong>{operatorName}</strong>) a{' '}
                  <strong>{userEmail}</strong> para iniciar sesión en un solo paso en cualquier celular.
                </p>
                {linkMsg && (
                  <div
                    className={`p-3 rounded-lg border text-xs ${
                      linkMsg.type === 'ok'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-red-50 border-red-200 text-red-700'
                    }`}
                  >
                    {linkMsg.text}
                  </div>
                )}
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={linkPwd}
                    onChange={(e) => setLinkPwd(e.target.value)}
                    placeholder="Ingresa tu contraseña de ACERO VENTAS"
                    className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <button
                    type="submit"
                    disabled={linkingPwd}
                    className="px-4 py-2 bg-[#0A2558] hover:bg-[#0D3475] text-white text-xs font-bold rounded-lg whitespace-nowrap cursor-pointer disabled:opacity-50"
                  >
                    {linkingPwd ? 'Vinculando...' : 'Activar acceso directo'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* QR Code Share Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2.5">
          <QrCode className="w-5 h-5 text-[#0A2558]" />
          <div>
            <h2 className="text-base font-bold text-[#0A2558]">
              Código QR para Abrir en Celular y Compartir
            </h2>
            <p className="text-xs text-slate-500">
              Escanea directamente o descarga el QR en PNG para pegarlo en sucursal o compartirlo.
            </p>
          </div>
        </div>
        <QrSharePanel />
      </div>
    </div>
  );
};
