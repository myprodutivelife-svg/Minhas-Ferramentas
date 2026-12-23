import { Bar, RhythmEvent, RhythmFigure } from '../types/music';
import { resolveBarChordSymbol } from './musicTheory';

export interface RhythmFigureMeta {
  figure: RhythmFigure;
  label: string;
  restLabel: string;
  baseUnits: number; // In 1/32-note units: whole=32, half=16, quarter=8, eighth=4, sixteenth=2
}

export const RHYTHM_FIGURES: RhythmFigureMeta[] = [
  { figure: 'whole', label: 'Semibreve', restLabel: 'Pausa de semibreve', baseUnits: 32 },
  { figure: 'half', label: 'Mínima', restLabel: 'Pausa de mínima', baseUnits: 16 },
  { figure: 'quarter', label: 'Semínima', restLabel: 'Pausa de semínima', baseUnits: 8 },
  { figure: 'eighth', label: 'Colcheia', restLabel: 'Pausa de colcheia', baseUnits: 4 },
  { figure: 'sixteenth', label: 'Semicolcheia', restLabel: 'Pausa de semicolcheia', baseUnits: 2 },
];

export function getFigureBaseUnits(figure: RhythmFigure): number {
  switch (figure) {
    case 'whole':
      return 32;
    case 'half':
      return 16;
    case 'quarter':
      return 8;
    case 'eighth':
      return 4;
    case 'sixteenth':
      return 2;
  }
}

export function getEventUnits(ev: Pick<RhythmEvent, 'figure' | 'dotted'>): number {
  const base = getFigureBaseUnits(ev.figure);
  return ev.dotted ? Math.round(base * 1.5) : base;
}

export function getUnitsPerBeat(timeSig: string): number {
  const parts = (timeSig || '4/4').split('/');
  const den = parseInt(parts[1], 10);
  if (den === 8) return 4;
  if (den === 2) return 16;
  return 8;
}

export function getBarCapacityUnits(timeSig: string): number {
  const parts = (timeSig || '4/4').split('/');
  const num = parseInt(parts[0], 10);
  const safeNum = isNaN(num) || num < 1 ? 4 : num;
  return safeNum * getUnitsPerBeat(timeSig);
}

export function getRhythmTotalUnits(events: RhythmEvent[] | undefined): number {
  if (!events || events.length === 0) return 0;
  return events.reduce((acc, ev) => acc + getEventUnits(ev), 0);
}

export function formatUnitsAsBeats(units: number, timeSig: string): string {
  const upb = getUnitsPerBeat(timeSig);
  const val = units / upb;
  const rounded = Math.round(val * 100) / 100;
  return String(rounded).replace('.', ',');
}

export function getBeatUnitLabel(timeSig: string): string {
  const den = parseInt((timeSig || '4/4').split('/')[1], 10);
  return den === 8 ? 'colcheias' : 'tempos';
}

export interface PositionedRhythmEvent {
  event: RhythmEvent;
  index: number;
  startUnit: number;
  durationUnits: number;
  resolvedChord: string;
  isTiedContinuation: boolean;
  /** Total sounding duration including chained ties (in 1/32 units) */
  soundingUnits: number;
}

/**
 * Resolves timeline positions, chords, and tied sounding durations for every event in a bar's rhythm strip.
 */
export function buildRhythmTimeline(
  bars: Bar[],
  barIdx: number,
  timeSig: string
): PositionedRhythmEvent[] {
  const bar = bars[barIdx];
  if (!bar || !bar.rhythm || bar.rhythm.length === 0) return [];

  const fallbackChord = resolveBarChordSymbol(bars, barIdx, 0);
  let activeChord = fallbackChord;
  let cursor = 0;

  const positioned: PositionedRhythmEvent[] = bar.rhythm.map((ev, idx) => {
    const durationUnits = getEventUnits(ev);
    const prev = idx > 0 ? bar.rhythm![idx - 1] : undefined;
    const isTiedContinuation = Boolean(prev && !prev.isRest && prev.tieToNext && !ev.isRest);

    if (!ev.isRest && ev.chord && ev.chord.trim()) {
      activeChord = ev.chord.trim();
    }

    const item: PositionedRhythmEvent = {
      event: ev,
      index: idx,
      startUnit: cursor,
      durationUnits,
      resolvedChord: ev.isRest ? '' : activeChord,
      isTiedContinuation,
      soundingUnits: durationUnits,
    };
    cursor += durationUnits;
    return item;
  });

  // Accumulate tied durations forward onto the attack note
  for (let i = 0; i < positioned.length; i++) {
    if (positioned[i].event.isRest || positioned[i].isTiedContinuation) continue;
    let total = positioned[i].durationUnits;
    let j = i;
    while (
      j + 1 < positioned.length &&
      positioned[j].event.tieToNext &&
      !positioned[j + 1].event.isRest
    ) {
      total += positioned[j + 1].durationUnits;
      j++;
    }
    positioned[i].soundingUnits = total;
  }

  return positioned;
}

/**
 * Computes bar.chords summary array from a bar's rhythm events when explicit chord markers exist,
 * preserving at least the existing primary chord if no rhythm note specifies a chord override.
 */
export function deriveBarChordsFromRhythm(
  rhythm: RhythmEvent[],
  existingChords: string[]
): string[] {
  const explicitChords: string[] = [];
  for (const ev of rhythm) {
    if (!ev.isRest && ev.chord && ev.chord.trim()) {
      explicitChords.push(ev.chord.trim());
    }
  }
  if (explicitChords.length > 0) {
    return explicitChords.slice(0, 4);
  }
  return existingChords.length > 0 ? existingChords : ['C7M'];
}

export function createRhythmEventId(): string {
  return `r-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Generates standard rest events to fill the remaining capacity of a measure.
 */
export function createFillRests(remainingUnits: number): RhythmEvent[] {
  const rests: RhythmEvent[] = [];
  let rem = remainingUnits;

  const candidates: { figure: RhythmFigure; units: number; dotted?: boolean }[] = [
    { figure: 'whole', units: 32 },
    { figure: 'half', units: 16 },
    { figure: 'quarter', units: 8 },
    { figure: 'eighth', units: 4 },
    { figure: 'sixteenth', units: 2 },
    { figure: 'sixteenth', units: 3, dotted: true },
  ];

  let safety = 0;
  while (rem >= 2 && safety < 32) {
    safety++;
    if (rem === 3) {
      rests.push({
        id: createRhythmEventId(),
        figure: 'sixteenth',
        isRest: true,
        dotted: true,
      });
      rem -= 3;
      break;
    }
    const fit = candidates.find((c) => !c.dotted && c.units <= rem && (rem - c.units === 0 || rem - c.units >= 2));
    if (!fit) break;
    rests.push({
      id: createRhythmEventId(),
      figure: fit.figure,
      isRest: true,
    });
    rem -= fit.units;
  }
  return rests;
}

/**
 * Finds the effective time signature for a specific bar (walking backwards if a mid-song bar overrides timeSig).
 */
export function getEffectiveBarTimeSig(bars: Bar[], barIdx: number, songTimeSig: string): string {
  for (let i = barIdx; i >= 0; i--) {
    if (bars[i]?.timeSig) return bars[i].timeSig!;
  }
  return songTimeSig || '4/4';
}
