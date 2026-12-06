import { jsPDF } from 'jspdf';
import { formatMXN } from './firebase';
import type { BusinessSettings, NoteItem, SalesNote } from '../types/acero';

async function loadImageAsDataURL(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function formatDateDisplay(iso: string): string {
  if (!iso) return '';
  const parts = iso.split('-');
  if (parts.length === 3) {
    return `${parts[2]} / ${parts[1]} / ${parts[0]}`;
  }
  return iso;
}

export async function buildSalesNotePdfDoc(
  note: SalesNote,
  items: NoteItem[],
  settings?: BusinessSettings | null
): Promise<jsPDF> {
  // Letter size in mm: 215.9 x 279.4
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'letter',
  });

  const pageW = 215.9;
  const pageH = 279.4;
  const margin = 12;
  const contentW = pageW - margin * 2;

  const navyDark: [number, number, number] = [10, 42, 94]; // #0A2A5E
  const navyMid: [number, number, number] = [21, 71, 145];
  const slateText: [number, number, number] = [15, 30, 58];
  const mutedText: [number, number, number] = [82, 98, 122];
  const lightStripe: [number, number, number] = [238, 243, 250];
  const borderBlue: [number, number, number] = [148, 173, 210];

  const [logoData, heroSteelData, footerSteelData] = await Promise.all([
    loadImageAsDataURL('/assets/aistudio/PERFIL_1_9d95eda7.jpeg'),
    loadImageAsDataURL('/assets/brand/hero-steel.png'),
    loadImageAsDataURL('/assets/brand/pdf-footer-steel.png'),
  ]);

  // Top Header Area
  if (heroSteelData) {
    pdf.addImage(heroSteelData, 'PNG', 140, 2, 76, 34);
    // White diagonal gradient mask effect on left edge of hero photo
    pdf.setFillColor(255, 255, 255);
    pdf.triangle(136, 2, 162, 2, 136, 36, 'F');
  }

  if (logoData) {
    pdf.addImage(logoData, 'JPEG', margin, 3.5, 34, 34);
  } else {
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(22);
    pdf.setTextColor(...navyDark);
    pdf.text(settings?.empresaNombre || 'ACERO VENTAS', margin, 22);
  }

  // Vertical divider line next to logo
  pdf.setDrawColor(...navyDark);
  pdf.setLineWidth(0.5);
  pdf.line(50, 7, 50, 35);

  // Slogan next to logo
  pdf.setFont('helvetica', 'bolditalic');
  pdf.setFontSize(13.5);
  pdf.setTextColor(...navyDark);
  pdf.text('ACERO QUE', 54, 15);
  pdf.text('CONSTRUYE CONFIANZA', 54, 21.5);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.5);
  pdf.setTextColor(...mutedText);
  pdf.text('Calidad de primera  •  Resistencia para durar  •  Confianza en tu proyecto', 54, 28);
  if (settings?.telefonoEmpresa || settings?.direccionEmpresa) {
    const contactLine = [settings.telefonoEmpresa, settings.direccionEmpresa].filter(Boolean).join(' | ');
    pdf.setFontSize(7);
    pdf.text(contactLine.slice(0, 75), 54, 33);
  }

  // Navy curve accent under header
  pdf.setFillColor(...navyDark);
  pdf.rect(0, 39.5, pageW, 2.2, 'F');

  // Title Banner: NOTA DE PEDIDO / COTIZACIÓN + Folio
  pdf.setFillColor(...navyDark);
  pdf.roundedRect(margin, 46, contentW, 12, 2, 2, 'F');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(14);
  pdf.setTextColor(255, 255, 255);
  const tituloDoc =
    note.modalidad === 'Cotización' ? 'COTIZACIÓN DE MATERIALES' : 'NOTA DE PEDIDO';
  pdf.text(tituloDoc, margin + 5, 53.8);

  // Folio box on right inside banner
  pdf.setFontSize(9.5);
  pdf.text('Folio:', pageW - margin - 46, 53.5);
  pdf.setFillColor(255, 255, 255);
  pdf.roundedRect(pageW - margin - 34, 48.2, 30, 7.6, 1.5, 1.5, 'F');
  pdf.setTextColor(...navyDark);
  pdf.setFont('courier', 'bold');
  pdf.setFontSize(10.5);
  pdf.text(note.folio, pageW - margin - 19, 53.3, { align: 'center' });

  // Two Side-by-Side Info Boxes: DATOS DEL CLIENTE & DATOS DE VENTA
  const boxY = 62;
  const boxH = 34;
  const colGap = 5;
  const boxW = (contentW - colGap) / 2;

  // Left box: DATOS DEL CLIENTE
  pdf.setDrawColor(...borderBlue);
  pdf.setLineWidth(0.35);
  pdf.roundedRect(margin, boxY, boxW, boxH, 1.8, 1.8, 'S');
  pdf.setFillColor(...navyDark);
  pdf.roundedRect(margin, boxY, boxW, 7.5, 1.8, 1.8, 'F');
  pdf.rect(margin, boxY + 4, boxW, 3.5, 'F');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9);
  pdf.setTextColor(255, 255, 255);
  pdf.text('DATOS DEL CLIENTE', margin + 4, boxY + 5.2);

  pdf.setFontSize(8.2);
  const leftFields: [string, string][] = [
    ['Nombre:', note.clienteNombre || '—'],
    ['Teléfono:', note.clienteTelefono || '—'],
    ['Dirección:', note.direccionEntrega || 'Recoge en sucursal / Por confirmar'],
  ];
  let ly = boxY + 13;
  for (const [label, val] of leftFields) {
    pdf.setFont('helvetica', 'bold');
    pdf.setTextColor(...navyDark);
    pdf.text(label, margin + 3.5, ly);
    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(...slateText);
    const wrapped = pdf.splitTextToSize(val, boxW - 24);
    pdf.text(wrapped.slice(0, 2), margin + 21, ly);
    ly += wrapped.length > 1 ? 8 : 6.2;
  }

  // Right box: DATOS DE VENTA
  const rightX = margin + boxW + colGap;
  pdf.setDrawColor(...borderBlue);
  pdf.roundedRect(rightX, boxY, boxW, boxH, 1.8, 1.8, 'S');
  pdf.setFillColor(...navyDark);
  pdf.roundedRect(rightX, boxY, boxW, 7.5, 1.8, 1.8, 'F');
  pdf.rect(rightX, boxY + 4, boxW, 3.5, 'F');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9);
  pdf.setTextColor(255, 255, 255);
  pdf.text('DATOS DE VENTA', rightX + 4, boxY + 5.2);

  pdf.setFontSize(8.2);
  const rightFields: [string, string][] = [
    ['Vendedor:', note.vendedorNombre || '—'],
    ['Fecha:', formatDateDisplay(note.fecha)],
    ['Modalidad:', note.modalidad],
    ['Obs. Entrega:', note.observacionesEntrega || 'Sin indicaciones especiales'],
  ];
  let ry = boxY + 13;
  for (const [label, val] of rightFields) {
    pdf.setFont('helvetica', 'bold');
    pdf.setTextColor(...navyDark);
    pdf.text(label, rightX + 3.5, ry);
    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(...slateText);
    const wrapped = pdf.splitTextToSize(val, boxW - 28);
    pdf.text(wrapped.slice(0, 2), rightX + 25, ry);
    ry += 5.5;
  }

  // Product Table
  let tableY = 101;
  const cols = [
    { label: 'CANTIDAD', w: 20, align: 'center' as const },
    { label: 'DESCRIPCIÓN DEL PRODUCTO', w: 72, align: 'left' as const },
    { label: 'CALIBRE', w: 22, align: 'center' as const },
    { label: 'MEDIDA', w: 26, align: 'center' as const },
    { label: 'PRECIO UNITARIO', w: 26, align: 'right' as const },
    { label: 'SUBTOTAL', w: 25.9, align: 'right' as const },
  ];

  const drawTableHeader = (yPos: number) => {
    pdf.setFillColor(...navyDark);
    pdf.roundedRect(margin, yPos, contentW, 8.5, 1.2, 1.2, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.6);
    pdf.setTextColor(255, 255, 255);
    let cx = margin;
    for (const col of cols) {
      if (col.align === 'center') {
        pdf.text(col.label, cx + col.w / 2, yPos + 5.5, { align: 'center' });
      } else if (col.align === 'right') {
        pdf.text(col.label, cx + col.w - 2.5, yPos + 5.5, { align: 'right' });
      } else {
        pdf.text(col.label, cx + 3, yPos + 5.5);
      }
      cx += col.w;
    }
  };

  drawTableHeader(tableY);
  tableY += 8.5;

  const minRows = Math.max(items.length, 8);
  const rowH = 7.6;

  for (let i = 0; i < minRows; i++) {
    if (tableY + rowH > pageH - 78) {
      pdf.addPage();
      tableY = 18;
      drawTableHeader(tableY);
      tableY += 8.5;
    }

    const item = items[i];
    if (i % 2 === 1) {
      pdf.setFillColor(...lightStripe);
      pdf.rect(margin, tableY, contentW, rowH, 'F');
    }

    pdf.setDrawColor(...borderBlue);
    pdf.setLineWidth(0.25);
    pdf.rect(margin, tableY, contentW, rowH, 'S');

    // Vertical column dividers
    let vx = margin;
    for (let c = 0; c < cols.length - 1; c++) {
      vx += cols[c].w;
      pdf.line(vx, tableY, vx, tableY + rowH);
    }

    if (item) {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.2);
      pdf.setTextColor(...slateText);

      let cx = margin;
      // Cantidad
      pdf.setFont('courier', 'bold');
      pdf.text(String(item.cantidad), cx + cols[0].w / 2, tableY + 5, { align: 'center' });
      cx += cols[0].w;

      // Descripcion
      pdf.setFont('helvetica', 'normal');
      const desc = pdf.splitTextToSize(item.productoNombre, cols[1].w - 4)[0] || item.productoNombre;
      pdf.text(desc, cx + 2.5, tableY + 5);
      cx += cols[1].w;

      // Calibre
      pdf.text(item.calibre || '—', cx + cols[2].w / 2, tableY + 5, { align: 'center' });
      cx += cols[2].w;

      // Medida
      pdf.text(item.medida || '—', cx + cols[3].w / 2, tableY + 5, { align: 'center' });
      cx += cols[3].w;

      // Precio unitario
      pdf.setFont('courier', 'normal');
      pdf.text(formatMXN(item.precioUnitario), cx + cols[4].w - 2.5, tableY + 5, { align: 'right' });
      cx += cols[4].w;

      // Subtotal
      pdf.setFont('courier', 'bold');
      pdf.text(formatMXN(item.subtotal), cx + cols[5].w - 2.5, tableY + 5, { align: 'right' });
    }

    tableY += rowH;
  }

  // Ensure bottom summary + signatures fit comfortably
  if (tableY > pageH - 82) {
    pdf.addPage();
    tableY = 24;
  }

  const summaryY = Math.max(tableY + 6, 176);

  // Left: OBSERVACIONES GENERALES (Client-facing ONLY — never internalNotes!)
  const obsW = 114;
  const obsH = 29;
  pdf.setDrawColor(...borderBlue);
  pdf.setLineWidth(0.35);
  pdf.roundedRect(margin, summaryY, obsW, obsH, 1.8, 1.8, 'S');
  pdf.setFillColor(...navyDark);
  pdf.roundedRect(margin, summaryY, obsW, 7.2, 1.8, 1.8, 'F');
  pdf.rect(margin, summaryY + 4, obsW, 3.2, 'F');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.setTextColor(255, 255, 255);
  pdf.text('OBSERVACIONES GENERALES', margin + 4, summaryY + 5);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.2);
  pdf.setTextColor(...slateText);
  const obsText =
    note.observacionesGenerales?.trim() ||
    'Precios expresados en Pesos Mexicanos (MXN). Sujeto a disponibilidad y confirmación.';
  const obsLines = pdf.splitTextToSize(obsText, obsW - 8);
  pdf.text(obsLines.slice(0, 4), margin + 4, summaryY + 12.5);

  // Right: Totals Table (SUBTOTAL, DESCUENTO, IVA, TOTAL)
  const totX = margin + obsW + 6;
  const totW = contentW - obsW - 6;
  const labelW = totW * 0.52;
  const valW = totW * 0.48;

  const summaryRows: { label: string; value: string; isTotal?: boolean }[] = [
    { label: 'SUBTOTAL', value: formatMXN(note.subtotal) },
    { label: 'DESCUENTO', value: formatMXN(note.descuento) },
    { label: `IVA (${note.ivaPorcentaje}%)`, value: formatMXN(note.ivaMonto) },
    { label: 'TOTAL MXN', value: formatMXN(note.total), isTotal: true },
  ];

  let sy = summaryY;
  for (const row of summaryRows) {
    const rh = row.isTotal ? 9 : 6.8;
    pdf.setFillColor(...(row.isTotal ? navyDark : navyMid));
    pdf.roundedRect(totX, sy, labelW, rh, 1.2, 1.2, 'F');
    const rowBg: [number, number, number] = row.isTotal ? lightStripe : [248, 250, 253];
    pdf.setFillColor(...rowBg);
    pdf.setDrawColor(...borderBlue);
    pdf.roundedRect(totX + labelW, sy, valW, rh, 1.2, 1.2, 'FD');

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(row.isTotal ? 9.5 : 8);
    pdf.setTextColor(255, 255, 255);
    pdf.text(row.label, totX + labelW / 2, sy + (row.isTotal ? 5.8 : 4.6), { align: 'center' });

    pdf.setFont('courier', 'bold');
    pdf.setFontSize(row.isTotal ? 10.5 : 8.5);
    pdf.setTextColor(...navyDark);
    pdf.text(row.value, totX + totW - 3, sy + (row.isTotal ? 5.8 : 4.6), { align: 'right' });

    sy += rh + 1.2;
  }

  // Footer Area with Steel Image & Signatures
  const footerBaseY = pageH - 46;
  if (footerSteelData) {
    pdf.addImage(footerSteelData, 'PNG', 0, pageH - 42, 118, 42);
  }

  // "Gracias por su preferencia"
  pdf.setFont('helvetica', 'bolditalic');
  pdf.setFontSize(14);
  pdf.setTextColor(...navyDark);
  pdf.text('Gracias por su preferencia', pageW - margin - 38, footerBaseY + 8, { align: 'center' });

  pdf.setDrawColor(...navyMid);
  pdf.setLineWidth(0.7);
  pdf.line(pageW - margin - 66, footerBaseY + 10.5, pageW - margin - 10, footerBaseY + 10.5);

  // Signature lines
  const sigY = pageH - 18;
  pdf.setDrawColor(...slateText);
  pdf.setLineWidth(0.35);
  pdf.line(126, sigY, 162, sigY);
  pdf.line(168, sigY, 204, sigY);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.8);
  pdf.setTextColor(...navyDark);
  pdf.text('Firma del Vendedor', 144, sigY + 4.5, { align: 'center' });
  pdf.text('Firma del Cliente', 186, sigY + 4.5, { align: 'center' });

  return pdf;
}

export async function downloadSalesNotePdf(
  note: SalesNote,
  items: NoteItem[],
  settings?: BusinessSettings | null
): Promise<string> {
  const pdf = await buildSalesNotePdfDoc(note, items, settings);
  const filename = `ACERO_VENTAS_${note.folio}.pdf`;
  pdf.save(filename);
  return filename;
}

export async function createSalesNotePdfBlobUrl(
  note: SalesNote,
  items: NoteItem[],
  settings?: BusinessSettings | null
): Promise<string> {
  const pdf = await buildSalesNotePdfDoc(note, items, settings);
  const blob = pdf.output('blob');
  return URL.createObjectURL(blob);
}

export function buildWhatsAppShareUrl(note: SalesNote, items: NoteItem[]): string {
  const lines: string[] = [
    `*ACERO VENTAS — ${note.modalidad.toUpperCase()}*`,
    `Folio: *${note.folio}*`,
    `Fecha: ${formatDateDisplay(note.fecha)}`,
    `Cliente: ${note.clienteNombre}`,
    `Vendedor: ${note.vendedorNombre}`,
    '',
    '*Detalle de productos:*',
  ];

  for (const item of items) {
    lines.push(
      `• ${item.cantidad} x ${item.productoNombre} (${item.calibre} | ${item.medida}) — ${formatMXN(item.precioUnitario)} c/u = *${formatMXN(item.subtotal)}*`
    );
  }

  lines.push('');
  lines.push(`Subtotal: ${formatMXN(note.subtotal)}`);
  if (note.descuento > 0) {
    lines.push(`Descuento: -${formatMXN(note.descuento)}`);
  }
  if (note.ivaMonto > 0) {
    lines.push(`IVA (${note.ivaPorcentaje}%): ${formatMXN(note.ivaMonto)}`);
  }
  lines.push(`*TOTAL: ${formatMXN(note.total)} MXN*`);

  if (note.observacionesGenerales) {
    lines.push(`Obs: ${note.observacionesGenerales}`);
  }

  lines.push('', '_ACERO QUE CONSTRUYE CONFIANZA_');

  const digits = (note.clienteTelefono || '').replace(/\D/g, '');
  const phonePrefix = digits.length >= 10 ? (digits.length === 10 ? `52${digits}` : digits) : '';
  const encoded = encodeURIComponent(lines.join('\n'));
  return phonePrefix ? `https://wa.me/${phonePrefix}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}
