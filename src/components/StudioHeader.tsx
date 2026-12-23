import React from 'react';
import { AppView, SongChart } from '../types/music';
import { transposeSymbol } from '../utils/musicTheory';

interface StudioHeaderProps {
  view: AppView;
  onNavigate: (view: AppView) => void;
  charts: SongChart[];
  currentSong?: SongChart;
  transposeOffset: number;
  onSelectSong: (songId: string) => void;
  onNewBlankSong: () => void;
  onTranspose: (delta: number) => void;
  onBpmChange: (bpm: number) => void;
  onTimeSigChange: (timeSig: string) => void;
  onSaveChart: () => void;
  onOpenShareModal: () => void;
}

export const StudioHeader: React.FC<StudioHeaderProps> = ({
  view,
  onNavigate,
  charts,
  currentSong,
  transposeOffset,
  onSelectSong,
  onNewBlankSong,
  onTranspose,
  onBpmChange,
  onTimeSigChange,
  onSaveChart,
  onOpenShareModal,
}) => {
  const transposedKey = currentSong ? transposeSymbol(currentSong.key, transposeOffset) : 'C';

  return (
    <header
      className={`sticky top-0 z-30 bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-lg py-gutter-sm ${
        view === 'workspace' ? 'hidden md:block' : 'block'
      }`}
    >
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-gutter-md">
        {/* Brand + Navigation + Song Switcher */}
        <div className="flex flex-wrap items-center gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded bg-light-primary text-light-on-primary">
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">piano</span>
            </span>
            <span className="font-headline text-headline-md text-light-on-surface">Cadência</span>
          </div>

          <div className="h-6 w-px bg-light-outline-variant hidden sm:block" aria-hidden="true" />

          <nav aria-label="Navegação principal" className="flex items-center gap-gutter-xs">
            <button
              type="button"
              onClick={() => onNavigate('workspace')}
              aria-current={view === 'workspace' ? 'page' : undefined}
              className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded font-label text-label-lg transition-colors duration-state-change whitespace-nowrap shrink-0 ${
                view === 'workspace'
                  ? 'bg-light-surface-container text-light-primary'
                  : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface'
              }`}
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">edit_note</span>
              <span>Editor &amp; Piano</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('library')}
              aria-current={view === 'library' ? 'page' : undefined}
              className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded font-label text-label-lg transition-colors duration-state-change whitespace-nowrap shrink-0 ${
                view === 'library'
                  ? 'bg-light-surface-container text-light-primary'
                  : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface'
              }`}
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">library_music</span>
              <span>Biblioteca</span>
            </button>
          </nav>

          {view === 'workspace' && currentSong && (
            <div className="flex items-center gap-gutter-sm">
              <label htmlFor="song-select" className="sr-only">Selecionar cifra</label>
              <select
                id="song-select"
                value={currentSong.id}
                onChange={(e) => {
                  if (e.target.value === '__nova__') {
                    onNewBlankSong();
                  } else {
                    onSelectSong(e.target.value);
                  }
                }}
                className="rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-label text-label-lg py-gutter-xs pl-gutter-sm pr-gutter-lg focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary max-w-56 truncate"
              >
                {charts.map((chart) => (
                  <option key={chart.id} value={chart.id}>
                    {chart.title} ({chart.style})
                  </option>
                ))}
                <option value="__nova__">+ Nova cifra em branco</option>
              </select>
            </div>
          )}
        </div>

        {/* Right Controls */}
        {view === 'workspace' && currentSong ? (
          <div className="flex flex-wrap items-center gap-gutter-md">
            <div className="flex items-center gap-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded px-gutter-sm py-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant">Tom</span>
              <button
                id="transpose-down"
                type="button"
                onClick={() => onTranspose(-1)}
                aria-label="Descer meio tom"
                className="inline-flex items-center justify-center w-6 h-6 rounded-sm hover:bg-light-surface-container text-light-on-surface"
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">remove</span>
              </button>
              <span id="song-key-badge" className="font-mono text-mono-md text-light-primary tabular-nums px-gutter-xs">
                {transposedKey}
              </span>
              <button
                id="transpose-up"
                type="button"
                onClick={() => onTranspose(1)}
                aria-label="Subir meio tom"
                className="inline-flex items-center justify-center w-6 h-6 rounded-sm hover:bg-light-surface-container text-light-on-surface"
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">add</span>
              </button>
            </div>

            <div className="flex items-center gap-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded px-gutter-sm py-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant">BPM</span>
              <input
                id="bpm-input"
                type="number"
                value={currentSong.bpm}
                min={40}
                max={240}
                onChange={(e) => onBpmChange(Math.max(40, Math.min(240, Number(e.target.value) || 80)))}
                aria-label="Andamento em BPM"
                className="w-14 bg-transparent border-0 p-0 text-center font-mono text-mono-md text-light-on-surface tabular-nums focus:outline-none focus:ring-0"
              />
            </div>

            <div className="flex items-center gap-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded px-gutter-sm py-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant">Compasso</span>
              <select
                id="time-sig-select"
                value={currentSong.timeSig}
                onChange={(e) => onTimeSigChange(e.target.value)}
                aria-label="Fórmula de compasso"
                className="bg-transparent border-0 p-0 pr-2 font-mono text-mono-md text-light-on-surface tabular-nums focus:outline-none focus:ring-0"
              >
                <option value="3/4">3/4</option>
                <option value="4/4">4/4</option>
                <option value="2/4">2/4</option>
                <option value="6/8">6/8</option>
              </select>
            </div>

            <div className="flex items-center gap-gutter-sm">
              <button
                id="share-export-btn"
                type="button"
                onClick={onOpenShareModal}
                aria-label="Compartilhar e exportar PDF"
                title="Compartilhar e exportar PDF"
                className="inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface-container-low border border-light-outline-variant text-light-primary transition-colors duration-state-change hover:bg-light-surface-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
              >
                <span className="material-symbols-outlined text-title-lg" aria-hidden="true">ios_share</span>
              </button>

              <button
                id="save-chart-btn"
                type="button"
                onClick={onSaveChart}
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg transition-colors duration-state-change ease-state-change hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary whitespace-nowrap shrink-0"
              >
                <span className="material-symbols-outlined text-title-lg" aria-hidden="true">check</span>
                <span>Salvar cifra</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-gutter-sm">
            <button
              id="new-chart-btn"
              type="button"
              onClick={onNewBlankSong}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg transition-colors duration-state-change ease-state-change hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary whitespace-nowrap shrink-0"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">add</span>
              <span>Nova cifra</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
};
