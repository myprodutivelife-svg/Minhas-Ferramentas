import React, { useEffect, useState } from 'react';
import { CustomChord, SongChart } from '../types/music';
import { transposeSymbol } from '../utils/musicTheory';
import { exportSongToPdf } from '../utils/pdfExport';
import { PdfCanvasEditor } from './PdfCanvasEditor';

interface ShareExportModalProps {
  isOpen: boolean;
  song: SongChart;
  transposeOffset: number;
  customChords: CustomChord[];
  onClose: () => void;
  onShowToast: (msg: string) => void;
}

export const ShareExportModal: React.FC<ShareExportModalProps> = ({
  isOpen,
  song,
  transposeOffset,
  customChords,
  onClose,
  onShowToast,
}) => {
  const [permission, setPermission] = useState<'view' | 'copy'>('view');
  const [paper, setPaper] = useState<'A4' | 'Carta'>('A4');
  const [orientation, setOrientation] = useState<'Retrato' | 'Paisagem'>('Retrato');
  const [includePiano, setIncludePiano] = useState(true);
  const [includeMeta, setIncludeMeta] = useState(true);
  const [showCanvasEditor, setShowCanvasEditor] = useState(false);

  useEffect(() => {
    if (!isOpen) setShowCanvasEditor(false);
  }, [isOpen]);

  if (!isOpen) return null;

  if (showCanvasEditor) {
    return (
      <PdfCanvasEditor
        song={song}
        paper={paper}
        orientation={orientation}
        includePiano={includePiano}
        includeMeta={includeMeta}
        transposeOffset={transposeOffset}
        customChords={customChords}
        onChangePaper={setPaper}
        onChangeOrientation={setOrientation}
        onClose={() => setShowCanvasEditor(false)}
        onExported={(filename) => {
          setShowCanvasEditor(false);
          onClose();
          onShowToast(`PDF "${filename}" gerado!`);
        }}
      />
    );
  }

  const transposedKey = transposeSymbol(song.key, transposeOffset);
  const baseOrigin =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://cadencia.app/';
  const shareUrl = `${baseOrigin}?cifra=${encodeURIComponent(song.id)}&tom=${encodeURIComponent(
    transposedKey
  )}&modo=${permission}`;

  const handleCopyLink = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      }
    } catch {
      // Fallback ignored
    }
    onShowToast('Link da cifra copiado!');
  };

  const handleExportPdf = () => {
    const filename = exportSongToPdf(song, {
      paper,
      orientation,
      includePiano,
      includeMeta,
      transposeOffset,
      customChords,
    });
    onClose();
    onShowToast(`PDF "${filename}" gerado!`);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-gutter-md bg-light-on-surface/40"
    >
      <div className="w-full max-w-lg rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md text-light-on-surface">
        <header className="flex items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-light-outline-variant">
          <div className="flex items-center gap-gutter-sm">
            <span className="material-symbols-outlined text-title-lg text-light-primary" aria-hidden="true">
              picture_as_pdf
            </span>
            <h2 id="share-modal-title" className="font-headline text-headline-md text-light-on-surface">
              Compartilhar e Exportar PDF
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            className="inline-flex items-center justify-center w-8 h-8 rounded hover:bg-light-surface-container text-light-on-surface-variant"
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">close</span>
          </button>
        </header>

        {/* Share Link Section */}
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">Link de compartilhamento</span>
          <div className="flex items-center gap-gutter-xs">
            <input
              type="text"
              readOnly
              value={shareUrl}
              className="flex-1 px-gutter-sm py-gutter-xs rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface focus:outline-none focus:ring-0"
            />
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm text-light-primary hover:bg-light-surface-container whitespace-nowrap shrink-0"
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">content_copy</span>
              <span>Copiar</span>
            </button>
          </div>
          <div className="flex items-center gap-gutter-sm pt-gutter-xs">
            <label htmlFor="share-permission-select" className="font-body text-body-sm text-light-on-surface-variant">
              Permissão:
            </label>
            <select
              id="share-permission-select"
              value={permission}
              onChange={(e) => setPermission(e.target.value as 'view' | 'copy')}
              className="rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-label text-label-sm py-1 pl-gutter-sm pr-gutter-lg focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
            >
              <option value="view">Somente leitura e prática</option>
              <option value="copy">Permitir cópia para biblioteca</option>
            </select>
          </div>
        </div>

        {/* PDF Export Options */}
        <div className="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Configurações do PDF (Grade Real Book)
          </span>

          <div className="grid grid-cols-2 gap-gutter-sm">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-body text-body-sm text-light-on-surface-variant">Tamanho do papel</span>
              <select
                value={paper}
                onChange={(e) => setPaper(e.target.value as 'A4' | 'Carta')}
                className="rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-body text-body-md py-gutter-xs px-gutter-sm focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
              >
                <option value="A4">A4 (210 × 297 mm)</option>
                <option value="Carta">Carta (Letter)</option>
              </select>
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-body text-body-sm text-light-on-surface-variant">Orientação</span>
              <select
                value={orientation}
                onChange={(e) => setOrientation(e.target.value as 'Retrato' | 'Paisagem')}
                className="rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-body text-body-md py-gutter-xs px-gutter-sm focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
              >
                <option value="Retrato">Retrato</option>
                <option value="Paisagem">Paisagem</option>
              </select>
            </label>
          </div>

          <label className="inline-flex items-center gap-gutter-sm cursor-pointer">
            <input
              type="checkbox"
              checked={includePiano}
              onChange={(e) => setIncludePiano(e.target.checked)}
              className="rounded border-light-outline-variant text-light-primary focus:ring-light-primary"
            />
            <span className="font-body text-body-md text-light-on-surface">
              Incluir dicionário de shapes no piano ao rodapé
            </span>
          </label>

          <label className="inline-flex items-center gap-gutter-sm cursor-pointer">
            <input
              type="checkbox"
              checked={includeMeta}
              onChange={(e) => setIncludeMeta(e.target.checked)}
              className="rounded border-light-outline-variant text-light-primary focus:ring-light-primary"
            />
            <span className="font-body text-body-md text-light-on-surface">
              Incluir tonalidade, andamento (BPM) e estilo
            </span>
          </label>

          {/* Print Preview Summary */}
          <div className="p-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant flex items-center justify-between gap-gutter-sm">
            <div>
              <p className="font-title text-title-md text-light-on-surface">
                {song.title} — Tom {transposedKey}
              </p>
              <p className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                {paper} · {orientation} · {song.bars.length} compassos
                {includePiano ? ' · com shapes' : ''}
              </p>
            </div>
            <span className="px-gutter-sm py-0.5 rounded-full bg-light-surface-container text-light-primary font-label text-label-sm shrink-0">
              Pronto para impressão
            </span>
          </div>
        </div>

        <footer className="flex flex-wrap items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
          <button
            type="button"
            onClick={onClose}
            className="px-gutter-md py-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:bg-light-surface-container"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => setShowCanvasEditor(true)}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-light-surface-container border border-light-primary text-light-primary font-label text-label-lg hover:bg-light-surface-container-high"
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">dashboard_customize</span>
            <span>Diagramar PDF</span>
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container"
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">download</span>
            <span>Exportar PDF</span>
          </button>
        </footer>
      </div>
    </div>
  );
};
