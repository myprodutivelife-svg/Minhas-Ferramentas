import { Bar, ChordQuality, CustomChord, CustomChordCategory, ParsedChord } from '../types/music';

export const NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

export const CUSTOM_CHORD_CATEGORIES: CustomChordCategory[] = [
  'Maiores',
  'Menores',
  'Dominantes',
  'Alterados',
  'Diminutos',
  'Suspensos',
  'Outros',
];

export const DISPLAY_NOTE_NAMES: Record<string, string> = {
  'C': 'C',
  'C#': 'C♯',
  'Db': 'D♭',
  'D': 'D',
  'D#': 'D♯',
  'Eb': 'E♭',
  'E': 'E',
  'F': 'F',
  'F#': 'F♯',
  'Gb': 'G♭',
  'G': 'G',
  'G#': 'G♯',
  'Ab': 'A♭',
  'A': 'A',
  'A#': 'A♯',
  'Bb': 'B♭',
  'B': 'B',
};

export const SEMITONE_MAP: Record<string, number> = {
  'C': 0, 'B#': 0,
  'C#': 1, 'C♯': 1, 'Db': 1, 'D♭': 1,
  'D': 2,
  'D#': 3, 'D♯': 3, 'Eb': 3, 'E♭': 3,
  'E': 4, 'Fb': 4,
  'F': 5, 'E#': 5,
  'F#': 6, 'F♯': 6, 'Gb': 6, 'G♭': 6,
  'G': 7,
  'G#': 8, 'G♯': 8, 'Ab': 8, 'A♭': 8,
  'A': 9,
  'A#': 10, 'A♯': 10, 'Bb': 10, 'B♭': 10,
  'B': 11, 'Cb': 11,
};

export const CHORD_QUALITIES: ChordQuality[] = [
  { suffix: '', name: 'Maior', cat: 'Maiores', intervals: [0, 4, 7], degrees: ['1', '3', '5'] },
  { suffix: '6', name: 'Maior com sexta', cat: 'Maiores', intervals: [0, 4, 7, 9], degrees: ['1', '3', '5', '6'] },
  { suffix: '7M', name: 'Maior com sétima maior', cat: 'Maiores', intervals: [0, 4, 7, 11], degrees: ['1', '3', '5', '7M'] },
  { suffix: '7M(9)', name: 'Maior com 7M e 9ª', cat: 'Maiores', intervals: [0, 4, 7, 11, 14], degrees: ['1', '3', '5', '7M', '9'] },
  { suffix: '7M#11', name: 'Lídio (7M e ♯11)', cat: 'Maiores', intervals: [0, 4, 7, 11, 18], degrees: ['1', '3', '5', '7M', '♯11'] },
  { suffix: 'm', name: 'Menor tríade', cat: 'Menores', intervals: [0, 3, 7], degrees: ['1', '♭3', '5'] },
  { suffix: 'm6', name: 'Menor com sexta', cat: 'Menores', intervals: [0, 3, 7, 9], degrees: ['1', '♭3', '5', '6'] },
  { suffix: 'm7', name: 'Menor com sétima', cat: 'Menores', intervals: [0, 3, 7, 10], degrees: ['1', '♭3', '5', '♭7'] },
  { suffix: 'm9', name: 'Menor com nona', cat: 'Menores', intervals: [0, 3, 7, 10, 14], degrees: ['1', '♭3', '5', '♭7', '9'] },
  { suffix: 'm7M', name: 'Menor com sétima maior', cat: 'Menores', intervals: [0, 3, 7, 11], degrees: ['1', '♭3', '5', '7M'] },
  { suffix: '7', name: 'Dominante com sétima', cat: 'Dominantes', intervals: [0, 4, 7, 10], degrees: ['1', '3', '5', '♭7'] },
  { suffix: '9', name: 'Dominante com nona', cat: 'Dominantes', intervals: [0, 4, 7, 10, 14], degrees: ['1', '3', '5', '♭7', '9'] },
  { suffix: '13', name: 'Dominante com 13ª', cat: 'Dominantes', intervals: [0, 4, 7, 10, 21], degrees: ['1', '3', '5', '♭7', '13'] },
  { suffix: '7sus4', name: 'Dominante suspenso', cat: 'Dominantes', intervals: [0, 5, 7, 10], degrees: ['1', '4', '5', '♭7'] },
  { suffix: '7♭9', name: 'Dominante com ♭9', cat: 'Alterados', intervals: [0, 4, 7, 10, 13], degrees: ['1', '3', '5', '♭7', '♭9'] },
  { suffix: '7#11', name: 'Lídio dominante (7♯11)', cat: 'Alterados', intervals: [0, 4, 7, 10, 18], degrees: ['1', '3', '5', '♭7', '♯11'] },
  { suffix: '7alt', name: 'Dominante alterado', cat: 'Alterados', intervals: [0, 4, 10, 13, 20], degrees: ['1', '3', '♭7', '♭9', '♯5'] },
  { suffix: 'ø7', name: 'Meio-diminuto (m7♭5)', cat: 'Diminutos', intervals: [0, 3, 6, 10], degrees: ['1', '♭3', '♭5', '♭7'] },
  { suffix: '°7', name: 'Diminuto completo', cat: 'Diminutos', intervals: [0, 3, 6, 9], degrees: ['1', '♭3', '♭5', '𝄫7'] },
];

const EXTRA_QUALITIES: Record<string, { name: string; intervals: number[]; degrees: string[] }> = {
  'add9': { name: 'Maior com nona adicionada', intervals: [0, 4, 7, 14], degrees: ['1', '3', '5', '9'] },
  '6/9': { name: 'Maior com sexta e nona', intervals: [0, 4, 7, 9, 14], degrees: ['1', '3', '5', '6', '9'] },
  'sus4': { name: 'Suspenso (4ª)', intervals: [0, 5, 7], degrees: ['1', '4', '5'] },
  'sus2': { name: 'Suspenso (2ª)', intervals: [0, 2, 7], degrees: ['1', '2', '5'] },
  '+': { name: 'Aumentado', intervals: [0, 4, 8], degrees: ['1', '3', '♯5'] },
  'aug': { name: 'Aumentado', intervals: [0, 4, 8], degrees: ['1', '3', '♯5'] },
  '7#9': { name: 'Dominante com ♯9', intervals: [0, 4, 7, 10, 15], degrees: ['1', '3', '5', '♭7', '♯9'] },
  '7♭13': { name: 'Dominante com ♭13', intervals: [0, 4, 7, 10, 20], degrees: ['1', '3', '5', '♭7', '♭13'] },
  '7#5': { name: 'Dominante com ♯5', intervals: [0, 4, 8, 10], degrees: ['1', '3', '♯5', '♭7'] },
  'm11': { name: 'Menor com 11ª', intervals: [0, 3, 7, 10, 17], degrees: ['1', '♭3', '5', '♭7', '11'] },
  '5': { name: 'Power chord (5ª)', intervals: [0, 7], degrees: ['1', '5'] },
  '°': { name: 'Diminuto tríade', intervals: [0, 3, 6], degrees: ['1', '♭3', '♭5'] },
};

function normalizeSuffix(raw: string): string {
  return raw
    .replace(/♯/g, '#')
    .replace(/b/g, '♭')
    .replace(/^Δ7#11/i, '7M#11')
    .replace(/^maj7#11/i, '7M#11')
    .replace(/^7M\(#11\)/, '7M#11')
    .replace(/^Δ9/i, '7M(9)')
    .replace(/^maj9/i, '7M(9)')
    .replace(/^7M9/, '7M(9)')
    .replace(/^Δ7/i, '7M')
    .replace(/^maj7/i, '7M')
    .replace(/^-Δ7/i, 'm7M')
    .replace(/^m\(maj7\)/i, 'm7M')
    .replace(/^m\(7M\)/, 'm7M')
    .replace(/^mΔ7/, 'm7M')
    .replace(/^m7♭5/i, 'ø7')
    .replace(/^ø$/i, 'ø7')
    .replace(/^dim7/i, '°7')
    .replace(/^dim/i, '°7')
    .replace(/^°$/i, '°7')
    .replace(/^-9/, 'm9')
    .replace(/^-7/, 'm7')
    .replace(/^-6/, 'm6')
    .replace(/^-11/, 'm11')
    .replace(/^-$/, 'm');
}

export function resolveBarChordSymbol(bars: Bar[], barIdx: number, subIdx = 0): string {
  const bar = bars[barIdx];
  if (!bar) return '';
  let raw = bar.chords[subIdx] || bar.chords[0] || '';
  if (!raw) return '';
  let cursor = barIdx;
  while (raw === '%' && cursor > 0) {
    cursor -= 1;
    const prev = bars[cursor];
    if (prev && prev.chords.length > 0) {
      raw = prev.chords[prev.chords.length - 1];
    } else {
      raw = '';
      break;
    }
  }
  return raw === '%' ? '' : raw;
}

export function normalizeRootName(raw: string): string {
  const clean = raw.trim().replace('♯', '#').replace('♭', 'b');
  const semi = SEMITONE_MAP[clean];
  if (semi !== undefined) return NOTE_NAMES[semi];
  return 'C';
}

function classifySuffixCategory(rawSuffix: string): CustomChordCategory | null {
  const s = rawSuffix.trim().replace(/♯/g, '#').replace(/♭/g, 'b');
  if (/ø|dim|°/i.test(s)) return 'Diminutos';
  if (/alt|#5|b5|#9|b9|#11|b13/i.test(s) && !/7M|maj/i.test(s)) return 'Alterados';
  if (/sus/i.test(s)) return 'Suspensos';
  if (/^(m(?!aj)|-)/i.test(s)) return 'Menores';
  if (s === '' || /7M|Δ|maj|6|add9/i.test(s)) return 'Maiores';
  if (/7|9|11|13/.test(s)) return 'Dominantes';
  return null;
}

export function inferCustomChordMeta(
  symbol: string,
  notes: number[] = []
): { root: string; category: CustomChordCategory } {
  const trimmed = symbol.trim();
  const mainPart = trimmed.split('/')[0] || '';
  const m = mainPart.match(/^([A-G][#b♯♭]?)(.*)$/);

  let root: string | null = null;
  let category: CustomChordCategory | null = null;

  if (m) {
    const cleanRoot = m[1].replace('♯', '#').replace('♭', 'b');
    const semi = SEMITONE_MAP[cleanRoot];
    if (semi !== undefined) {
      root = NOTE_NAMES[semi];
      category = classifySuffixCategory(m[2]);
    }
  }

  if ((!root || !category) && notes.length > 0) {
    const sorted = [...notes].sort((a, b) => a - b);
    if (!root) {
      root = NOTE_NAMES[((sorted[0] % 12) + 12) % 12];
    }
    if (!category && sorted.length >= 2) {
      const detected = detectChordFromMidiNotes(sorted);
      if (detected) {
        const dm = detected.symbol.match(/^([A-G][#b♯♭]?)(.*)$/);
        if (dm) {
          category = classifySuffixCategory(dm[2]);
        }
      }
    }
  }

  return {
    root: root || 'C',
    category: category || 'Outros',
  };
}

export function resolveCustomChordMeta(chord: CustomChord): {
  root: string;
  category: CustomChordCategory;
} {
  const inferred = inferCustomChordMeta(chord.symbol, chord.notes);
  const root =
    chord.root && SEMITONE_MAP[chord.root.replace('♯', '#').replace('♭', 'b')] !== undefined
      ? normalizeRootName(chord.root)
      : inferred.root;
  const category =
    chord.category && CUSTOM_CHORD_CATEGORIES.includes(chord.category)
      ? chord.category
      : inferred.category;
  return { root, category };
}

export function parseChord(symbol: string, customChords: CustomChord[] = []): ParsedChord | null {
  if (!symbol || symbol === '%') return null;
  const trimmed = symbol.trim();

  const customMatch = customChords.find((c) => c.symbol.toLowerCase() === trimmed.toLowerCase());
  if (customMatch) {
    const meta = resolveCustomChordMeta(customMatch);
    const metaSemi = SEMITONE_MAP[meta.root];
    return {
      symbol: customMatch.symbol,
      name: customMatch.name,
      rootSemitone:
        metaSemi !== undefined
          ? metaSemi
          : customMatch.notes.length > 0
          ? customMatch.notes[0] % 12
          : 0,
      notes: [...customMatch.notes],
      degrees: [...customMatch.degrees],
      isCustom: true,
    };
  }

  // Handle slash chords like E7/B or D-7/C
  const slashSplit = trimmed.split('/');
  const mainPart = slashSplit[0];
  const bassPart = slashSplit.length > 1 && /^[A-G][#b♯♭]?$/.test(slashSplit[1]) ? slashSplit[1] : undefined;

  const m = mainPart.match(/^([A-G][#b♯♭]?)(.*)$/);
  if (!m) return null;

  const rawRoot = m[1].replace('♯', '#').replace('♭', 'b');
  const rootSemitone = SEMITONE_MAP[rawRoot];
  if (rootSemitone === undefined) return null;

  const suffix = normalizeSuffix(m[2]);

  let bassSemitone: number | undefined;
  if (bassPart) {
    const cleanBass = bassPart.replace('♯', '#').replace('♭', 'b');
    if (SEMITONE_MAP[cleanBass] !== undefined) {
      bassSemitone = SEMITONE_MAP[cleanBass];
    }
  }

  const quality = CHORD_QUALITIES.find((q) => q.suffix === suffix);
  let intervals: number[];
  let degrees: string[];
  let qualityName: string;

  if (quality) {
    intervals = quality.intervals;
    degrees = quality.degrees;
    qualityName = quality.name;
  } else if (EXTRA_QUALITIES[suffix]) {
    const eq = EXTRA_QUALITIES[suffix];
    intervals = eq.intervals;
    degrees = eq.degrees;
    qualityName = eq.name;
  } else if (suffix.startsWith('m7♭5') || suffix.startsWith('ø')) {
    const q = CHORD_QUALITIES.find((x) => x.suffix === 'ø7')!;
    intervals = q.intervals;
    degrees = q.degrees;
    qualityName = q.name;
  } else if (suffix.startsWith('7M') || suffix.startsWith('Δ')) {
    const q = CHORD_QUALITIES.find((x) => x.suffix === '7M')!;
    intervals = q.intervals;
    degrees = q.degrees;
    qualityName = q.name;
  } else if (suffix.startsWith('m7') || suffix.startsWith('-7')) {
    const q = CHORD_QUALITIES.find((x) => x.suffix === 'm7')!;
    intervals = q.intervals;
    degrees = q.degrees;
    qualityName = q.name;
  } else if (suffix.startsWith('m') || suffix.startsWith('-')) {
    const q = CHORD_QUALITIES.find((x) => x.suffix === 'm')!;
    intervals = q.intervals;
    degrees = q.degrees;
    qualityName = q.name;
  } else if (suffix.startsWith('7')) {
    const q = CHORD_QUALITIES.find((x) => x.suffix === '7')!;
    intervals = q.intervals;
    degrees = q.degrees;
    qualityName = q.name;
  } else {
    const q = CHORD_QUALITIES[0];
    intervals = q.intervals;
    degrees = q.degrees;
    qualityName = q.name;
  }

  const baseMidi = 48 + rootSemitone; // C3=48
  const baseNotes = intervals.map((iv) => {
    let note = baseMidi + iv;
    while (note > 95) note -= 12;
    return note;
  });

  // Deduplicate keeping order
  const uniqueNotes: number[] = [];
  const uniqueDegrees: string[] = [];
  baseNotes.forEach((n, idx) => {
    if (!uniqueNotes.includes(n)) {
      uniqueNotes.push(n);
      uniqueDegrees.push(degrees[idx] || '');
    }
  });

  let displayName = `${DISPLAY_NOTE_NAMES[rawRoot] || rawRoot} ${qualityName.toLowerCase()}`;
  if (bassSemitone !== undefined) {
    const bassName = NOTE_NAMES[bassSemitone];
    displayName += ` com baixo em ${DISPLAY_NOTE_NAMES[bassName] || bassName}`;
  }

  return {
    symbol: trimmed,
    name: displayName,
    rootSemitone,
    bassSemitone,
    notes: uniqueNotes,
    degrees: uniqueDegrees,
    isCustom: false,
  };
}

export interface VoicingOption {
  id: string;
  label: string;
  type: 'inversion' | 'drop2';
  inversionIndex?: number;
}

export function getVoicingOptions(noteCount: number): VoicingOption[] {
  const labels = ['Fundamental', '1ª Inversão', '2ª Inversão', '3ª Inversão'];
  const maxInv = Math.min(4, Math.max(1, noteCount));
  const opts: VoicingOption[] = [];
  for (let i = 0; i < maxInv; i++) {
    opts.push({
      id: `inv-${i}`,
      label: labels[i] || `${i}ª Inversão`,
      type: 'inversion',
      inversionIndex: i,
    });
  }
  if (noteCount >= 4) {
    opts.push({
      id: 'drop2',
      label: 'Drop 2',
      type: 'drop2',
    });
  }
  return opts;
}

export function applyVoicing(
  notes: number[],
  degrees: string[],
  voicingId: string,
  bassSemitone?: number
): { notes: number[]; degrees: string[] } {
  if (!notes || notes.length === 0) return { notes: [], degrees: [] };

  let resultNotes = [...notes];
  let resultDegrees = [...degrees];

  if (voicingId === 'drop2' && resultNotes.length >= 4) {
    // Sort ascending then drop the second highest note down an octave
    const paired = resultNotes.map((n, i) => ({ n, d: resultDegrees[i] || '' })).sort((a, b) => a.n - b.n);
    const secondHighestIdx = paired.length - 2;
    paired[secondHighestIdx].n -= 12;
    paired.sort((a, b) => a.n - b.n);
    resultNotes = paired.map((p) => p.n);
    resultDegrees = paired.map((p) => p.d);
  } else {
    const invIdx = voicingId.startsWith('inv-') ? parseInt(voicingId.slice(4), 10) || 0 : 0;
    const count = invIdx % resultNotes.length;
    for (let i = 0; i < count; i++) {
      const shifted = resultNotes.shift()! + 12;
      resultNotes.push(shifted <= 95 ? shifted : shifted - 12);
      resultDegrees.push(resultDegrees.shift() || '');
    }
  }

  // Clamp inside 5-octave piano C2 (36) - B6 (95)
  const clamped: number[] = [];
  const clampedDegrees: string[] = [];
  resultNotes.forEach((midi, idx) => {
    let m = midi;
    while (m > 95) m -= 12;
    while (m < 36) m += 12;
    if (!clamped.includes(m)) {
      clamped.push(m);
      clampedDegrees.push(resultDegrees[idx] || '');
    }
  });

  // If slash bass exists, place bass note in octave 2 (36..47)
  if (bassSemitone !== undefined) {
    const bassMidi = 36 + bassSemitone;
    if (!clamped.includes(bassMidi)) {
      clamped.unshift(bassMidi);
      clampedDegrees.unshift('Baixo');
    }
  }

  return { notes: clamped, degrees: clampedDegrees };
}

export function transposeSymbol(symbol: string, semitones: number): string {
  if (!symbol || symbol === '%' || semitones === 0) return symbol;
  const parts = symbol.split('/');
  const transposedMain = transposeSinglePart(parts[0], semitones);
  if (parts.length > 1 && /^[A-G][#b♯♭]?$/.test(parts[1])) {
    return `${transposedMain}/${transposeSinglePart(parts[1], semitones)}`;
  }
  return transposedMain;
}

function transposeSinglePart(part: string, semitones: number): string {
  const m = part.match(/^([A-G][#b♯♭]?)(.*)$/);
  if (!m) return part;
  const rawRoot = m[1].replace('♯', '#').replace('♭', 'b');
  const idx = SEMITONE_MAP[rawRoot];
  if (idx === undefined) return part;
  const newIdx = ((idx + semitones) % 12 + 12) % 12;
  return NOTE_NAMES[newIdx] + m[2];
}

export function midiToName(midi: number): string {
  const name = NOTE_NAMES[((midi % 12) + 12) % 12];
  const oct = Math.floor(midi / 12) - 1;
  return `${name}${oct}`;
}

export function midiToDisplayName(midi: number): string {
  const name = NOTE_NAMES[((midi % 12) + 12) % 12];
  const oct = Math.floor(midi / 12) - 1;
  return `${DISPLAY_NOTE_NAMES[name] || name}${oct}`;
}

export function migrateChordSymbol(symbol: string): string {
  if (!symbol || symbol === '%') return symbol;
  const parts = symbol.split('/');
  const main = parts[0]
    .replace(/-Δ7/g, 'm7M')
    .replace(/Δ7/g, '7M')
    .replace(/Δ9/g, '7M(9)')
    .replace(/Δ/g, '7M')
    .replace(/^([A-G][#b♯♭]?)-/, '$1m');
  if (parts.length > 1) {
    return `${main}/${parts.slice(1).join('/')}`;
  }
  return main;
}

interface ChordDetectionPattern {
  suffix: string;
  name: string;
  pcs: number[]; // Required/ideal pitch classes mod 12
  priority: number; // Tie-breaker preference (higher = cleaner/more standard symbol)
  allowInversion?: boolean;
}

const CHORD_DETECTION_PATTERNS: ChordDetectionPattern[] = [
  // Triads
  { suffix: '', name: 'Maior', pcs: [0, 4, 7], priority: 100, allowInversion: true },
  { suffix: 'm', name: 'Menor', pcs: [0, 3, 7], priority: 98, allowInversion: true },
  { suffix: 'sus4', name: 'Suspenso (4ª)', pcs: [0, 5, 7], priority: 86, allowInversion: true },
  { suffix: 'sus2', name: 'Suspenso (2ª)', pcs: [0, 2, 7], priority: 82, allowInversion: false },
  { suffix: '+', name: 'Aumentado', pcs: [0, 4, 8], priority: 78, allowInversion: false },
  { suffix: '°', name: 'Diminuto tríade', pcs: [0, 3, 6], priority: 76, allowInversion: false },

  // Sixths & 7ths (complete)
  { suffix: '7M', name: 'Maior com sétima maior', pcs: [0, 4, 7, 11], priority: 99, allowInversion: true },
  { suffix: 'm7', name: 'Menor com sétima', pcs: [0, 3, 7, 10], priority: 97, allowInversion: true },
  { suffix: '7', name: 'Dominante com sétima', pcs: [0, 4, 7, 10], priority: 96, allowInversion: true },
  { suffix: '6', name: 'Maior com sexta', pcs: [0, 4, 7, 9], priority: 91, allowInversion: true },
  { suffix: 'm6', name: 'Menor com sexta', pcs: [0, 3, 7, 9], priority: 89, allowInversion: true },
  { suffix: 'm7M', name: 'Menor com sétima maior', pcs: [0, 3, 7, 11], priority: 90, allowInversion: true },
  { suffix: 'ø7', name: 'Meio-diminuto', pcs: [0, 3, 6, 10], priority: 93, allowInversion: true },
  { suffix: '°7', name: 'Diminuto completo', pcs: [0, 3, 6, 9], priority: 92, allowInversion: false },
  { suffix: '7sus4', name: 'Dominante suspenso', pcs: [0, 5, 7, 10], priority: 88, allowInversion: true },
  { suffix: 'add9', name: 'Maior com nona adicionada', pcs: [0, 4, 7, 2], priority: 85, allowInversion: true },

  // Shell 7ths (omitted 5th)
  { suffix: '7M', name: 'Maior com sétima maior', pcs: [0, 4, 11], priority: 80, allowInversion: false },
  { suffix: 'm7', name: 'Menor com sétima', pcs: [0, 3, 10], priority: 79, allowInversion: false },
  { suffix: '7', name: 'Dominante com sétima', pcs: [0, 4, 10], priority: 78, allowInversion: false },

  // Extensions (with 5th)
  { suffix: '7M(9)', name: 'Maior com 7M e 9ª', pcs: [0, 4, 7, 11, 2], priority: 95, allowInversion: true },
  { suffix: '7M#11', name: 'Lídio (7M e ♯11)', pcs: [0, 4, 7, 11, 6], priority: 88, allowInversion: true },
  { suffix: 'm9', name: 'Menor com nona', pcs: [0, 3, 7, 10, 2], priority: 94, allowInversion: true },
  { suffix: 'm11', name: 'Menor com 11ª', pcs: [0, 3, 7, 10, 5], priority: 87, allowInversion: true },
  { suffix: 'm11', name: 'Menor com 11ª', pcs: [0, 3, 7, 10, 2, 5], priority: 89, allowInversion: true },
  { suffix: '9', name: 'Dominante com nona', pcs: [0, 4, 7, 10, 2], priority: 94, allowInversion: true },
  { suffix: '6/9', name: 'Maior com sexta e nona', pcs: [0, 4, 7, 9, 2], priority: 90, allowInversion: true },
  { suffix: '13', name: 'Dominante com 13ª', pcs: [0, 4, 7, 10, 9], priority: 89, allowInversion: true },
  { suffix: '13', name: 'Dominante com 13ª', pcs: [0, 4, 7, 10, 2, 9], priority: 91, allowInversion: true },

  // Extensions (omitted 5th — standard piano voicings)
  { suffix: '7M(9)', name: 'Maior com 7M e 9ª', pcs: [0, 4, 11, 2], priority: 92, allowInversion: true },
  { suffix: '7M#11', name: 'Lídio (7M e ♯11)', pcs: [0, 4, 11, 6], priority: 85, allowInversion: true },
  { suffix: 'm9', name: 'Menor com nona', pcs: [0, 3, 10, 2], priority: 91, allowInversion: true },
  { suffix: 'm11', name: 'Menor com 11ª', pcs: [0, 3, 10, 5], priority: 84, allowInversion: true },
  { suffix: '9', name: 'Dominante com nona', pcs: [0, 4, 10, 2], priority: 91, allowInversion: true },
  { suffix: '6/9', name: 'Maior com sexta e nona', pcs: [0, 4, 9, 2], priority: 87, allowInversion: true },
  { suffix: '13', name: 'Dominante com 13ª', pcs: [0, 4, 10, 9], priority: 88, allowInversion: true },
  { suffix: '13', name: 'Dominante com 13ª', pcs: [0, 4, 10, 2, 9], priority: 90, allowInversion: true },

  // Altered Dominants (full & omitted 5th)
  { suffix: '7♭9', name: 'Dominante com ♭9', pcs: [0, 4, 7, 10, 1], priority: 88, allowInversion: false },
  { suffix: '7♭9', name: 'Dominante com ♭9', pcs: [0, 4, 10, 1], priority: 86, allowInversion: false },
  { suffix: '7#9', name: 'Dominante com ♯9', pcs: [0, 4, 7, 10, 3], priority: 87, allowInversion: false },
  { suffix: '7#9', name: 'Dominante com ♯9', pcs: [0, 4, 10, 3], priority: 85, allowInversion: false },
  { suffix: '7#11', name: 'Lídio dominante', pcs: [0, 4, 7, 10, 6], priority: 86, allowInversion: false },
  { suffix: '7#11', name: 'Lídio dominante', pcs: [0, 4, 10, 6], priority: 84, allowInversion: false },
  { suffix: '7♭13', name: 'Dominante com ♭13', pcs: [0, 4, 7, 10, 8], priority: 85, allowInversion: false },
  { suffix: '7♭13', name: 'Dominante com ♭13', pcs: [0, 4, 10, 8], priority: 83, allowInversion: false },
  { suffix: '7#5', name: 'Dominante com ♯5', pcs: [0, 4, 8, 10], priority: 84, allowInversion: false },
  { suffix: '7alt', name: 'Dominante alterado', pcs: [0, 4, 10, 1, 8], priority: 88, allowInversion: false },
  { suffix: '7alt', name: 'Dominante alterado', pcs: [0, 4, 10, 3, 8], priority: 87, allowInversion: false },
  { suffix: '7alt', name: 'Dominante alterado', pcs: [0, 4, 10, 1, 6], priority: 85, allowInversion: false },

  // Dyads (2-note shells / power chords)
  { suffix: '5', name: 'Power chord (5ª)', pcs: [0, 7], priority: 60, allowInversion: false },
  { suffix: '', name: 'Maior (díade)', pcs: [0, 4], priority: 55, allowInversion: false },
  { suffix: 'm', name: 'Menor (díade)', pcs: [0, 3], priority: 54, allowInversion: false },
  { suffix: '7', name: 'Dominante (díade)', pcs: [0, 10], priority: 50, allowInversion: false },
  { suffix: '7M', name: 'Sétima maior (díade)', pcs: [0, 11], priority: 49, allowInversion: false },
];

export interface DetectedMidiChord {
  symbol: string;
  name: string;
  notes: number[];
}

export function detectChordFromMidiNotes(
  midiNotes: number[],
  customChords: CustomChord[] = []
): DetectedMidiChord | null {
  if (!midiNotes || midiNotes.length < 2) return null;

  const sorted = [...new Set(midiNotes)].sort((a, b) => a - b);
  const bassPc = ((sorted[0] % 12) + 12) % 12;

  const uniquePcs = Array.from(new Set(sorted.map((n) => ((n % 12) + 12) % 12)));
  if (uniquePcs.length < 2) return null;

  // 1. Check exact pitch-class match against user's custom chords
  const sortedPcKey = [...uniquePcs].sort((a, b) => a - b).join(',');
  for (const cc of customChords) {
    if (!cc.notes || cc.notes.length < 2) continue;
    const ccPcs = Array.from(new Set(cc.notes.map((n) => ((n % 12) + 12) % 12)))
      .sort((a, b) => a - b)
      .join(',');
    if (ccPcs === sortedPcKey) {
      return {
        symbol: cc.symbol,
        name: cc.name,
        notes: sorted,
      };
    }
  }

  // 2. Score standard patterns across every pitch class present as candidate root
  let bestMatch: {
    symbol: string;
    name: string;
    score: number;
  } | null = null;

  for (const rootPc of uniquePcs) {
    const intervals = uniquePcs.map((pc) => ((pc - rootPc) % 12 + 12) % 12);
    const intervalSet = new Set(intervals);
    const isRootInBass = rootPc === bassPc;

    for (const pat of CHORD_DETECTION_PATTERNS) {
      if (pat.pcs.length !== intervalSet.size) continue;
      const allMatch = pat.pcs.every((iv) => intervalSet.has(iv));
      if (!allMatch) continue;

      if (!isRootInBass && !pat.allowInversion) continue;

      // Strong root-in-bass preference so C6 (bass C) vs Am7 (bass A) resolves naturally
      const bassBonus = isRootInBass ? 120 : 0;
      const score = bassBonus + pat.priority;

      const rootName = NOTE_NAMES[rootPc];
      const bassName = NOTE_NAMES[bassPc];
      const symbol = isRootInBass
        ? `${rootName}${pat.suffix}`
        : `${rootName}${pat.suffix}/${bassName}`;
      const displayRoot = DISPLAY_NOTE_NAMES[rootName] || rootName;
      const name = isRootInBass
        ? `${displayRoot} ${pat.name.toLowerCase()}`
        : `${displayRoot} ${pat.name.toLowerCase()} com baixo em ${DISPLAY_NOTE_NAMES[bassName] || bassName}`;

      if (!bestMatch || score > bestMatch.score) {
        bestMatch = { symbol, name, score };
      }
    }
  }

  // 3. Fallback: if > 4 notes didn't hit an exact template (e.g. root + duplicate extensions or slash bass)
  // Try matching the upper structure over bassPc as a slash chord (e.g. F/G)
  if (!bestMatch && uniquePcs.length >= 3) {
    const upperPcs = Array.from(
      new Set(sorted.slice(1).map((n) => ((n % 12) + 12) % 12))
    );
    for (const rootPc of upperPcs) {
      const intervalSet = new Set(upperPcs.map((pc) => ((pc - rootPc) % 12 + 12) % 12));
      for (const pat of CHORD_DETECTION_PATTERNS) {
        if (pat.pcs.length < 3 || pat.pcs.length !== intervalSet.size) continue;
        if (!pat.pcs.every((iv) => intervalSet.has(iv))) continue;
        const rootName = NOTE_NAMES[rootPc];
        const bassName = NOTE_NAMES[bassPc];
        const score = 40 + pat.priority;
        if (!bestMatch || score > bestMatch.score) {
          bestMatch = {
            symbol: rootPc === bassPc ? `${rootName}${pat.suffix}` : `${rootName}${pat.suffix}/${bassName}`,
            name: `${DISPLAY_NOTE_NAMES[rootName] || rootName} ${pat.name.toLowerCase()}`,
            score,
          };
        }
      }
    }
  }

  if (!bestMatch) return null;

  return {
    symbol: bestMatch.symbol,
    name: bestMatch.name,
    notes: sorted,
  };
}
