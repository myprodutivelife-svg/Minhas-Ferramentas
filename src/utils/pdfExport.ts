import { CustomChord, SongChart } from '../types/music';
import { transposeSymbol } from './musicTheory';
import {
  generateInitialPdfLayout,
  getColorRgb,
  getPageDimensions,
  PdfCanvasPage,
  PdfOrientation,
  PdfPaper,
} from './pdfLayout';

export interface PdfExportOptions {
  paper: PdfPaper;
  orientation: PdfOrientation;
  includePiano: boolean;
  includeMeta: boolean;
  transposeOffset: number;
  customChords: CustomChord[];
}

// Convert unicode music symbols to standard WinAnsi / ASCII-safe text for PDF Type1 Helvetica
function toPdfText(str: string): string {
  return str
    .replace(/Δ/g, 'maj')
    .replace(/ø/g, 'm7b5')
    .replace(/°/g, 'dim')
    .replace(/♯/g, '#')
    .replace(/♭/g, 'b')
    .replace(/𝄫/g, 'bb')
    .replace(/·/g, '-')
    .replace(/—/g, '-')
    .replace(/–/g, '-')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
}

function escapePdfString(str: string): string {
  return toPdfText(str)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

export function exportPdfLayoutToFile(
  song: SongChart,
  layoutPages: PdfCanvasPage[],
  options: Pick<PdfExportOptions, 'paper' | 'orientation' | 'transposeOffset'>
): string {
  const { paper, orientation, transposeOffset } = options;
  const { pageW, pageH } = getPageDimensions(paper, orientation);
  const transposedKey = transposeSymbol(song.key, transposeOffset);

  const pageStreams: string[] = layoutPages.map((page) => {
    const cmds: string[] = [];

    const pushText = (
      x: number,
      pdfY: number,
      text: string,
      size: number,
      font: 'F1' | 'F2' | 'F3' = 'F1',
      rgb = '0.094 0.110 0.106'
    ) => {
      cmds.push(
        `BT /${font} ${size} Tf ${rgb} rg 1 0 0 1 ${x.toFixed(2)} ${pdfY.toFixed(2)} Tm (${escapePdfString(text)}) Tj ET`
      );
    };

    const drawLine = (
      x1: number,
      pdfY1: number,
      x2: number,
      pdfY2: number,
      width = 0.8,
      rgb = '0.094 0.110 0.106'
    ) => {
      cmds.push(
        `${width} w ${rgb} RG ${x1.toFixed(2)} ${pdfY1.toFixed(2)} m ${x2.toFixed(2)} ${pdfY2.toFixed(2)} l S`
      );
    };

    const drawRect = (x: number, pdfY: number, w: number, h: number, fillRgb: string) => {
      cmds.push(
        `${fillRgb} rg ${x.toFixed(2)} ${pdfY.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`
      );
    };

    page.items.forEach((item) => {
      if (item.kind === 'text') {
        const font: 'F1' | 'F2' | 'F3' =
          item.fontFamily === 'mono' ? 'F3' : item.bold ? 'F2' : 'F1';
        const rgb = getColorRgb(item.color);
        const pdfY = pageH - item.y;
        let x = item.x;
        if (item.align === 'middle') {
          x -= item.text.length * item.fontSize * 0.27;
        } else if (item.align === 'end') {
          x -= item.text.length * item.fontSize * 0.54;
        }
        pushText(x, pdfY, item.text, item.fontSize, font, rgb);
      } else if (item.kind === 'badge') {
        const bgRgb = getColorRgb(item.bgColor);
        const txtRgb = getColorRgb(item.textColor);
        const pdfBottomY = pageH - item.y - item.h;
        drawRect(item.x, pdfBottomY, item.w, item.h, bgRgb);
        const txtY = pdfBottomY + Math.max(2, (item.h - item.fontSize * 0.72) / 2);
        pushText(item.x + 4, txtY, item.text, item.fontSize, 'F2', txtRgb);
      } else if (item.kind === 'line') {
        const rgb = getColorRgb(item.color);
        const y1 = pageH - item.y;
        const x2 = item.x + item.dx;
        const y2 = pageH - (item.y + item.dy);
        drawLine(item.x, y1, x2, y2, item.strokeWidth, rgb);

        if (item.doubleLine) {
          const isVertical = Math.abs(item.dx) < Math.abs(item.dy);
          if (isVertical) {
            const offset = item.dotsSide === 'right' ? 2.8 : -2.8;
            drawLine(item.x + offset, y1, x2 + offset, y2, 0.7, rgb);
            if (item.dotsSide) {
              const midY = (y1 + y2) / 2 - 4;
              const dotX = item.dotsSide === 'right' ? item.x + 5.2 : item.x - 8;
              pushText(dotX, midY, ':', 11, 'F2', rgb);
            }
          } else {
            drawLine(item.x, y1 - 2.6, x2, y2 - 2.6, 0.7, rgb);
          }
        }
      } else if (item.kind === 'rhythm') {
        const rgb = getColorRgb(item.color);
        const nx = item.x;
        const staffY = pageH - item.y;
        const s = item.scale || 1;
        const vs = s * (item.vScale || 1.35);
        const rs = s * 1.24;
        const rvs = vs * 1.22;
        const strokeW = Number(Math.max(0.95, 0.95 * s).toFixed(2));
        const restStrokeW = Number(Math.max(0.95, 0.95 * rs).toFixed(2));
        const qRestStrokeW = Number(Math.max(1.1, 1.1 * rs).toFixed(2));

        if (!item.isRest) {
          const hollow = item.figure === 'whole' || item.figure === 'half';
          const fillOp = hollow ? 'S' : 'f';
          cmds.push(
            `${strokeW} w ${rgb} RG ${rgb} rg ${(nx - 3 * s).toFixed(2)} ${(staffY - 2.4 * vs).toFixed(2)} m ${(nx + 0.5 * s).toFixed(2)} ${(staffY + 2.6 * vs).toFixed(2)} l ${(nx + 3.2 * s).toFixed(2)} ${(staffY + 2.0 * vs).toFixed(2)} l ${(nx - 0.3 * s).toFixed(2)} ${(staffY - 3.0 * vs).toFixed(2)} l h ${fillOp}`
          );
          if (item.figure !== 'whole') {
            const sx = nx + 2.9 * s;
            drawLine(sx, staffY + 1.8 * vs, sx, staffY + 13 * vs, strokeW, rgb);
            if (item.figure === 'eighth' || item.figure === 'sixteenth') {
              drawLine(sx, staffY + 13 * vs, sx + 3.4 * s, staffY + 9.4 * vs, strokeW, rgb);
            }
            if (item.figure === 'sixteenth') {
              drawLine(sx, staffY + 10.2 * vs, sx + 3.4 * s, staffY + 6.6 * vs, strokeW, rgb);
            }
          }
          if (item.accent) {
            const ay = staffY + 16.5 * vs;
            drawLine(nx - 3 * s, ay + 2, nx + 2.5 * s, ay, strokeW, rgb);
            drawLine(nx + 2.5 * s, ay, nx - 3 * s, ay - 2, strokeW, rgb);
          }
          if (item.dotted) {
            drawRect(nx + 4.4 * s, staffY + 0.5 * vs, 1.5 * s, 1.5 * vs, rgb);
          }
        } else {
          if (item.figure === 'whole') {
            drawRect(nx - 3.2 * rs, staffY - 2.6 * rvs, 6.4 * rs, 2.6 * rvs, rgb);
          } else if (item.figure === 'half') {
            drawRect(nx - 3.2 * rs, staffY, 6.4 * rs, 2.6 * rvs, rgb);
          } else if (item.figure === 'quarter') {
            drawLine(nx - 1.1 * rs, staffY + 5.5 * rvs, nx + 1.6 * rs, staffY + 2.2 * rvs, qRestStrokeW, rgb);
            drawLine(nx + 1.6 * rs, staffY + 2.2 * rvs, nx - 1.6 * rs, staffY - 1.2 * rvs, qRestStrokeW, rgb);
            drawLine(nx - 1.6 * rs, staffY - 1.2 * rvs, nx + 1.3 * rs, staffY - 4.5 * rvs, qRestStrokeW, rgb);
          } else {
            drawLine(nx + 1.5 * rs, staffY + 4.4 * rvs, nx - 1 * rs, staffY - 4.4 * rvs, restStrokeW, rgb);
            drawRect(nx - 2 * rs, staffY + 2.6 * rvs, 1.8 * rs, 1.8 * rvs, rgb);
            if (item.figure === 'sixteenth') {
              drawRect(nx - 2.6 * rs, staffY - 0.4 * rvs, 1.8 * rs, 1.8 * rvs, rgb);
            }
          }
          if (item.dotted) {
            drawRect(nx + 4 * rs, staffY + 0.5 * rvs, 1.4 * rs, 1.4 * rvs, rgb);
          }
        }
      }
    });

    return cmds.join('\n');
  });

  const pdfBytes = assemblePdfDocument(pageStreams, pageW, pageH);
  const safeSlug =
    song.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'cifra';
  const filename = `${safeSlug}-tom-${toPdfText(transposedKey)}.pdf`;

  const blob = new Blob([pdfBytes.slice().buffer], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);

  return filename;
}

export function exportSongToPdf(song: SongChart, options: PdfExportOptions): string {
  const layoutPages = generateInitialPdfLayout(song, options);
  return exportPdfLayoutToFile(song, layoutPages, options);
}

function assemblePdfDocument(pageStreams: string[], pageW: number, pageH: number): Uint8Array {
  const objects: string[] = [];
  // 1: Catalog, 2: Pages, 3: F1 Helvetica, 4: F2 Helvetica-Bold, 5: F3 Courier
  objects.push('1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj');

  const firstPageObjNum = 6;
  const pageRefs = pageStreams.map((_, i) => `${firstPageObjNum + i * 2} 0 R`).join(' ');
  objects.push(
    `2 0 obj << /Type /Pages /Kids [ ${pageRefs} ] /Count ${pageStreams.length} >> endobj`
  );
  objects.push(
    '3 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >> endobj'
  );
  objects.push(
    '4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >> endobj'
  );
  objects.push(
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >> endobj'
  );

  pageStreams.forEach((stream, i) => {
    const pageObj = firstPageObjNum + i * 2;
    const contentObj = pageObj + 1;
    objects.push(
      `${pageObj} 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW.toFixed(2)} ${pageH.toFixed(2)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> /Contents ${contentObj} 0 R >> endobj`
    );
    objects.push(
      `${contentObj} 0 obj << /Length ${stream.length} >> stream\n${stream}\nendstream endobj`
    );
  });

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  objects.forEach((obj) => {
    offsets.push(pdf.length);
    pdf += obj + '\n';
  });

  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  const encoder = new TextEncoder();
  return encoder.encode(pdf);
}
