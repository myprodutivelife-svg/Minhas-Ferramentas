import { RhythmFigure, SongChart } from '../types/music';
import { NOTE_NAMES, parseChord, resolveBarChordSymbol, transposeSymbol } from './musicTheory';
import { buildRhythmTimeline, getBarCapacityUnits, getEffectiveBarTimeSig } from './rhythm';
import { CustomChord } from '../types/music';

export type PdfPaper = 'A4' | 'Carta';
export type PdfOrientation = 'Retrato' | 'Paisagem';
export type PdfColorToken = 'ink' | 'primary' | 'secondary' | 'muted' | 'white';
export type PdfFontFamily = 'sans' | 'serif' | 'mono';

export interface PdfCanvasTextItem {
  kind: 'text';
  id: string;
  label: string;
  barIdx?: number;
  text: string;
  x: number;
  y: number; // baseline Y from top of page (pt)
  fontSize: number;
  fontFamily: PdfFontFamily;
  bold?: boolean;
  color: PdfColorToken;
  align?: 'start' | 'middle' | 'end';
  editable?: boolean;
}

export interface PdfCanvasBadgeItem {
  kind: 'badge';
  id: string;
  label: string;
  barIdx?: number;
  text: string;
  x: number; // top-left X
  y: number; // top-left Y
  w: number;
  h: number;
  fontSize: number;
  bgColor: PdfColorToken;
  textColor: PdfColorToken;
}

export interface PdfCanvasLineItem {
  kind: 'line';
  id: string;
  label: string;
  barIdx?: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  strokeWidth: number;
  color: PdfColorToken;
  doubleLine?: boolean;
  dotsSide?: 'left' | 'right';
}

export interface PdfCanvasRhythmItem {
  kind: 'rhythm';
  id: string;
  label: string;
  barIdx?: number;
  x: number;
  y: number; // staff line center Y from top of page (pt)
  figure: RhythmFigure;
  isRest: boolean;
  dotted?: boolean;
  accent?: boolean;
  scale?: number;
  vScale?: number;
  color: PdfColorToken;
}

export type PdfCanvasItem =
  | PdfCanvasTextItem
  | PdfCanvasBadgeItem
  | PdfCanvasLineItem
  | PdfCanvasRhythmItem;

export interface PdfCanvasPage {
  id: string;
  items: PdfCanvasItem[];
}

export interface PdfLayoutOptions {
  paper: PdfPaper;
  orientation: PdfOrientation;
  includePiano: boolean;
  includeMeta: boolean;
  transposeOffset: number;
  customChords: CustomChord[];
}

export function getPageDimensions(paper: PdfPaper, orientation: PdfOrientation): { pageW: number; pageH: number } {
  const baseW = paper === 'A4' ? 595.28 : 612;
  const baseH = paper === 'A4' ? 841.89 : 792;
  return orientation === 'Paisagem'
    ? { pageW: baseH, pageH: baseW }
    : { pageW: baseW, pageH: baseH };
}

export function getColorHex(token: PdfColorToken): string {
  switch (token) {
    case 'primary':
      return '#005147';
    case 'secondary':
      return '#A23E18';
    case 'muted':
      return '#404945';
    case 'white':
      return '#FFFFFF';
    case 'ink':
    default:
      return '#181C1B';
  }
}

export function getColorRgb(token: PdfColorToken): string {
  switch (token) {
    case 'primary':
      return '0.000 0.318 0.278';
    case 'secondary':
      return '0.635 0.243 0.094';
    case 'muted':
      return '0.251 0.286 0.271';
    case 'white':
      return '1.000 1.000 1.000';
    case 'ink':
    default:
      return '0.094 0.110 0.106';
  }
}

export function generateInitialPdfLayout(
  song: SongChart,
  options: PdfLayoutOptions
): PdfCanvasPage[] {
  const { paper, orientation, includePiano, includeMeta, transposeOffset, customChords } = options;
  const { pageW, pageH } = getPageDimensions(paper, orientation);

  const margin = 42;
  const contentW = pageW - margin * 2;
  const cols = 4;
  const colW = contentW / cols;
  const rowH = 40;

  const pages: PdfCanvasPage[] = [];
  let items: PdfCanvasItem[] = [];
  const transposedKey = transposeSymbol(song.key, transposeOffset);

  const addHeader = (isFirstPage: boolean): number => {
    const topY = margin;
    if (isFirstPage) {
      if (includeMeta) {
        items.push({
          kind: 'text',
          id: `meta-style-p${pages.length + 1}`,
          label: 'Estilo da música',
          text: `No estilo de: ${song.style}`,
          x: margin,
          y: topY + 10,
          fontSize: 9,
          fontFamily: 'sans',
          color: 'muted',
          editable: true,
        });
      }
      items.push({
        kind: 'text',
        id: `meta-title-p${pages.length + 1}`,
        label: 'Título da música',
        text: song.title,
        x: margin,
        y: topY + 32,
        fontSize: 22,
        fontFamily: 'serif',
        bold: true,
        color: 'ink',
        editable: true,
      });
      if (includeMeta) {
        items.push({
          kind: 'text',
          id: `meta-info-p${pages.length + 1}`,
          label: 'Tom, BPM e Compasso',
          text: `Tom ${transposedKey}  |  ${song.bpm} BPM  |  ${song.timeSig}  |  ${song.bars.length} compassos`,
          x: margin,
          y: topY + 48,
          fontSize: 9.5,
          fontFamily: 'mono',
          color: 'primary',
          editable: true,
        });
      }
      items.push({
        kind: 'line',
        id: `header-divider-p${pages.length + 1}`,
        label: 'Linha do cabeçalho',
        x: margin,
        y: topY + 58,
        dx: contentW,
        dy: 0,
        strokeWidth: 0.8,
        color: 'muted',
      });
      return topY + 84;
    } else {
      items.push({
        kind: 'text',
        id: `meta-cont-p${pages.length + 1}`,
        label: 'Cabeçalho continuação',
        text: `${song.title} (continuação)`,
        x: margin,
        y: topY + 12,
        fontSize: 11,
        fontFamily: 'serif',
        bold: true,
        color: 'muted',
        editable: true,
      });
      items.push({
        kind: 'line',
        id: `header-divider-p${pages.length + 1}`,
        label: 'Linha do cabeçalho',
        x: margin,
        y: topY + 22,
        dx: contentW,
        dy: 0,
        strokeWidth: 0.6,
        color: 'muted',
      });
      return topY + 44;
    }
  };

  let curY = addHeader(true); // top of current row (top-down pt)
  const bottomLimit = pageH - margin - (includePiano ? 130 : 40);

  type LayoutCell = { barIdx: number; span: 1 | 2; colStart: number; hasRhythm: boolean };
  const layoutRows: { rowH: number; cells: LayoutCell[] }[] = [];
  let pendingRow: LayoutCell[] = [];
  let pendingCol = 0;

  for (let barIdx = 0; barIdx < song.bars.length; barIdx++) {
    const bar = song.bars[barIdx];
    const chords = bar.chords.map((ch) => transposeSymbol(ch, transposeOffset));
    const totalChars = chords.join('').length;
    const hasRhythm = Boolean(bar.rhythm && bar.rhythm.length > 0);
    const span: 1 | 2 =
      (hasRhythm && ((bar.rhythm?.length || 0) >= 4 || chords.length >= 2 || totalChars > 9)) ||
      chords.length >= 3 ||
      (chords.length === 2 && totalChars > 11) ||
      (chords.length === 1 && totalChars > 10)
        ? 2
        : 1;

    if (pendingCol + span > cols) {
      layoutRows.push({
        rowH: pendingRow.some((c) => c.hasRhythm) ? 68 : rowH,
        cells: pendingRow,
      });
      pendingRow = [];
      pendingCol = 0;
    }
    pendingRow.push({ barIdx, span, colStart: pendingCol, hasRhythm });
    pendingCol += span;
    if (pendingCol >= cols) {
      layoutRows.push({
        rowH: pendingRow.some((c) => c.hasRhythm) ? 68 : rowH,
        cells: pendingRow,
      });
      pendingRow = [];
      pendingCol = 0;
    }
  }
  if (pendingRow.length > 0) {
    layoutRows.push({
      rowH: pendingRow.some((c) => c.hasRhythm) ? 68 : rowH,
      cells: pendingRow,
    });
  }

  for (let rIdx = 0; rIdx < layoutRows.length; rIdx++) {
    const row = layoutRows[rIdx];
    const thisRowH = row.rowH;

    if (curY + thisRowH > bottomLimit) {
      items.push({
        kind: 'text',
        id: `footer-p${pages.length + 1}`,
        label: 'Rodapé da página',
        text: `Cadência · ${song.title} (Tom ${transposedKey})`,
        x: margin,
        y: pageH - margin + 16,
        fontSize: 8,
        fontFamily: 'sans',
        color: 'muted',
        editable: true,
      });
      pages.push({ id: `page-${pages.length + 1}`, items });
      items = [];
      curY = addHeader(false);
    }

    for (let cIdx = 0; cIdx < row.cells.length; cIdx++) {
      const cell = row.cells[cIdx];
      const barIdx = cell.barIdx;
      const span = cell.span;
      const curCol = cell.colStart;
      const hasRhythm = cell.hasRhythm;
      const bar = song.bars[barIdx];
      const chords = bar.chords.map((ch) => transposeSymbol(ch, transposeOffset));

      const barW = colW * span;
      const cellX = margin + curCol * colW;
      const cellTop = curY;
      const cellBottom = curY + thisRowH - 8;
      const barHeight = cellBottom - (cellTop + 2);

    // Section badge
    if (bar.section) {
      items.push({
        kind: 'badge',
        id: `bar-${barIdx}-section`,
        label: `Seção "${bar.section}" (Comp. #${barIdx + 1})`,
        barIdx,
        text: bar.section,
        x: cellX + 2,
        y: cellTop - 11,
        w: Math.max(18, bar.section.length * 6.2 + 8),
        h: 11,
        fontSize: 7.5,
        bgColor: 'ink',
        textColor: 'white',
      });
    }

    if (bar.repeatLabel) {
      items.push({
        kind: 'badge',
        id: `bar-${barIdx}-repeat`,
        label: `Etiqueta "${bar.repeatLabel}" (Comp. #${barIdx + 1})`,
        barIdx,
        text: bar.repeatLabel,
        x: cellX + 26,
        y: cellTop - 11,
        w: Math.max(34, bar.repeatLabel.length * 5.0 + 8),
        h: 11,
        fontSize: 7.2,
        bgColor: 'secondary',
        textColor: 'white',
      });
    }

    // Ending bracket + text
    if (bar.ending) {
      items.push({
        kind: 'line',
        id: `bar-${barIdx}-ending-line`,
        label: `Linha de casa ${bar.ending} (Comp. #${barIdx + 1})`,
        barIdx,
        x: cellX + 1,
        y: cellTop + 1,
        dx: barW - 3,
        dy: 0,
        strokeWidth: 0.8,
        color: 'muted',
      });
      items.push({
        kind: 'text',
        id: `bar-${barIdx}-ending`,
        label: `Casa ${bar.ending} (Comp. #${barIdx + 1})`,
        barIdx,
        text: bar.ending,
        x: cellX + 4,
        y: cellTop + 9,
        fontSize: 7.5,
        fontFamily: 'mono',
        color: 'muted',
        editable: true,
      });
    }

    // Left barline
    if (bar.barlineLeft === '|:' || bar.barlineLeft === '||') {
      items.push({
        kind: 'line',
        id: `bar-${barIdx}-barline-left`,
        label: `Barra esquerda ${bar.barlineLeft} (Comp. #${barIdx + 1})`,
        barIdx,
        x: cellX,
        y: cellTop + 2,
        dx: 0,
        dy: barHeight,
        strokeWidth: 1.4,
        color: 'ink',
        doubleLine: true,
        dotsSide: bar.barlineLeft === '|:' ? 'right' : undefined,
      });
    } else {
      items.push({
        kind: 'line',
        id: `bar-${barIdx}-barline-left`,
        label: `Barra esquerda (Comp. #${barIdx + 1})`,
        barIdx,
        x: cellX,
        y: cellTop + 2,
        dx: 0,
        dy: barHeight,
        strokeWidth: 0.8,
        color: 'ink',
      });
    }

    // Right barline
    const isRowEnd = cIdx === row.cells.length - 1 || barIdx === song.bars.length - 1;
    if (bar.barlineRight === ':|') {
      items.push({
        kind: 'line',
        id: `bar-${barIdx}-barline-right`,
        label: `Barra direita :| (Comp. #${barIdx + 1})`,
        barIdx,
        x: cellX + barW,
        y: cellTop + 2,
        dx: 0,
        dy: barHeight,
        strokeWidth: 1.4,
        color: 'ink',
        doubleLine: true,
        dotsSide: 'left',
      });
    } else if (bar.barlineRight === '||') {
      items.push({
        kind: 'line',
        id: `bar-${barIdx}-barline-right`,
        label: `Barra dupla || (Comp. #${barIdx + 1})`,
        barIdx,
        x: cellX + barW,
        y: cellTop + 2,
        dx: 0,
        dy: barHeight,
        strokeWidth: 1.2,
        color: 'ink',
        doubleLine: true,
      });
    } else if (bar.barlineRight === '|' || isRowEnd) {
      items.push({
        kind: 'line',
        id: `bar-${barIdx}-barline-right`,
        label: `Barra direita (Comp. #${barIdx + 1})`,
        barIdx,
        x: cellX + barW,
        y: cellTop + 2,
        dx: 0,
        dy: barHeight,
        strokeWidth: 0.8,
        color: 'ink',
      });
    }

    // Time signature inside bar
    let chordStartOffset = 7;
    if (bar.timeSig) {
      items.push({
        kind: 'text',
        id: `bar-${barIdx}-timesig`,
        label: `Compasso ${bar.timeSig} (Comp. #${barIdx + 1})`,
        barIdx,
        text: bar.timeSig,
        x: cellX + 4,
        y: cellTop + 20,
        fontSize: 8,
        fontFamily: 'mono',
        bold: true,
        color: 'primary',
        editable: true,
      });
      chordStartOffset = 21;
    }

    if (hasRhythm && bar.rhythm) {
      const barTimeSig = getEffectiveBarTimeSig(song.bars, barIdx, song.timeSig);
      const capacityUnits = getBarCapacityUnits(barTimeSig);
      const timeline = buildRhythmTimeline(song.bars, barIdx, barTimeSig);
      const hasExplicitRhythmChords = bar.rhythm.some((ev) => !ev.isRest && Boolean(ev.chord));

      const lineStartX = cellX + chordStartOffset - 1;
      const lineEndX = cellX + barW - 6;
      const usableW = Math.max(30, lineEndX - lineStartX - 10);
      const staffY = cellBottom - 7;
      const chordY = cellTop + 20;

      const avgSpacing = usableW / Math.max(1, timeline.length);
      const rhythmScale = avgSpacing < 12 ? 0.84 : avgSpacing < 18 ? 0.98 : 1.15;
      const rhythmVScale = 1.45;

      if (!hasExplicitRhythmChords && chords.length > 0) {
        const availW = Math.max(24, barW - chordStartOffset - 4);
        const baseFont = chords.length >= 3 ? 15.5 : 18.5;
        const baseGap = chords.length >= 3 ? 5 : 8;
        const rawTextW = chords.reduce((acc, c) => acc + Math.max(10, c.length * baseFont * 0.54), 0);
        const rawTotalW = rawTextW + baseGap * Math.max(0, chords.length - 1);
        const fitRatio = rawTotalW > availW ? availW / rawTotalW : 1;
        const fontSize = Number(Math.max(10, baseFont * fitRatio).toFixed(2));
        const gap = Math.max(2.5, baseGap * fitRatio);
        let cx = cellX + chordStartOffset;
        chords.forEach((ch, idx) => {
          const nudge = (bar.chordOffsets?.[idx] || 0) * 0.65;
          const nudgedX = Math.max(cellX + 2, Math.min(cellX + barW - 12, cx + nudge));
          items.push({
            kind: 'text',
            id: `bar-${barIdx}-chord-${idx}`,
            label: `Acorde ${ch} (Comp. #${barIdx + 1})`,
            barIdx,
            text: ch,
            x: nudgedX,
            y: chordY,
            fontSize,
            fontFamily: 'serif',
            bold: true,
            color: 'ink',
            editable: true,
          });
          cx += Math.max(12, ch.length * fontSize * 0.54) + gap;
        });
      }

      items.push({
        kind: 'line',
        id: `bar-${barIdx}-rhythm-line`,
        label: `Linha rítmica (Comp. #${barIdx + 1})`,
        barIdx,
        x: lineStartX,
        y: staffY,
        dx: lineEndX - lineStartX,
        dy: 0,
        strokeWidth: 0.75,
        color: 'muted',
      });

      const explicitChords = hasExplicitRhythmChords
        ? timeline
            .filter((t) => !t.event.isRest && Boolean(t.event.chord))
            .map((t) => transposeSymbol(t.event.chord!, transposeOffset))
        : [];
      const availChordW = Math.max(24, barW - chordStartOffset - 4);
      const baseExplicitFont = 17.5;
      const explicitRawW =
        explicitChords.reduce((acc, c) => acc + Math.max(10, c.length * baseExplicitFont * 0.54), 0) +
        Math.max(0, explicitChords.length - 1) * 4;
      const explicitRatio = explicitRawW > availChordW ? availChordW / explicitRawW : 1;
      const explicitFontSize = Number(Math.max(10, baseExplicitFont * explicitRatio).toFixed(2));

      timeline.forEach((item, rIdx) => {
        const nx = lineStartX + 4 + (item.startUnit / Math.max(1, capacityUnits)) * usableW;
        const ev = item.event;
        const rhythmX = Math.max(lineStartX + 2, Math.min(lineEndX - 2, nx + (ev.xOffset || 0) * 0.65));
        const chordNudge = (ev.chordOffset || 0) * 0.65;

        if (hasExplicitRhythmChords && !ev.isRest && ev.chord) {
          const chTxt = transposeSymbol(ev.chord, transposeOffset);
          const isNearEnd = rIdx === timeline.length - 1 && item.startUnit >= capacityUnits * 0.75;
          const baseChordX = isNearEnd
            ? Math.min(cellX + barW - 4, nx + 2)
            : Math.max(cellX + chordStartOffset, nx - 2);
          items.push({
            kind: 'text',
            id: `bar-${barIdx}-chord-${rIdx}`,
            label: `Acorde ${chTxt} (Comp. #${barIdx + 1})`,
            barIdx,
            text: chTxt,
            x: Math.max(cellX + 2, Math.min(cellX + barW - 4, baseChordX + chordNudge)),
            y: chordY,
            fontSize: explicitFontSize,
            fontFamily: 'serif',
            bold: true,
            color: 'ink',
            align: isNearEnd ? 'end' : 'start',
            editable: true,
          });
        }

        items.push({
          kind: 'rhythm',
          id: `bar-${barIdx}-rhythm-${rIdx}`,
          label: `${ev.isRest ? 'Pausa' : 'Nota'} #${rIdx + 1} (Comp. #${barIdx + 1})`,
          barIdx,
          x: rhythmX,
          y: staffY,
          figure: ev.figure,
          isRest: ev.isRest,
          dotted: ev.dotted,
          accent: ev.accent,
          scale: rhythmScale,
          vScale: rhythmVScale,
          color: ev.isRest ? 'muted' : 'ink',
        });
      });
    } else if (chords.length > 0) {
      const baseFontSize =
        chords.length >= 4 ? 10 : chords.length === 3 ? 11 : chords.length === 2 ? 12 : 13.5;
      const availW = Math.max(24, barW - chordStartOffset - 5);
      const baseGap = chords.length >= 3 ? 5 : 8;
      const rawTextW = chords.reduce((acc, ch) => acc + Math.max(10, ch.length * baseFontSize * 0.54), 0);
      const rawTotalW = rawTextW + baseGap * Math.max(0, chords.length - 1);
      const fitRatio = rawTotalW > availW ? availW / rawTotalW : 1;
      const fontSize = Number(Math.max(6.6, baseFontSize * fitRatio).toFixed(2));
      const scaledTextW = chords.reduce((acc, ch) => acc + Math.max(10, ch.length * fontSize * 0.54), 0);
      const remainingW = Math.max(0, availW - scaledTextW);
      const stepGap =
        chords.length > 1
          ? Math.min(chords.length >= 3 ? 14 : 18, Math.max(2.5, remainingW / (chords.length - 1)))
          : 0;

      let cx = cellX + chordStartOffset;
      chords.forEach((ch, idx) => {
        const nudge = (bar.chordOffsets?.[idx] || 0) * 0.65;
        const nudgedX = Math.max(cellX + 2, Math.min(cellX + barW - 12, cx + nudge));
        items.push({
          kind: 'text',
          id: `bar-${barIdx}-chord-${idx}`,
          label: `Acorde ${ch} (Comp. #${barIdx + 1})`,
          barIdx,
          text: ch,
          x: nudgedX,
          y: cellTop + 21,
          fontSize,
          fontFamily: 'serif',
          bold: true,
          color: 'ink',
          editable: true,
        });
        cx += Math.max(12, ch.length * fontSize * 0.54) + stepGap;
      });
    }
    }

    curY += thisRowH;
  }

  // Optional Piano Shapes Dictionary at Footer
  if (includePiano) {
    const uniqueChords: string[] = [];
    song.bars.forEach((bar, bIdx) => {
      bar.chords.forEach((_, sIdx) => {
        const resolved = transposeSymbol(resolveBarChordSymbol(song.bars, bIdx, sIdx), transposeOffset);
        if (resolved && resolved !== '%' && !uniqueChords.includes(resolved)) {
          uniqueChords.push(resolved);
        }
      });
    });

    const previewChords = uniqueChords.slice(0, 12);
    if (curY + 95 > pageH - margin - 15) {
      items.push({
        kind: 'text',
        id: `footer-p${pages.length + 1}`,
        label: 'Rodapé da página',
        text: `Cadência · ${song.title} (Tom ${transposedKey})`,
        x: margin,
        y: pageH - margin + 16,
        fontSize: 8,
        fontFamily: 'sans',
        color: 'muted',
        editable: true,
      });
      pages.push({ id: `page-${pages.length + 1}`, items });
      items = [];
      curY = addHeader(false);
    }

    const dictTop = Math.max(curY + 14, pageH - margin - 115);
    items.push({
      kind: 'line',
      id: `piano-divider`,
      label: 'Linha do dicionário de piano',
      x: margin,
      y: dictTop,
      dx: contentW,
      dy: 0,
      strokeWidth: 0.8,
      color: 'muted',
    });
    items.push({
      kind: 'text',
      id: `piano-title`,
      label: 'Título do dicionário de piano',
      text: 'Dicionário de Aberturas no Piano (Notas)',
      x: margin,
      y: dictTop + 14,
      fontSize: 9.5,
      fontFamily: 'serif',
      bold: true,
      color: 'primary',
      editable: true,
    });

    const dictCols = orientation === 'Paisagem' ? 4 : 3;
    const dictColW = contentW / dictCols;
    previewChords.forEach((sym, idx) => {
      const col = idx % dictCols;
      const row = Math.floor(idx / dictCols);
      const x = margin + col * dictColW;
      const y = dictTop + 30 + row * 18;
      const parsed = parseChord(sym, customChords);
      const notesStr = parsed ? parsed.notes.map((m) => NOTE_NAMES[m % 12]).join(' ') : '';
      items.push({
        kind: 'text',
        id: `piano-item-${idx}`,
        label: `Shape ${sym}`,
        text: `${sym}: ${notesStr}`,
        x,
        y,
        fontSize: 8.5,
        fontFamily: 'mono',
        color: 'ink',
        editable: true,
      });
    });
  }

  items.push({
    kind: 'text',
    id: `footer-p${pages.length + 1}`,
    label: 'Rodapé da página',
    text: `Cadência · ${song.title} (Tom ${transposedKey})`,
    x: margin,
    y: pageH - margin + 16,
    fontSize: 8,
    fontFamily: 'sans',
    color: 'muted',
    editable: true,
  });

  pages.push({ id: `page-${pages.length + 1}`, items });
  return pages;
}
