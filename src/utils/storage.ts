import { INITIAL_CHARTS, INITIAL_CUSTOM_CHORDS, INITIAL_STUDY_LISTS } from '../data/initialData';
import { CustomChord, SongChart, StudyList } from '../types/music';
import { migrateChordSymbol, resolveCustomChordMeta } from './musicTheory';

const KEYS = {
  CHARTS: 'cadencia_charts_v1',
  LISTS: 'cadencia_study_lists_v1',
  CUSTOM_CHORDS: 'cadencia_custom_chords_v1',
  ACTIVE_CHART_ID: 'cadencia_active_chart_v1',
};

function migrateChart(chart: SongChart): SongChart {
  return {
    ...chart,
    key: migrateChordSymbol(chart.key),
    bars: chart.bars.map((bar) => ({
      ...bar,
      chords: bar.chords.map((c) => migrateChordSymbol(c)),
      rhythm: bar.rhythm?.map((ev) =>
        ev.chord ? { ...ev, chord: migrateChordSymbol(ev.chord) } : ev
      ),
    })),
  };
}

export function loadCharts(): SongChart[] {
  try {
    const raw = localStorage.getItem(KEYS.CHARTS);
    if (!raw) return INITIAL_CHARTS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed.map(migrateChart)
      : INITIAL_CHARTS;
  } catch {
    return INITIAL_CHARTS;
  }
}

export function saveCharts(charts: SongChart[]): void {
  try {
    localStorage.setItem(KEYS.CHARTS, JSON.stringify(charts));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadStudyLists(): StudyList[] {
  try {
    const raw = localStorage.getItem(KEYS.LISTS);
    if (!raw) return INITIAL_STUDY_LISTS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_STUDY_LISTS;
  } catch {
    return INITIAL_STUDY_LISTS;
  }
}

export function saveStudyLists(lists: StudyList[]): void {
  try {
    localStorage.setItem(KEYS.LISTS, JSON.stringify(lists));
  } catch {}
}

export function loadCustomChords(): CustomChord[] {
  try {
    const raw = localStorage.getItem(KEYS.CUSTOM_CHORDS);
    if (!raw) return INITIAL_CUSTOM_CHORDS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.map((c: CustomChord) => {
          const migrated: CustomChord = { ...c, symbol: migrateChordSymbol(c.symbol) };
          const meta = resolveCustomChordMeta(migrated);
          return { ...migrated, root: meta.root, category: meta.category };
        })
      : INITIAL_CUSTOM_CHORDS;
  } catch {
    return INITIAL_CUSTOM_CHORDS;
  }
}

export function saveCustomChords(chords: CustomChord[]): void {
  try {
    localStorage.setItem(KEYS.CUSTOM_CHORDS, JSON.stringify(chords));
  } catch {}
}

export function loadActiveChartId(charts: SongChart[]): string {
  try {
    const params = new URLSearchParams(window.location.search);
    const urlId = params.get('cifra');
    if (urlId && charts.some((c) => c.id === urlId)) {
      return urlId;
    }
    const saved = localStorage.getItem(KEYS.ACTIVE_CHART_ID);
    if (saved && charts.some((c) => c.id === saved)) {
      return saved;
    }
  } catch {}
  return charts[0]?.id || 'moon-river';
}

export function saveActiveChartId(id: string): void {
  try {
    localStorage.setItem(KEYS.ACTIVE_CHART_ID, id);
  } catch {}
}
