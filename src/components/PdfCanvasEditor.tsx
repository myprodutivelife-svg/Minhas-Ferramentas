import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CustomChord, SongChart } from '../types/music';
import {
  generateInitialPdfLayout,
  getColorHex,
  getPageDimensions,
  PdfCanvasItem,
  PdfCanvasPage,
  PdfColorToken,
  PdfFontFamily,
  PdfOrientation,
  PdfPaper,
} from '../utils/pdfLayout';
import { exportPdfLayoutToFile } from '../utils/pdfExport';

interface PdfCanvasEditorProps {
  song: SongChart;
  paper: PdfPaper;
  orientation: PdfOrientation;
  includePiano: boolean;
  includeMeta: boolean;
  transposeOffset: number;
  customChords: CustomChord[];
  onChangePaper: (paper: PdfPaper) => void;
  onChangeOrientation: (orientation: PdfOrientation) => void;
  onClose: () => void;
  onExported: (filename: string) => void;
}

const COLOR_OPTIONS: { token: PdfColorToken; label: string; bgClass: string }[] = [
  { token: 'ink', label: 'Tinta', bgClass: 'bg-light-on-surface' },
  { token: 'primary', label: 'Verde', bgClass: 'bg-light-primary' },
  { token: 'secondary', label: 'Terracota', bgClass: 'bg-light-secondary' },
  { token: 'muted', label: 'Cinza', bgClass: 'bg-light-on-surface-variant' },
  { token: 'white', label: 'Branco', bgClass: 'bg-white' },
];

function getItemFontCss(family: PdfFontFamily): string {
  switch (family) {
    case 'serif':
      return 'Bitter, Georgia, serif';
    case 'mono':
      return 'Spline Sans Mono, monospace';
    case 'sans':
    default:
      return 'Instrument Sans, sans-serif';
  }
}

function getItemBounds(item: PdfCanvasItem): { x: number; y: number; w: number; h: number } {
  if (item.kind === 'text') {
    const approxW = Math.max(16, item.text.length * item.fontSize * 0.56);
    const xOffset =
      item.align === 'middle' ? -approxW / 2 : item.align === 'end' ? -approxW : 0;
    return {
      x: item.x + xOffset - 3,
      y: item.y - item.fontSize - 2,
      w: approxW + 6,
      h: item.fontSize + 6,
    };
  }
  if (item.kind === 'badge') {
    return { x: item.x - 2, y: item.y - 2, w: item.w + 4, h: item.h + 4 };
  }
  if (item.kind === 'line') {
    const minX = Math.min(item.x, item.x + item.dx);
    const minY = Math.min(item.y, item.y + item.dy);
    const w = Math.max(10, Math.abs(item.dx));
    const h = Math.max(10, Math.abs(item.dy));
    return {
      x: minX - (Math.abs(item.dx) < 6 ? 5 : 2),
      y: minY - (Math.abs(item.dy) < 6 ? 5 : 2),
      w,
      h,
    };
  }
  const s = (item.scale || 1) * (item.isRest ? 1.24 : 1);
  const vs = (item.scale || 1) * (item.vScale || 1.35) * (item.isRest ? 1.22 : 1);
  return {
    x: item.x - 7 * s,
    y: item.y - 17 * vs,
    w: 15 * s,
    h: 24 * vs,
  };
}

export const PdfCanvasEditor: React.FC<PdfCanvasEditorProps> = ({
  song,
  paper,
  orientation,
  includePiano,
  includeMeta,
  transposeOffset,
  customChords,
  onChangePaper,
  onChangeOrientation,
  onClose,
  onExported,
}) => {
  const [pages, setPages] = useState<PdfCanvasPage[]>(() =>
    generateInitialPdfLayout(song, {
      paper,
      orientation,
      includePiano,
      includeMeta,
      transposeOffset,
      customChords,
    })
  );
  const [undoStack, setUndoStack] = useState<PdfCanvasPage[][]>([]);
  const [activePageIdx, setActivePageIdx] = useState(0);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [dragMode, setDragMode] = useState<'item' | 'bar'>('item');
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [zoom, setZoom] = useState(0.9);
  const [snapGuides, setSnapGuides] = useState<{ x?: number; y?: number }>({});

  const svgRef = useRef<SVGSVGElement>(null);
  const dragStateRef = useRef<{
    active: boolean;
    startClientX: number;
    startClientY: number;
    scaleX: number;
    scaleY: number;
    snapshotPages: PdfCanvasPage[];
    targetIds: string[];
    primaryId: string;
    moved: boolean;
  } | null>(null);

  const { pageW, pageH } = useMemo(
    () => getPageDimensions(paper, orientation),
    [paper, orientation]
  );

  const currentPage = pages[activePageIdx] || pages[0];

  const pushUndo = useCallback((snapshot: PdfCanvasPage[]) => {
    setUndoStack((prev) => [...prev.slice(-24), snapshot]);
  }, []);

  const handleResetLayout = useCallback(
    (nextPaper = paper, nextOrientation = orientation) => {
      pushUndo(pages);
      const fresh = generateInitialPdfLayout(song, {
        paper: nextPaper,
        orientation: nextOrientation,
        includePiano,
        includeMeta,
        transposeOffset,
        customChords,
      });
      setPages(fresh);
      setActivePageIdx(0);
      setSelectedIds([]);
    },
    [
      pages,
      paper,
      orientation,
      song,
      includePiano,
      includeMeta,
      transposeOffset,
      customChords,
      pushUndo,
    ]
  );

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setPages(last);
      setSelectedIds([]);
      return prev.slice(0, -1);
    });
  }, []);

  const updateSelectedItems = useCallback(
    (updater: (item: PdfCanvasItem) => PdfCanvasItem, recordUndo = true) => {
      if (selectedIds.length === 0) return;
      if (recordUndo) pushUndo(pages);
      setPages((prev) =>
        prev.map((p, idx) =>
          idx === activePageIdx
            ? {
                ...p,
                items: p.items.map((it) =>
                  selectedIds.includes(it.id) ? updater(it) : it
                ),
              }
            : p
        )
      );
    },
    [selectedIds, pages, activePageIdx, pushUndo]
  );

  const handleDeleteSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    pushUndo(pages);
    setPages((prev) =>
      prev.map((p, idx) =>
        idx === activePageIdx
          ? { ...p, items: p.items.filter((it) => !selectedIds.includes(it.id)) }
          : p
      )
    );
    setSelectedIds([]);
  }, [selectedIds, pages, activePageIdx, pushUndo]);

  const handleDuplicateSelected = useCallback(() => {
    if (selectedIds.length === 0 || !currentPage) return;
    pushUndo(pages);
    const clones: PdfCanvasItem[] = [];
    const newIds: string[] = [];
    currentPage.items.forEach((it) => {
      if (selectedIds.includes(it.id)) {
        const nid = `${it.id}-copy-${Date.now().toString(36).slice(-4)}-${Math.random()
          .toString(36)
          .slice(2, 5)}`;
        clones.push({
          ...it,
          id: nid,
          label: `${it.label} (cópia)`,
          x: it.x + 14,
          y: it.y + 14,
        });
        newIds.push(nid);
      }
    });
    setPages((prev) =>
      prev.map((p, idx) =>
        idx === activePageIdx ? { ...p, items: [...p.items, ...clones] } : p
      )
    );
    setSelectedIds(newIds);
  }, [selectedIds, currentPage, pages, activePageIdx, pushUndo]);

  const handleAddFreeText = () => {
    pushUndo(pages);
    const nid = `custom-text-${Date.now().toString(36)}`;
    const newItem: PdfCanvasItem = {
      kind: 'text',
      id: nid,
      label: 'Anotação livre',
      text: 'Nova anotação',
      x: pageW / 2 - 40,
      y: 120,
      fontSize: 12,
      fontFamily: 'sans',
      bold: false,
      color: 'secondary',
      editable: true,
    };
    setPages((prev) =>
      prev.map((p, idx) =>
        idx === activePageIdx ? { ...p, items: [...p.items, newItem] } : p
      )
    );
    setSelectedIds([nid]);
  };

  const handleAddFreeLine = () => {
    pushUndo(pages);
    const nid = `custom-line-${Date.now().toString(36)}`;
    const newItem: PdfCanvasItem = {
      kind: 'line',
      id: nid,
      label: 'Linha livre',
      x: 60,
      y: 160,
      dx: 140,
      dy: 0,
      strokeWidth: 1,
      color: 'ink',
    };
    setPages((prev) =>
      prev.map((p, idx) =>
        idx === activePageIdx ? { ...p, items: [...p.items, newItem] } : p
      )
    );
    setSelectedIds([nid]);
  };

  const handleAddPage = () => {
    pushUndo(pages);
    const newPage: PdfCanvasPage = {
      id: `page-${Date.now().toString(36)}`,
      items: [
        {
          kind: 'text',
          id: `custom-header-${Date.now().toString(36)}`,
          label: 'Título da página',
          text: `${song.title} (Página ${pages.length + 1})`,
          x: 42,
          y: 54,
          fontSize: 12,
          fontFamily: 'serif',
          bold: true,
          color: 'muted',
          editable: true,
        },
      ],
    };
    setPages((prev) => [...prev, newPage]);
    setActivePageIdx(pages.length);
    setSelectedIds([]);
  };

  // Pointer drag handlers
  const handleItemPointerDown = (e: React.PointerEvent, item: PdfCanvasItem) => {
    e.stopPropagation();
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const scaleX = pageW / Math.max(1, rect.width);
    const scaleY = pageH / Math.max(1, rect.height);

    let nextSelected: string[];
    if (e.shiftKey) {
      nextSelected = selectedIds.includes(item.id)
        ? selectedIds.filter((id) => id !== item.id)
        : [...selectedIds, item.id];
    } else if (dragMode === 'bar' && item.barIdx !== undefined && currentPage) {
      nextSelected = currentPage.items
        .filter((it) => it.barIdx === item.barIdx)
        .map((it) => it.id);
    } else if (selectedIds.includes(item.id)) {
      nextSelected = selectedIds;
    } else {
      nextSelected = [item.id];
    }

    setSelectedIds(nextSelected);

    dragStateRef.current = {
      active: true,
      startClientX: e.clientX,
      startClientY: e.clientY,
      scaleX,
      scaleY,
      snapshotPages: pages,
      targetIds: nextSelected,
      primaryId: item.id,
      moved: false,
    };
  };

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const ds = dragStateRef.current;
      if (!ds || !ds.active) return;

      let dxPt = (e.clientX - ds.startClientX) * ds.scaleX;
      let dyPt = (e.clientY - ds.startClientY) * ds.scaleY;

      if (Math.abs(dxPt) > 0.5 || Math.abs(dyPt) > 0.5) {
        ds.moved = true;
      }

      const snapPage = ds.snapshotPages[activePageIdx];
      const primarySnap = snapPage?.items.find((it) => it.id === ds.primaryId);
      let guideX: number | undefined;
      let guideY: number | undefined;

      if (snapEnabled && primarySnap && snapPage) {
        const rawX = primarySnap.x + dxPt;
        const rawY = primarySnap.y + dyPt;
        const threshold = 3.5;

        const candidateXs = [42, pageW / 2, pageW - 42];
        const candidateYs = [42, pageH / 2, pageH - 42];
        snapPage.items.forEach((other) => {
          if (!ds.targetIds.includes(other.id)) {
            candidateXs.push(other.x);
            candidateYs.push(other.y);
          }
        });

        let bestDx = threshold + 1;
        for (const cx of candidateXs) {
          const diff = Math.abs(rawX - cx);
          if (diff < bestDx) {
            bestDx = diff;
            guideX = cx;
            dxPt = cx - primarySnap.x;
          }
        }

        let bestDy = threshold + 1;
        for (const cy of candidateYs) {
          const diff = Math.abs(rawY - cy);
          if (diff < bestDy) {
            bestDy = diff;
            guideY = cy;
            dyPt = cy - primarySnap.y;
          }
        }
      }

      setSnapGuides({ x: guideX, y: guideY });

      setPages(
        ds.snapshotPages.map((p, idx) =>
          idx === activePageIdx
            ? {
                ...p,
                items: p.items.map((it) =>
                  ds.targetIds.includes(it.id)
                    ? {
                        ...it,
                        x: Math.round((it.x + dxPt) * 10) / 10,
                        y: Math.round((it.y + dyPt) * 10) / 10,
                      }
                    : it
                ),
              }
            : p
        )
      );
    };

    const onPointerUp = () => {
      const ds = dragStateRef.current;
      if (!ds) return;
      if (ds.moved) {
        pushUndo(ds.snapshotPages);
      }
      dragStateRef.current = null;
      setSnapGuides({});
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [activePageIdx, snapEnabled, pageW, pageH, pushUndo]);

  // Keyboard shortcuts (Arrow nudge, Delete, Ctrl+Z, Escape)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement as HTMLElement | null;
      const isTextField =
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.tagName === 'SELECT');

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !isTextField) {
        e.preventDefault();
        handleUndo();
        return;
      }

      if (isTextField) return;

      if (e.key === 'Escape') {
        if (selectedIds.length > 0) setSelectedIds([]);
        else onClose();
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedIds.length > 0) {
        e.preventDefault();
        handleDeleteSelected();
        return;
      }

      const step = e.shiftKey ? 8 : 1.5;
      if (selectedIds.length > 0) {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          updateSelectedItems((it) => ({ ...it, x: it.x - step }));
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          updateSelectedItems((it) => ({ ...it, x: it.x + step }));
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          updateSelectedItems((it) => ({ ...it, y: it.y - step }));
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          updateSelectedItems((it) => ({ ...it, y: it.y + step }));
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedIds, handleUndo, handleDeleteSelected, updateSelectedItems, onClose]);

  const selectedItems = useMemo(
    () => (currentPage ? currentPage.items.filter((it) => selectedIds.includes(it.id)) : []),
    [currentPage, selectedIds]
  );
  const singleSelected = selectedItems.length === 1 ? selectedItems[0] : null;

  const handleDownloadPdf = () => {
    const filename = exportPdfLayoutToFile(song, pages, {
      paper,
      orientation,
      transposeOffset,
    });
    onExported(filename);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Estúdio de Diagramação PDF"
      className="fixed inset-0 z-50 flex flex-col bg-light-background text-light-on-surface"
    >
      {/* Top Studio Bar */}
      <header className="bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-sm shrink-0">
        <div className="flex items-center gap-gutter-sm">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-gutter-xs px-gutter-sm py-1.5 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm hover:bg-light-surface-container"
          >
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">arrow_back</span>
            <span>Voltar</span>
          </button>
          <div className="h-5 w-px bg-light-outline-variant" aria-hidden="true" />
          <span className="font-headline text-title-lg text-light-on-surface">
            Diagramar PDF
          </span>
          <span className="font-mono text-mono-sm text-light-on-surface-variant hidden sm:inline">
            {song.title}
          </span>
        </div>

        {/* Center Canvas Controls */}
        <div className="flex flex-wrap items-center gap-gutter-xs">
          <select
            aria-label="Tamanho do papel"
            value={paper}
            onChange={(e) => {
              const p = e.target.value as PdfPaper;
              onChangePaper(p);
              handleResetLayout(p, orientation);
            }}
            className="rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm py-1 pl-gutter-sm pr-gutter-md"
          >
            <option value="A4">A4</option>
            <option value="Carta">Carta</option>
          </select>

          <select
            aria-label="Orientação do papel"
            value={orientation}
            onChange={(e) => {
              const o = e.target.value as PdfOrientation;
              onChangeOrientation(o);
              handleResetLayout(paper, o);
            }}
            className="rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm py-1 pl-gutter-sm pr-gutter-md"
          >
            <option value="Retrato">Retrato</option>
            <option value="Paisagem">Paisagem</option>
          </select>

          <div className="flex items-center rounded bg-light-surface-container p-0.5 border border-light-outline-variant">
            <button
              type="button"
              onClick={() => setDragMode('item')}
              className={`px-gutter-sm py-1 rounded-sm font-label text-label-sm transition-colors ${
                dragMode === 'item'
                  ? 'bg-light-surface-container-lowest text-light-primary'
                  : 'text-light-on-surface-variant'
              }`}
              title="Clicar e arrastar move cada objeto individualmente"
            >
              Mover objeto
            </button>
            <button
              type="button"
              onClick={() => setDragMode('bar')}
              className={`px-gutter-sm py-1 rounded-sm font-label text-label-sm transition-colors ${
                dragMode === 'bar'
                  ? 'bg-light-surface-container-lowest text-light-primary'
                  : 'text-light-on-surface-variant'
              }`}
              title="Clicar e arrastar move todos os elementos do compasso juntos"
            >
              Mover compasso
            </button>
          </div>

          <button
            type="button"
            onClick={handleAddFreeText}
            className="inline-flex items-center gap-1 px-gutter-sm py-1 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm hover:border-light-primary"
          >
            <span className="material-symbols-outlined text-body-md text-light-primary" aria-hidden="true">text_fields</span>
            <span>+ Texto</span>
          </button>

          <button
            type="button"
            onClick={handleAddFreeLine}
            className="inline-flex items-center gap-1 px-gutter-sm py-1 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm hover:border-light-primary"
          >
            <span className="material-symbols-outlined text-body-md text-light-primary" aria-hidden="true">horizontal_rule</span>
            <span>+ Linha</span>
          </button>

          <button
            type="button"
            onClick={() => setSnapEnabled((v) => !v)}
            aria-pressed={snapEnabled}
            title="Guias magnéticas de alinhamento"
            className={`inline-flex items-center gap-1 px-gutter-sm py-1 rounded border font-label text-label-sm ${
              snapEnabled
                ? 'bg-light-primary text-light-on-primary border-light-primary'
                : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant'
            }`}
          >
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">grid_on</span>
            <span>Guias</span>
          </button>

          <button
            type="button"
            onClick={handleUndo}
            disabled={undoStack.length === 0}
            title="Desfazer (Ctrl+Z)"
            className="inline-flex items-center gap-1 px-gutter-sm py-1 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm disabled:opacity-40"
          >
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">undo</span>
            <span>Desfazer</span>
          </button>

          <button
            type="button"
            onClick={() => handleResetLayout()}
            title="Restaurar diagramação automática"
            className="inline-flex items-center gap-1 px-gutter-sm py-1 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm text-light-secondary hover:bg-light-surface-container"
          >
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">restart_alt</span>
            <span>Resetar</span>
          </button>
        </div>

        {/* Right Zoom + Export */}
        <div className="flex items-center gap-gutter-sm">
          <select
            aria-label="Zoom da folha"
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm py-1 pl-gutter-sm pr-gutter-md"
          >
            <option value={0.65}>65%</option>
            <option value={0.85}>85%</option>
            <option value={0.9}>90%</option>
            <option value={1.1}>110%</option>
            <option value={1.35}>135%</option>
          </select>

          <button
            type="button"
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">download</span>
            <span>Baixar PDF</span>
          </button>
        </div>
      </header>

      {/* Main Canva Workspace: Left/Center Interactive Sheet + Right Object Inspector */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
        {/* Scrollable Canvas Stage */}
        <div
          className="flex-1 overflow-auto bg-light-surface-container-high p-gutter-lg flex flex-col items-center gap-gutter-md"
          onClick={() => setSelectedIds([])}
        >
          {/* Page Tabs */}
          <div className="flex items-center gap-gutter-xs" onClick={(e) => e.stopPropagation()}>
            {pages.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setActivePageIdx(idx);
                  setSelectedIds([]);
                }}
                className={`px-gutter-md py-1 rounded-full font-label text-label-sm border transition-colors ${
                  idx === activePageIdx
                    ? 'bg-light-primary text-light-on-primary border-light-primary'
                    : 'bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant hover:bg-light-surface-container'
                }`}
              >
                Página {idx + 1}
              </button>
            ))}
            <button
              type="button"
              onClick={handleAddPage}
              className="px-gutter-sm py-1 rounded-full bg-light-surface-container-lowest border border-light-outline-variant font-label text-label-sm text-light-primary hover:bg-light-surface-container"
            >
              + Página
            </button>
          </div>

          {/* 1:1 Vector PDF Page */}
          {currentPage && (
            <div
              className="bg-white border border-light-outline-variant shadow-sm shrink-0"
              onClick={(e) => e.stopPropagation()}
            >
              <svg
                ref={svgRef}
                width={Math.round(pageW * zoom)}
                height={Math.round(pageH * zoom)}
                viewBox={`0 0 ${pageW} ${pageH}`}
                className="block select-none"
                onClick={() => setSelectedIds([])}
              >
                {/* Printable margin guide */}
                <rect
                  x={42}
                  y={42}
                  width={pageW - 84}
                  height={pageH - 84}
                  fill="none"
                  stroke="#E0D8CC"
                  strokeWidth="0.5"
                  strokeDasharray="3 3"
                />

                {/* Alignment snap guides during drag */}
                {snapGuides.x !== undefined && (
                  <line
                    x1={snapGuides.x}
                    y1={0}
                    x2={snapGuides.x}
                    y2={pageH}
                    stroke="#A23E18"
                    strokeWidth="0.7"
                    strokeDasharray="3 2"
                  />
                )}
                {snapGuides.y !== undefined && (
                  <line
                    x1={0}
                    y1={snapGuides.y}
                    x2={pageW}
                    y2={snapGuides.y}
                    stroke="#A23E18"
                    strokeWidth="0.7"
                    strokeDasharray="3 2"
                  />
                )}

                {/* Render every interactive PDF object */}
                {currentPage.items.map((item) => {
                  const isSel = selectedIds.includes(item.id);
                  const bounds = getItemBounds(item);

                  return (
                    <g
                      key={item.id}
                      onPointerDown={(e) => handleItemPointerDown(e, item)}
                      onClick={(e) => e.stopPropagation()}
                      className="cursor-move"
                    >
                      {/* Selection outline */}
                      {isSel && (
                        <rect
                          x={bounds.x}
                          y={bounds.y}
                          width={bounds.w}
                          height={bounds.h}
                          fill="#005147"
                          fillOpacity="0.08"
                          stroke="#005147"
                          strokeWidth="0.9"
                          strokeDasharray="2.5 1.5"
                        />
                      )}

                      {/* Transparent hit padding for thin lines/small symbols */}
                      <rect
                        x={bounds.x}
                        y={bounds.y}
                        width={bounds.w}
                        height={bounds.h}
                        fill="transparent"
                      />

                      {item.kind === 'text' && (
                        <text
                          x={item.x}
                          y={item.y}
                          fontSize={item.fontSize}
                          fontFamily={getItemFontCss(item.fontFamily)}
                          fontWeight={item.bold ? '700' : '400'}
                          textAnchor={item.align || 'start'}
                          fill={getColorHex(item.color)}
                        >
                          {item.text}
                        </text>
                      )}

                      {item.kind === 'badge' && (
                        <g>
                          <rect
                            x={item.x}
                            y={item.y}
                            width={item.w}
                            height={item.h}
                            fill={getColorHex(item.bgColor)}
                          />
                          <text
                            x={item.x + 4}
                            y={item.y + item.h - Math.max(2, (item.h - item.fontSize * 0.72) / 2)}
                            fontSize={item.fontSize}
                            fontFamily="Instrument Sans, sans-serif"
                            fontWeight="700"
                            fill={getColorHex(item.textColor)}
                          >
                            {item.text}
                          </text>
                        </g>
                      )}

                      {item.kind === 'line' && (
                        <g>
                          <line
                            x1={item.x}
                            y1={item.y}
                            x2={item.x + item.dx}
                            y2={item.y + item.dy}
                            stroke={getColorHex(item.color)}
                            strokeWidth={item.strokeWidth}
                          />
                          {item.doubleLine && Math.abs(item.dx) < Math.abs(item.dy) && (
                            <>
                              <line
                                x1={item.x + (item.dotsSide === 'right' ? 2.8 : -2.8)}
                                y1={item.y}
                                x2={item.x + item.dx + (item.dotsSide === 'right' ? 2.8 : -2.8)}
                                y2={item.y + item.dy}
                                stroke={getColorHex(item.color)}
                                strokeWidth={0.7}
                              />
                              {item.dotsSide && (
                                <text
                                  x={item.x + (item.dotsSide === 'right' ? 5.2 : -8)}
                                  y={item.y + item.dy / 2 + 4}
                                  fontSize={11}
                                  fontWeight="700"
                                  fontFamily="Instrument Sans, sans-serif"
                                  fill={getColorHex(item.color)}
                                >
                                  :
                                </text>
                              )}
                            </>
                          )}
                        </g>
                      )}

                      {item.kind === 'rhythm' && (() => {
                        const nx = item.x;
                        const sy = item.y;
                        const s = item.scale || 1;
                        const vs = s * (item.vScale || 1.35);
                        const rs = s * 1.24;
                        const rvs = vs * 1.22;
                        const strokeW = Math.max(0.95, 0.95 * s);
                        const col = getColorHex(item.color);
                        if (!item.isRest) {
                          const hollow = item.figure === 'whole' || item.figure === 'half';
                          return (
                            <g>
                              <polygon
                                points={`${nx - 3 * s},${sy + 2.4 * vs} ${nx + 0.5 * s},${sy - 2.6 * vs} ${
                                  nx + 3.2 * s
                                },${sy - 2 * vs} ${nx - 0.3 * s},${sy + 3 * vs}`}
                                fill={hollow ? 'none' : col}
                                stroke={col}
                                strokeWidth={strokeW}
                              />
                              {item.figure !== 'whole' && (
                                <line
                                  x1={nx + 2.9 * s}
                                  y1={sy - 1.8 * vs}
                                  x2={nx + 2.9 * s}
                                  y2={sy - 13 * vs}
                                  stroke={col}
                                  strokeWidth={strokeW}
                                />
                              )}
                              {(item.figure === 'eighth' || item.figure === 'sixteenth') && (
                                <line
                                  x1={nx + 2.9 * s}
                                  y1={sy - 13 * vs}
                                  x2={nx + 6.3 * s}
                                  y2={sy - 9.4 * vs}
                                  stroke={col}
                                  strokeWidth={strokeW}
                                />
                              )}
                              {item.figure === 'sixteenth' && (
                                <line
                                  x1={nx + 2.9 * s}
                                  y1={sy - 10.2 * vs}
                                  x2={nx + 6.3 * s}
                                  y2={sy - 6.6 * vs}
                                  stroke={col}
                                  strokeWidth={strokeW}
                                />
                              )}
                              {item.accent && (
                                <polyline
                                  points={`${nx - 3 * s},${sy - 18.5 * vs} ${nx + 2.5 * s},${sy - 16.5 * vs} ${
                                    nx - 3 * s
                                  },${sy - 14.5 * vs}`}
                                  fill="none"
                                  stroke={col}
                                  strokeWidth={strokeW}
                                />
                              )}
                              {item.dotted && (
                                <rect
                                  x={nx + 4.4 * s}
                                  y={sy - 2 * vs}
                                  width={1.5 * s}
                                  height={1.5 * vs}
                                  fill={col}
                                />
                              )}
                            </g>
                          );
                        }
                        return (
                          <g>
                            {item.figure === 'whole' && (
                              <rect x={nx - 3.2 * rs} y={sy} width={6.4 * rs} height={2.6 * rvs} fill={col} />
                            )}
                            {item.figure === 'half' && (
                              <rect x={nx - 3.2 * rs} y={sy - 2.6 * rvs} width={6.4 * rs} height={2.6 * rvs} fill={col} />
                            )}
                            {item.figure === 'quarter' && (
                              <polyline
                                points={`${nx - 1.1 * rs},${sy - 5.5 * rvs} ${nx + 1.6 * rs},${sy - 2.2 * rvs} ${
                                  nx - 1.6 * rs
                                },${sy + 1.2 * rvs} ${nx + 1.3 * rs},${sy + 4.5 * rvs}`}
                                fill="none"
                                stroke={col}
                                strokeWidth={Math.max(1.1, 1.1 * rs)}
                              />
                            )}
                            {(item.figure === 'eighth' || item.figure === 'sixteenth') && (
                              <>
                                <line
                                  x1={nx + 1.5 * rs}
                                  y1={sy - 4.4 * rvs}
                                  x2={nx - 1 * rs}
                                  y2={sy + 4.4 * rvs}
                                  stroke={col}
                                  strokeWidth={Math.max(0.95, 0.95 * rs)}
                                />
                                <rect
                                  x={nx - 2 * rs}
                                  y={sy - 4.4 * rvs}
                                  width={1.8 * rs}
                                  height={1.8 * rvs}
                                  fill={col}
                                />
                                {item.figure === 'sixteenth' && (
                                  <rect
                                    x={nx - 2.6 * rs}
                                    y={sy - 1.4 * rvs}
                                    width={1.8 * rs}
                                    height={1.8 * rvs}
                                    fill={col}
                                  />
                                )}
                              </>
                            )}
                            {item.dotted && (
                              <rect
                                x={nx + 4 * rs}
                                y={sy - 1.9 * rvs}
                                width={1.4 * rs}
                                height={1.4 * rvs}
                                fill={col}
                              />
                            )}
                          </g>
                        );
                      })()}
                    </g>
                  );
                })}
              </svg>
            </div>
          )}
        </div>

        {/* Right Inspector Sidebar */}
        <aside className="w-full lg:w-72 bg-light-surface-container-lowest border-t lg:border-t-0 lg:border-l border-light-outline-variant p-gutter-md flex flex-col gap-gutter-md overflow-y-auto shrink-0">
          {singleSelected ? (
            <>
              <div className="pb-gutter-xs border-b border-light-outline-variant flex items-start justify-between gap-gutter-xs">
                <div>
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Objeto selecionado
                  </span>
                  <h3 className="font-title text-title-md text-light-on-surface">
                    {singleSelected.label}
                  </h3>
                </div>
                {singleSelected.barIdx !== undefined && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!currentPage) return;
                      const ids = currentPage.items
                        .filter((it) => it.barIdx === singleSelected.barIdx)
                        .map((it) => it.id);
                      setSelectedIds(ids);
                    }}
                    className="px-gutter-sm py-1 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm text-light-primary hover:bg-light-surface-container shrink-0"
                  >
                    Compasso inteiro
                  </button>
                )}
              </div>

              {(singleSelected.kind === 'text' || singleSelected.kind === 'badge') && (
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface-variant">Texto</span>
                  <input
                    type="text"
                    value={singleSelected.text}
                    onChange={(e) => {
                      const val = e.target.value;
                      updateSelectedItems(
                        (it) =>
                          it.kind === 'text' || it.kind === 'badge' ? { ...it, text: val } : it,
                        false
                      );
                    }}
                    className="px-gutter-sm py-1.5 rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
                  />
                </label>
              )}

              {(singleSelected.kind === 'text' || singleSelected.kind === 'badge') && (
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      Tamanho da fonte
                    </span>
                    <span className="font-mono text-mono-sm tabular-nums">
                      {singleSelected.fontSize} pt
                    </span>
                  </div>
                  <input
                    type="range"
                    min={6}
                    max={36}
                    step={0.5}
                    value={singleSelected.fontSize}
                    onChange={(e) => {
                      const sz = Number(e.target.value);
                      updateSelectedItems(
                        (it) =>
                          it.kind === 'text' || it.kind === 'badge' ? { ...it, fontSize: sz } : it,
                        false
                      );
                    }}
                    className="w-full accent-light-primary"
                  />
                </div>
              )}

              {singleSelected.kind === 'text' && (
                <div className="grid grid-cols-2 gap-gutter-xs">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-light-on-surface-variant">Fonte</span>
                    <select
                      value={singleSelected.fontFamily}
                      onChange={(e) => {
                        const ff = e.target.value as PdfFontFamily;
                        updateSelectedItems((it) =>
                          it.kind === 'text' ? { ...it, fontFamily: ff } : it
                        );
                      }}
                      className="rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm py-1 px-gutter-xs"
                    >
                      <option value="serif">Editorial (Serif)</option>
                      <option value="sans">Limpa (Sans)</option>
                      <option value="mono">Monoespaço</option>
                    </select>
                  </label>
                  <div className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-light-on-surface-variant">Peso</span>
                    <button
                      type="button"
                      onClick={() =>
                        updateSelectedItems((it) =>
                          it.kind === 'text' ? { ...it, bold: !it.bold } : it
                        )
                      }
                      aria-pressed={Boolean(singleSelected.bold)}
                      className={`py-1 rounded border font-label text-label-sm ${
                        singleSelected.bold
                          ? 'bg-light-primary text-light-on-primary border-light-primary'
                          : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant'
                      }`}
                    >
                      Negrito
                    </button>
                  </div>
                </div>
              )}

              {singleSelected.kind === 'line' && (
                <div className="grid grid-cols-2 gap-gutter-xs">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      ΔX (largura)
                    </span>
                    <input
                      type="number"
                      value={Math.round(singleSelected.dx)}
                      onChange={(e) => {
                        const dx = Number(e.target.value) || 0;
                        updateSelectedItems(
                          (it) => (it.kind === 'line' ? { ...it, dx } : it),
                          false
                        );
                      }}
                      className="px-gutter-xs py-1 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm tabular-nums"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      ΔY (altura)
                    </span>
                    <input
                      type="number"
                      value={Math.round(singleSelected.dy)}
                      onChange={(e) => {
                        const dy = Number(e.target.value) || 0;
                        updateSelectedItems(
                          (it) => (it.kind === 'line' ? { ...it, dy } : it),
                          false
                        );
                      }}
                      className="px-gutter-xs py-1 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm tabular-nums"
                    />
                  </label>
                </div>
              )}

              {singleSelected.kind === 'rhythm' && (
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      Escala do símbolo
                    </span>
                    <span className="font-mono text-mono-sm tabular-nums">
                      {Math.round((singleSelected.scale || 1) * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.6}
                    max={2}
                    step={0.1}
                    value={singleSelected.scale || 1}
                    onChange={(e) => {
                      const sc = Number(e.target.value);
                      updateSelectedItems(
                        (it) => (it.kind === 'rhythm' ? { ...it, scale: sc } : it),
                        false
                      );
                    }}
                    className="w-full accent-light-primary"
                  />
                </div>
              )}

              {/* Color Swatches */}
              <div className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface-variant">Cor</span>
                <div className="flex items-center gap-gutter-xs">
                  {COLOR_OPTIONS.map((opt) => {
                    const activeColor =
                      singleSelected.kind === 'badge'
                        ? singleSelected.bgColor
                        : singleSelected.color;
                    const isActive = activeColor === opt.token;
                    return (
                      <button
                        key={opt.token}
                        type="button"
                        onClick={() =>
                          updateSelectedItems((it) =>
                            it.kind === 'badge'
                              ? { ...it, bgColor: opt.token }
                              : { ...it, color: opt.token }
                          )
                        }
                        title={opt.label}
                        className={`w-7 h-7 rounded-full border-2 transition-transform ${opt.bgClass} ${
                          isActive ? 'border-light-primary scale-110' : 'border-light-outline-variant'
                        }`}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Exact Position X / Y */}
              <div className="grid grid-cols-2 gap-gutter-xs">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface-variant">Posição X</span>
                  <input
                    type="number"
                    value={Math.round(singleSelected.x)}
                    onChange={(e) => {
                      const nx = Number(e.target.value) || 0;
                      updateSelectedItems((it) => ({ ...it, x: nx }), false);
                    }}
                    className="px-gutter-xs py-1 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm tabular-nums"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface-variant">Posição Y</span>
                  <input
                    type="number"
                    value={Math.round(singleSelected.y)}
                    onChange={(e) => {
                      const ny = Number(e.target.value) || 0;
                      updateSelectedItems((it) => ({ ...it, y: ny }), false);
                    }}
                    className="px-gutter-xs py-1 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm tabular-nums"
                  />
                </label>
              </div>

              {/* Object Actions */}
              <div className="flex items-center gap-gutter-xs pt-gutter-xs border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={handleDuplicateSelected}
                  className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm hover:bg-light-surface-container"
                >
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">content_copy</span>
                  <span>Duplicar</span>
                </button>
                <button
                  type="button"
                  onClick={handleDeleteSelected}
                  className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm text-light-error hover:bg-light-surface-container"
                >
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">delete</span>
                  <span>Remover</span>
                </button>
              </div>
            </>
          ) : selectedItems.length > 1 ? (
            <div className="flex flex-col gap-gutter-sm">
              <div className="pb-gutter-xs border-b border-light-outline-variant">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Seleção múltipla
                </span>
                <h3 className="font-title text-title-md text-light-on-surface">
                  {selectedItems.length} objetos selecionados
                </h3>
              </div>

              <div className="flex items-center gap-gutter-xs">
                <button
                  type="button"
                  onClick={() => {
                    const minX = Math.min(...selectedItems.map((it) => it.x));
                    updateSelectedItems((it) => ({ ...it, x: minX }));
                  }}
                  className="flex-1 py-1.5 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm hover:bg-light-surface-container"
                >
                  Alinhar X
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const minY = Math.min(...selectedItems.map((it) => it.y));
                    updateSelectedItems((it) => ({ ...it, y: minY }));
                  }}
                  className="flex-1 py-1.5 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm hover:bg-light-surface-container"
                >
                  Alinhar Y
                </button>
              </div>

              <div className="flex items-center gap-gutter-xs">
                <button
                  type="button"
                  onClick={handleDuplicateSelected}
                  className="flex-1 py-1.5 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm hover:bg-light-surface-container"
                >
                  Duplicar
                </button>
                <button
                  type="button"
                  onClick={handleDeleteSelected}
                  className="flex-1 py-1.5 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm text-light-error hover:bg-light-surface-container"
                >
                  Remover
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-gutter-sm">
              <h3 className="font-title text-title-md text-light-on-surface">
                Modo Diagramação Livre
              </h3>
              <p className="font-body text-body-sm text-light-on-surface-variant leading-relaxed">
                Clique e arraste qualquer acorde, barra de compasso, título, marcador, pausa ou nota rítmica na folha. As alterações valem somente para este PDF e não modificam sua cifra original.
              </p>
              <div className="p-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-1 font-body text-body-sm text-light-on-surface-variant">
                <span>• <strong>Shift + Clique</strong>: seleciona vários objetos</span>
                <span>• <strong>Setas do teclado</strong>: ajuste fino de posição</span>
                <span>• <strong>Mover compasso</strong>: arrasta o compasso todo junto</span>
                <span>• <strong>Delete</strong>: remove o objeto do PDF</span>
              </div>
              <div className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                {currentPage ? `${currentPage.items.length} objetos nesta página` : ''}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
