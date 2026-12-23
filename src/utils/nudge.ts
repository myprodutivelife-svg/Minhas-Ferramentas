export const NUDGE_MIN = -64;
export const NUDGE_MAX = 64;
export const NUDGE_STEP = 4;
export const NUDGE_HOME = -40;
export const NUDGE_END = 40;

export function clampNudgeOffset(val: number): number {
  const rounded = Math.round(val / NUDGE_STEP) * NUDGE_STEP;
  return Math.max(NUDGE_MIN, Math.min(NUDGE_MAX, rounded));
}

const NUDGE_CLASS_MAP: Record<number, string> = {
  [-16]: '-translate-x-16',
  [-15]: '-translate-x-[60px]',
  [-14]: '-translate-x-14',
  [-13]: '-translate-x-[52px]',
  [-12]: '-translate-x-12',
  [-11]: '-translate-x-11',
  [-10]: '-translate-x-10',
  [-9]: '-translate-x-9',
  [-8]: '-translate-x-8',
  [-7]: '-translate-x-7',
  [-6]: '-translate-x-6',
  [-5]: '-translate-x-5',
  [-4]: '-translate-x-4',
  [-3]: '-translate-x-3',
  [-2]: '-translate-x-2',
  [-1]: '-translate-x-1',
  0: '',
  1: 'translate-x-1',
  2: 'translate-x-2',
  3: 'translate-x-3',
  4: 'translate-x-4',
  5: 'translate-x-5',
  6: 'translate-x-6',
  7: 'translate-x-7',
  8: 'translate-x-8',
  9: 'translate-x-9',
  10: 'translate-x-10',
  11: 'translate-x-11',
  12: 'translate-x-12',
  13: 'translate-x-[52px]',
  14: 'translate-x-14',
  15: 'translate-x-[60px]',
  16: 'translate-x-16',
};

export function getNudgeTranslateClass(offsetPx?: number): string {
  if (!offsetPx) return '';
  const clamped = clampNudgeOffset(offsetPx);
  const stepIdx = Math.round(clamped / NUDGE_STEP);
  return NUDGE_CLASS_MAP[stepIdx] || '';
}
