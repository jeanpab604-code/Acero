import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { QrCode, Copy, Check, Download, X, Smartphone } from 'lucide-react';

export const DEFAULT_DEV_APP_URL =
  'https://ais-dev-sylckcuuwrocvz7e5zchv4-862048406466.us-east1.run.app';
export const DEFAULT_SHARED_APP_URL =
  'https://ais-pre-sylckcuuwrocvz7e5zchv4-862048406466.us-east1.run.app';

interface QrSharePanelProps {
  compact?: boolean;
}

export const QrSharePanel: React.FC<QrSharePanelProps> = ({ compact = false }) => {
  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const initialActiveUrl =
    currentOrigin && !currentOrigin.includes('localhost') && !currentOrigin.includes('127.0.0.1')
      ? currentOrigin
      : DEFAULT_DEV_APP_URL;

  const [targetUrl, setTargetUrl] = useState<string>(initialActiveUrl);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    const urlToEncode = targetUrl.trim() || initialActiveUrl;

    QRCode.toDataURL(urlToEncode, {
      width: 600,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0A2558',
        light: '#FFFFFF',
      },
    })
      .then((dataUrl) => {
        if (active) setQrDataUrl(dataUrl);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [targetUrl, initialActiveUrl]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(targetUrl.trim() || initialActiveUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = 'ACERO_VENTAS_QR.png';
    link.click();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row items-center gap-5">
        {/* QR Image Box */}
        <div className="bg-white border-2 border-[#0A2558]/20 rounded-2xl p-3 shadow-xs shrink-0 flex flex-col items-center">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt="Código QR ACERO VENTAS"
              className={compact ? 'w-44 h-44 object-contain' : 'w-48 h-48 object-contain'}
            />
          ) : (
            <div className="w-44 h-44 flex items-center justify-center text-xs text-slate-400">
              Generando QR...
            </div>
          )}
          <span className="mt-1.5 text-[11px] font-bold text-[#0A2558] tracking-wide">
            ACERO VENTAS
          </span>
        </div>

        {/* Instructions & Actions */}
        <div className="flex-1 min-w-0 w-full space-y-3">
          <div className="flex items-start gap-2 text-xs text-slate-600 leading-relaxed">
            <Smartphone className="w-4 h-4 text-[#1D63D6] shrink-0 mt-0.5" />
            <p>
              Escanea este código con tu <strong>celular o tablet</strong>. Para uso inmediato con tu cuenta usa el <strong>enlace activo</strong>; para compartir con más personas, activa primero el botón <strong>Share / Publicar</strong> en AI Studio y elige <strong>Enlace compartido</strong>.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setTargetUrl(initialActiveUrl)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                targetUrl === initialActiveUrl
                  ? 'bg-[#0A2558] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Enlace activo (tu celular)
            </button>
            <button
              type="button"
              onClick={() => setTargetUrl(DEFAULT_SHARED_APP_URL)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                targetUrl === DEFAULT_SHARED_APP_URL
                  ? 'bg-[#0A2558] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Enlace compartido (Share)
            </button>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Enlace del código QR
            </label>
            <input
              type="url"
              value={targetUrl}
              onChange={(e) => setTargetUrl(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono-num border border-slate-300 rounded-lg bg-slate-50 text-slate-800"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 hover:bg-slate-50 text-[#0A2558] text-xs font-bold rounded-xl cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Enlace copiado' : 'Copiar enlace'}
            </button>

            <button
              type="button"
              disabled={!qrDataUrl}
              onClick={handleDownloadQr}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0A2558] hover:bg-[#0D3475] text-white text-xs font-bold rounded-xl cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              Descargar QR (PNG)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface QrShareModalProps {
  open: boolean;
  onClose: () => void;
}

export const QrShareModal: React.FC<QrShareModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-xl max-h-[92vh] flex flex-col overflow-hidden shadow-xl">
        <div className="px-5 py-3.5 bg-[#0A2558] text-white flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <QrCode className="w-5 h-5 text-[#38BDF8]" />
            <h3 className="text-sm sm:text-base font-bold">
              Código QR — Abrir en Celular y Compartir
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar código QR"
            className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto">
          <QrSharePanel compact />
        </div>
      </div>
    </div>
  );
};
