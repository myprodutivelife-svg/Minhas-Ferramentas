import React, { useMemo, useState } from 'react';
import { CustomChord, SongChart } from '../types/music';
import {
  applyVoicing,
  getVoicingOptions,
  NOTE_NAMES,
  parseChord,
  resolveBarChordSymbol,
  transposeSymbol,
} from '../utils/musicTheory';
import { buildRhythmTimeline, getEffectiveBarTimeSig } from '../utils/rhythm';
import { SoundPreset } from '../utils/audioEngine';
import { getNudgeTranslateClass } from '../utils/nudge';
import { PianoKeyboard } from './PianoKeyboard';
import { RhythmStaff } from './RhythmStaff';

interface MobilePracticeViewProps {
  charts: SongChart[];
  song: SongChart;
  transposeOffset: number;
  selectedBarIdx: number;
  selectedChordSubIdx: number;
  isPlaying: boolean;
  isCountingIn: boolean;
  countInBeat: number;
  currentBeat: number;
  activeRhythmEventIdx: number | null;
  beatsPerBar: number;
  metronomeEnabled: boolean;
  accompEnabled: boolean;
  customChords: CustomChord[];
  selectedVoicingId: string;
  soundPreset: SoundPreset;
  onSelectSong: (songId: string) => void;
  onNavigateLibrary: () => void;
  onOpenShareModal: () => void;
  onTranspose: (delta: number) => void;
  onBpmChange: (bpm: number) => void;
  onSelectBar: (barIdx: number, subIdx?: number) => void;
  onCycleVoicing: (options: string[]) => void;
  onChangeSoundPreset: (preset: SoundPreset) => void;
  onTogglePlay: () => void;
  onStop: () => void;
  onToggleMetronome: () => void;
  onToggleAccomp: () => void;
}

export const MobilePracticeView: React.FC<MobilePracticeViewProps> = ({
  charts,
  song,
  transposeOffset,
  selectedBarIdx,
  selectedChordSubIdx,
  isPlaying,
  isCountingIn,
  countInBeat,
  currentBeat,
  activeRhythmEventIdx,
  beatsPerBar,
  metronomeEnabled,
  accompEnabled,
  customChords,
  selectedVoicingId,
  soundPreset,
  onSelectSong,
  onNavigateLibrary,
  onOpenShareModal,
  onTranspose,
  onBpmChange,
  onSelectBar,
  onCycleVoicing,
  onChangeSoundPreset,
  onTogglePlay,
  onStop,
  onToggleMetronome,
  onToggleAccomp,
}) => {
  const [pianoOpen, setPianoOpen] = useState(true);

  const transposedKey = transposeSymbol(song.key, transposeOffset);

  const activeSymbol = useMemo(() => {
    const curBar = song.bars[selectedBarIdx];
    if (
      isPlaying &&
      !isCountingIn &&
      activeRhythmEventIdx !== null &&
      curBar?.rhythm?.[activeRhythmEventIdx]
    ) {
      const timeSig = getEffectiveBarTimeSig(song.bars, selectedBarIdx, song.timeSig);
      const timeline = buildRhythmTimeline(song.bars, selectedBarIdx, timeSig);
      const item = timeline[activeRhythmEventIdx];
      if (item?.resolvedChord) {
        return transposeSymbol(item.resolvedChord, transposeOffset);
      }
    }
    const resolved = resolveBarChordSymbol(song.bars, selectedBarIdx, selectedChordSubIdx);
    return resolved ? transposeSymbol(resolved, transposeOffset) : '';
  }, [
    song.bars,
    song.timeSig,
    selectedBarIdx,
    selectedChordSubIdx,
    transposeOffset,
    isPlaying,
    isCountingIn,
    activeRhythmEventIdx,
  ]);

  const parsed = useMemo(() => {
    if (!activeSymbol) {
      return {
        symbol: '—',
        name: 'Compasso vazio',
        rootSemitone: 0,
        notes: [],
        degrees: [],
        isCustom: false,
      };
    }
    return parseChord(activeSymbol, customChords) || parseChord('C6', customChords)!;
  }, [activeSymbol, customChords]);

  const voicingOptions = useMemo(() => getVoicingOptions(parsed.notes.length), [parsed.notes.length]);
  const effectiveVoicing = voicingOptions.find((v) => v.id === selectedVoicingId) || voicingOptions[0];

  const voiced = useMemo(
    () => applyVoicing(parsed.notes, parsed.degrees, effectiveVoicing.id, parsed.bassSemitone),
    [parsed, effectiveVoicing.id]
  );

  const shortVoicingLabel = effectiveVoicing.label
    .replace('Inversão', 'Inv.');

  return (
    <div className="md:hidden min-h-screen flex flex-col max-w-md mx-auto bg-light-background">
      {/* Compact Mobile Header */}
      <header className="sticky top-0 z-30 bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-md py-gutter-sm flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm min-w-0">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded bg-light-primary text-light-on-primary shrink-0">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">piano</span>
            </span>
            <label htmlFor="mobile-song-select" className="sr-only">Selecionar cifra</label>
            <select
              id="mobile-song-select"
              value={song.id}
              onChange={(e) => onSelectSong(e.target.value)}
              className="rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-label text-label-lg py-1 pl-gutter-sm pr-gutter-lg focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary truncate"
            >
              {charts.map((c) => (
                <option key={c.id} value={c.id}>{c.title}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-gutter-xs shrink-0">
            <button
              type="button"
              onClick={onNavigateLibrary}
              aria-label="Abrir biblioteca"
              className="inline-flex items-center justify-center w-8 h-8 rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">library_music</span>
            </button>
            <button
              id="mobile-share-btn"
              type="button"
              onClick={onOpenShareModal}
              aria-label="Compartilhar ou exportar PDF"
              className="inline-flex items-center justify-center w-8 h-8 rounded bg-light-surface-container-low border border-light-outline-variant text-light-primary hover:bg-light-surface-container"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">ios_share</span>
            </button>
          </div>
        </div>

        {/* Compact Key & Tempo Strip */}
        <div className="flex items-center justify-between gap-gutter-xs">
          <div className="flex items-center gap-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded px-gutter-sm py-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">Tom</span>
            <button
              type="button"
              onClick={() => onTranspose(-1)}
              aria-label="Descer meio tom"
              className="inline-flex items-center justify-center w-5 h-5 rounded-sm hover:bg-light-surface-container text-light-on-surface"
            >
              <span className="material-symbols-outlined text-body-sm" aria-hidden="true">remove</span>
            </button>
            <span className="font-mono text-mono-sm text-light-primary tabular-nums px-1">{transposedKey}</span>
            <button
              type="button"
              onClick={() => onTranspose(1)}
              aria-label="Subir meio tom"
              className="inline-flex items-center justify-center w-5 h-5 rounded-sm hover:bg-light-surface-container text-light-on-surface"
            >
              <span className="material-symbols-outlined text-body-sm" aria-hidden="true">add</span>
            </button>
          </div>

          <div className="flex items-center gap-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded px-gutter-sm py-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">BPM</span>
            <input
              type="number"
              value={song.bpm}
              min={40}
              max={240}
              onChange={(e) => onBpmChange(Math.max(40, Math.min(240, Number(e.target.value) || 80)))}
              aria-label="Andamento BPM"
              className="w-11 bg-transparent border-0 p-0 text-center font-mono text-mono-sm text-light-on-surface tabular-nums focus:outline-none focus:ring-0"
            />
          </div>

          <span className="font-mono text-mono-sm px-gutter-sm py-1 rounded bg-light-surface-container text-light-on-surface tabular-nums">
            {song.timeSig}
          </span>
        </div>
      </header>

      {/* Main Scrollable Lead Sheet */}
      <main className="flex-1 p-gutter-md pb-64">
        <article className="p-gutter-md rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface">
          <header className="pb-gutter-sm mb-gutter-md border-b border-light-outline-variant">
            <p className="font-body text-body-sm text-light-on-surface-variant">
              No estilo de: {song.style}
            </p>
            <h1 className="font-headline text-display-lg-mobile text-light-on-surface">
              {song.title}
            </h1>
            <p className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums mt-1">
              Tom {transposedKey} | {song.bpm} BPM | {song.timeSig}
            </p>
          </header>

          {/* 4-Column Compact Real Book Bar Grid */}
          <div className="grid grid-cols-4 gap-y-2" role="grid" aria-label="Grade de compassos">
            {song.bars.map((bar, idx) => {
              const isSel = idx === selectedBarIdx;
              const displayedChords = bar.chords.map((c) => transposeSymbol(c, transposeOffset));
              const chordCount = displayedChords.length;
              const totalChars = displayedChords.join('').length;
              const hasRhythm = Boolean(bar.rhythm && bar.rhythm.length > 0);
              const hasExplicitRhythmChords = Boolean(
                bar.rhythm?.some((ev) => !ev.isRest && Boolean(ev.chord))
              );

              const spanTwo =
                (hasRhythm && ((bar.rhythm?.length || 0) >= 4 || chordCount >= 2 || totalChars > 8)) ||
                chordCount >= 3 ||
                (chordCount === 2 && totalChars > 9) ||
                (chordCount === 1 && totalChars > 8);
              const barSpan: 1 | 2 = spanTwo ? 2 : 1;
              const effectiveChars = totalChars + (bar.timeSig ? 3 : 0);

              let cls = `relative ${
                hasRhythm ? 'min-h-24' : 'min-h-10'
              } px-1 py-1 flex items-center justify-between transition-colors `;
              cls +=
                bar.barlineLeft === '|:' || bar.barlineLeft === '||'
                  ? 'border-l-2 border-light-on-surface '
                  : 'border-l border-light-on-surface ';
              if (bar.barlineRight === ':|' || bar.barlineRight === '|') {
                cls += 'border-r border-light-on-surface ';
              }
              if (bar.ending) cls += 'border-t border-light-on-surface ';
              cls += isSel
                ? 'bg-light-primary text-light-on-primary rounded-sm '
                : 'hover:bg-light-surface-container-low cursor-pointer ';
              if (spanTwo) cls += 'col-span-2 ';

              const barTimeSig = getEffectiveBarTimeSig(song.bars, idx, song.timeSig);

              return (
                <div
                  key={idx}
                  role="gridcell"
                  onClick={() => onSelectBar(idx, 0)}
                  className={cls}
                >
                  {bar.section && (
                    <span className="absolute -top-2.5 left-0.5 px-1 rounded-sm bg-light-on-surface text-light-surface-container-lowest font-label text-label-sm leading-none">
                      {bar.section}
                    </span>
                  )}
                  {bar.ending && (
                    <span
                      className={`absolute top-0.5 left-1 font-mono text-mono-sm leading-none ${
                        isSel ? 'text-light-on-primary' : 'text-light-on-surface-variant'
                      }`}
                    >
                      {bar.ending}
                    </span>
                  )}
                  {bar.timeSig && (
                    <span
                      className={`font-mono text-mono-sm mr-0.5 shrink-0 ${
                        isSel ? 'text-light-on-primary' : 'text-light-on-surface'
                      }`}
                    >
                      {bar.timeSig}
                    </span>
                  )}

                  {hasRhythm ? (
                    <div className="flex-1 flex flex-col justify-center min-w-0">
                      {!hasExplicitRhythmChords && (
                        <div
                          className={`flex items-center ${
                            chordCount >= 3 ? 'justify-between gap-0.5' : 'justify-start gap-1.5'
                          } mb-0.5 pl-0.5 min-w-0`}
                        >
                          {displayedChords.map((sym, sIdx) => {
                            const rMobCls =
                              chordCount >= 4 || effectiveChars > 16 * barSpan
                                ? 'text-title-md font-bold tracking-tight leading-tight'
                                : 'text-headline-md font-bold leading-tight';
                            return (
                              <button
                                key={sIdx}
                                type="button"
                                onClick={(ev) => {
                                  ev.stopPropagation();
                                  onSelectBar(idx, sIdx);
                                }}
                                className={`font-title ${rMobCls} ${getNudgeTranslateClass(bar.chordOffsets?.[sIdx])} whitespace-nowrap truncate min-w-0 ${
                                  isSel ? 'text-light-on-primary' : 'text-light-on-surface'
                                }`}
                              >
                                {sym}
                              </button>
                            );
                          })}
                        </div>
                      )}
                      <RhythmStaff
                        bars={song.bars}
                        barIdx={idx}
                        timeSig={barTimeSig}
                        transposeOffset={transposeOffset}
                        playingEventIdx={
                          isPlaying && !isCountingIn && isSel ? activeRhythmEventIdx : null
                        }
                        compact
                        isSelectedBar={isSel}
                        showChordLabelsAbove={hasExplicitRhythmChords}
                        span={barSpan}
                      />
                    </div>
                  ) : (
                    <div
                      className={`flex-1 flex items-center min-w-0 pl-0.5 ${
                        chordCount >= 3
                          ? 'justify-between gap-0.5'
                          : 'justify-start gap-1.5'
                      }`}
                    >
                      {displayedChords.map((sym, sIdx) => {
                        const sizeCls =
                          chordCount >= 4
                            ? effectiveChars > 18
                              ? 'text-xs font-semibold tracking-tight leading-tight'
                              : 'text-label-sm leading-tight'
                            : chordCount === 3
                            ? effectiveChars > 15
                              ? 'text-xs font-semibold tracking-tight leading-tight'
                              : 'text-label-sm leading-tight'
                            : chordCount === 2
                            ? (!spanTwo && effectiveChars > 8) || effectiveChars > 15
                              ? 'text-label-sm font-semibold'
                              : 'text-body-sm font-semibold'
                            : effectiveChars > 6
                            ? 'text-body-sm font-semibold'
                            : 'text-title-md';
                        return (
                          <button
                            key={sIdx}
                            type="button"
                            onClick={(ev) => {
                              ev.stopPropagation();
                              onSelectBar(idx, sIdx);
                            }}
                            className={`font-title whitespace-nowrap truncate min-w-0 ${sizeCls} ${getNudgeTranslateClass(bar.chordOffsets?.[sIdx])} ${
                              isSel ? 'text-light-on-primary' : 'text-light-on-surface'
                            }`}
                          >
                            {sym}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </article>
      </main>

      {/* Docked Bottom Piano & Practice Transport */}
      <section
        className="fixed bottom-0 left-0 right-0 z-40 max-w-md mx-auto bg-light-surface-container-lowest border-t border-light-outline-variant px-gutter-md py-gutter-sm flex flex-col gap-gutter-sm"
        aria-label="Piano e Controle de Prática"
      >
        <div className="flex items-center justify-between gap-gutter-xs">
          <div className="flex items-center gap-gutter-sm min-w-0">
            <span className="font-headline text-headline-md text-light-primary">{activeSymbol}</span>
            <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums truncate">
              {voiced.notes.map((m) => NOTE_NAMES[m % 12]).join(' · ')}
            </span>
          </div>

          <div className="flex items-center gap-gutter-xs shrink-0">
            <button
              type="button"
              onClick={() => {
                const order: SoundPreset[] = ['rhodes', 'grand', 'nylon'];
                const next = order[(order.indexOf(soundPreset) + 1) % order.length];
                onChangeSoundPreset(next);
              }}
              aria-label="Alternar timbre do instrumento"
              className="px-gutter-sm py-1 rounded-full bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm text-light-primary hover:bg-light-surface-container"
            >
              {soundPreset === 'rhodes' ? 'Rhodes' : soundPreset === 'grand' ? 'Piano' : 'Violão'}
            </button>
            <button
              type="button"
              onClick={() => onCycleVoicing(voicingOptions.map((v) => v.id))}
              className="px-gutter-sm py-1 rounded-full bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm text-light-on-surface hover:bg-light-surface-container"
            >
              {shortVoicingLabel}
            </button>
            <button
              type="button"
              onClick={() => setPianoOpen((v) => !v)}
              aria-expanded={pianoOpen}
              aria-label="Mostrar ou ocultar teclado"
              className="inline-flex items-center justify-center w-7 h-7 rounded bg-light-surface-container text-light-primary"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                {pianoOpen ? 'expand_more' : 'expand_less'}
              </span>
            </button>
          </div>
        </div>

        {pianoOpen && (
          <PianoKeyboard
            compact
            activeNotes={voiced.notes}
            rootSemitone={parsed.rootSemitone}
            onKeyClick={() => {}}
          />
        )}

        <div className="flex items-center justify-between gap-gutter-xs pt-gutter-xs border-t border-light-outline-variant">
          <div className="flex items-center gap-gutter-xs">
            <button
              type="button"
              onClick={onTogglePlay}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                {isPlaying ? 'pause' : 'play_arrow'}
              </span>
              <span>{isPlaying ? 'Pausar' : 'Praticar'}</span>
            </button>
            <button
              type="button"
              onClick={onStop}
              aria-label="Parar"
              className="inline-flex items-center justify-center w-8 h-8 rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">stop</span>
            </button>
          </div>

          <div className="flex items-center gap-1" aria-label={isPlaying && isCountingIn ? 'Contagem inicial do compasso' : 'Pulso do compasso'}>
            {isPlaying && isCountingIn && (
              <span className="font-label text-label-sm text-light-secondary font-medium mr-0.5">
                Cont.
              </span>
            )}
            {Array.from({ length: beatsPerBar }).map((_, i) => {
              const isCountBeat = isPlaying && isCountingIn && countInBeat === i;
              const act = isPlaying && !isCountingIn && currentBeat === i;
              return (
                <span
                  key={i}
                  className={`inline-flex items-center justify-center w-5 h-5 rounded-full font-mono text-mono-sm tabular-nums ${
                    isCountBeat
                      ? 'bg-light-secondary text-light-on-secondary'
                      : act
                      ? i === 0
                        ? 'bg-light-secondary text-light-on-secondary'
                        : 'bg-light-primary text-light-on-primary'
                      : 'bg-light-surface-container text-light-on-surface-variant'
                  }`}
                >
                  {i + 1}
                </span>
              );
            })}
          </div>

          <div className="flex items-center gap-gutter-xs">
            <button
              type="button"
              onClick={onToggleMetronome}
              aria-pressed={metronomeEnabled}
              aria-label="Alternar metrônomo"
              className={`inline-flex items-center justify-center w-8 h-8 rounded-full ${
                metronomeEnabled
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-light-surface-container-low border border-light-outline-variant text-light-on-surface'
              }`}
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">timer</span>
            </button>
            <button
              type="button"
              onClick={onToggleAccomp}
              aria-pressed={accompEnabled}
              aria-label="Alternar acompanhamento"
              className={`inline-flex items-center justify-center w-8 h-8 rounded-full ${
                accompEnabled
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-light-surface-container-low border border-light-outline-variant text-light-on-surface'
              }`}
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">piano</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
