import React, { useEffect, useRef, useState } from 'react';
import { Download, Printer, MessageCircle, X, FileText } from 'lucide-react';
import {
  buildWhatsAppShareUrl,
  createSalesNotePdfBlobUrl,
  downloadSalesNotePdf,
} from '../lib/pdfGenerator';
import type { BusinessSettings, NoteItem, SalesNote } from '../types/acero';

interface PdfPreviewModalProps {
  note: SalesNote;
  items: NoteItem[];
  settings: BusinessSettings | null;
  onClose: () => void;
}

export const PdfPreviewModal: React.FC<PdfPreviewModalProps> = ({
  note,
  items,
  settings,
  onClose,
}) => {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  useEffect(() => {
    let active = true;
    let generatedUrl: string | null = null;
    setLoading(true);

    createSalesNotePdfBlobUrl(note, items, settings)
      .then((url) => {
        if (!active) {
          URL.revokeObjectURL(url);
          return;
        }
        generatedUrl = url;
        setBlobUrl(url);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (generatedUrl) URL.revokeObjectURL(generatedUrl);
    };
  }, [note, items, settings]);

  const handleDownload = async () => {
    await downloadSalesNotePdf(note, items, settings);
  };

  const handlePrint = () => {
    if (iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.focus();
      iframeRef.current.contentWindow.print();
    } else {
      window.print();
    }
  };

  const waUrl = buildWhatsAppShareUrl(note, items);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6">
      <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-5xl h-[90vh] flex flex-col overflow-hidden shadow-xl">
        <div className="px-5 py-3.5 bg-[#0A2558] text-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileText className="w-5 h-5 text-[#38BDF8] shrink-0" />
            <div className="truncate">
              <h3 className="text-sm sm:text-base font-bold truncate">
                {note.modalidad} {note.folio} — {note.clienteNombre}
              </h3>
              <p className="text-xs text-blue-200">Documento tamaño carta (sin observaciones internas)</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#1D63D6] hover:bg-[#2572F0] text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Descargar PDF
            </button>
            <button
              type="button"
              onClick={handlePrint}
              disabled={!blobUrl}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-white/15 hover:bg-white/25 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <Printer className="w-3.5 h-3.5" />
              Imprimir
            </button>
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              Compartir por WhatsApp
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar vista previa"
              className="p-2 rounded-lg hover:bg-white/15 text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 bg-slate-100 p-2 sm:p-4 overflow-hidden flex flex-col gap-2">
          {!loading && blobUrl && (
            <div className="md:hidden bg-white border border-blue-200 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-[#0A2558] shrink-0">
              <span>En celular puedes descargar el archivo para abrirlo o compartirlo completo.</span>
              <button
                type="button"
                onClick={handleDownload}
                className="px-3 py-1.5 bg-[#0A2558] text-white font-bold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                Descargar
              </button>
            </div>
          )}
          {loading ? (
            <div className="h-full flex items-center justify-center text-sm text-slate-600">
              Generando documento PDF oficial de ACERO VENTAS...
            </div>
          ) : blobUrl ? (
            <iframe
              ref={iframeRef}
              src={blobUrl}
              title={`PDF ${note.folio}`}
              className="w-full flex-1 rounded-lg border border-slate-200 bg-white"
            />
          ) : (
            <div className="h-full flex items-center justify-center text-sm text-slate-600">
              No se pudo mostrar la vista previa en este navegador. Usa el botón Descargar PDF.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
