export type BarlineLeft = '|' | '|:' | '||';
export type BarlineRight = '|' | ':|' | '||';

export type RhythmFigure = 'whole' | 'half' | 'quarter' | 'eighth' | 'sixteenth';

export interface RhythmEvent {
  id: string;
  figure: RhythmFigure;
  isRest: boolean;
  dotted?: boolean;
  tieToNext?: boolean;
  accent?: boolean;
  chord?: string;
  xOffset?: number;
  chordOffset?: number;
}

export interface Bar {
  chords: string[];
  chordOffsets?: number[];
  rhythm?: RhythmEvent[];
  section?: string;
  repeatLabel?: string;
  ending?: string;
  timeSig?: string;
  barlineLeft?: BarlineLeft;
  barlineRight?: BarlineRight;
}

export interface SongChart {
  id: string;
  title: string;
  composer: string;
  style: string;
  key: string;
  bpm: number;
  timeSig: string;
  favorite: boolean;
  lists: string[];
  updatedAt: string;
  bars: Bar[];
}

export interface StudyList {
  id: string;
  name: string;
  icon: string;
  desc: string;
  isSystem?: boolean;
}

export type CustomChordCategory =
  | 'Maiores'
  | 'Menores'
  | 'Dominantes'
  | 'Alterados'
  | 'Diminutos'
  | 'Suspensos'
  | 'Outros';

export interface CustomChord {
  symbol: string;
  name: string;
  notes: number[];
  degrees: string[];
  root?: string;
  category?: CustomChordCategory;
  isCustom: true;
}

export interface ChordQuality {
  suffix: string;
  name: string;
  cat: 'Maiores' | 'Menores' | 'Dominantes' | 'Alterados' | 'Diminutos';
  intervals: number[];
  degrees: string[];
}

export interface ParsedChord {
  symbol: string;
  name: string;
  rootSemitone: number;
  bassSemitone?: number;
  notes: number[];
  degrees: string[];
  isCustom: boolean;
}

export type AppView = 'workspace' | 'library';
