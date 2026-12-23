import React from 'react';
import { DISPLAY_NOTE_NAMES, midiToName, NOTE_NAMES } from '../utils/musicTheory';

interface PianoKeyboardProps {
  activeNotes: number[];
  rootSemitone: number;
  compact?: boolean;
  onKeyClick: (midi: number) => void;
}

const WHITE_SEMITONES = [0, 2, 4, 5, 7, 9, 11] as const;
const BLACK_SEMITONES_AFTER_WHITE: Record<number, number> = {
  0: 1, // C#
  2: 3, // D#
  5: 6, // F#
  7: 8, // G#
  9: 10, // A#
};

interface KeyLayout {
  whiteKeys: { midi: number; semi: number; octNum: number; x: number }[];
  blackKeys: { midi: number; semi: number; x: number }[];
  width: number;
  height: number;
  whiteW: number;
  blackW: number;
  blackH: number;
}

function buildKeyboardLayout(
  minMidi: number,
  maxMidi: number,
  whiteW: number,
  height: number
): KeyLayout {
  const whiteKeys: { midi: number; semi: number; octNum: number; x: number }[] = [];
  const blackKeys: { midi: number; semi: number; x: number }[] = [];

  const blackW = whiteW * 0.64;
  const blackH = Math.round(height * 0.58);

  let whiteIdx = 0;
  const startOct = Math.floor(minMidi / 12) - 1;
  const endOct = Math.floor(maxMidi / 12) - 1;

  for (let octNum = startOct; octNum <= endOct; octNum++) {
    const octBase = (octNum + 1) * 12;
    for (const semi of WHITE_SEMITONES) {
      const midi = octBase + semi;
      if (midi < minMidi) continue;
      if (midi > maxMidi) break;
      const x = whiteIdx * whiteW;
      whiteKeys.push({ midi, semi, octNum, x });

      const blackOffset = BLACK_SEMITONES_AFTER_WHITE[semi];
      if (blackOffset !== undefined) {
        const blackMidi = octBase + blackOffset;
        if (blackMidi >= minMidi && blackMidi <= maxMidi) {
          blackKeys.push({
            midi: blackMidi,
            semi: blackOffset,
            x: x + whiteW - blackW / 2,
          });
        }
      }
      whiteIdx += 1;
    }
  }

  return {
    whiteKeys,
    blackKeys,
    width: whiteKeys.length * whiteW,
    height,
    whiteW,
    blackW,
    blackH,
  };
}

// Desktop: 5 octaves (C2=36 to B6=95, 35 white keys, 25 black keys)
const DESKTOP_LAYOUT = buildKeyboardLayout(36, 95, 20, 156);
// Compact mobile: 4.5 octaves (C2=36 to F6=89, 32 white keys, 22 black keys)
const COMPACT_LAYOUT = buildKeyboardLayout(36, 89, 20, 128);

export const PianoKeyboard: React.FC<PianoKeyboardProps> = ({
  activeNotes,
  rootSemitone,
  compact = false,
  onKeyClick,
}) => {
  const layout = compact ? COMPACT_LAYOUT : DESKTOP_LAYOUT;
  const minMidi = 36;
  const maxMidi = compact ? 89 : 95;

  const activeSet = new Set(
    activeNotes.map((m) => {
      let n = m;
      while (n > maxMidi) n -= 12;
      while (n < minMidi) n += 12;
      return n;
    })
  );

  const handleKeyDown = (e: React.KeyboardEvent, midi: number) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onKeyClick(midi);
    }
  };

  return (
    <div
      className="w-full select-none rounded border border-light-outline-variant bg-light-surface-container-highest overflow-hidden"
      role="group"
      aria-label={
        compact
          ? 'Teclado de piano de quatro oitavas e meia (C2 a F6)'
          : 'Teclado de piano de cinco oitavas (C2 a B6)'
      }
    >
      <svg
        viewBox={`0 0 ${layout.width} ${layout.height}`}
        className="w-full h-auto block"
      >
        {/* White keys */}
        {layout.whiteKeys.map(({ midi, semi, octNum, x }) => {
          const isActive = activeSet.has(midi);
          const isRoot = isActive && ((midi % 12) + 12) % 12 === rootSemitone;
          const rawName = NOTE_NAMES[((midi % 12) + 12) % 12];
          const displayName = DISPLAY_NOTE_NAMES[rawName] || rawName;
          const fill = isActive
            ? isRoot
              ? '#A23E18'
              : '#005147'
            : '#FFFFFF';
          const textFill = isActive ? '#FFFFFF' : '#3F4946';

          return (
            <g
              key={midi}
              role="button"
              tabIndex={0}
              aria-label={midiToName(midi)}
              aria-pressed={isActive}
              onClick={() => onKeyClick(midi)}
              onKeyDown={(e) => handleKeyDown(e, midi)}
              className="cursor-pointer focus:outline-none"
            >
              <rect
                x={x}
                y={0}
                width={layout.whiteW}
                height={layout.height}
                fill={fill}
                stroke="#C8C2B4"
                strokeWidth="0.9"
              />
              {(isActive || semi === 0) && (
                <text
                  x={x + layout.whiteW / 2}
                  y={layout.height - (compact ? 6 : 8)}
                  textAnchor="middle"
                  fontSize={compact ? 9 : 11}
                  fontWeight={isActive ? '700' : '500'}
                  fontFamily="Spline Sans Mono, monospace"
                  fill={textFill}
                  className="pointer-events-none"
                >
                  {isActive ? displayName : `C${octNum}`}
                </text>
              )}
            </g>
          );
        })}

        {/* Black keys */}
        {layout.blackKeys.map(({ midi, semi, x }) => {
          const isActive = activeSet.has(midi);
          const isRoot = isActive && ((midi % 12) + 12) % 12 === rootSemitone;
          const noteLabel = NOTE_NAMES[semi].replace('#', '♯');
          const fill = isActive
            ? isRoot
              ? '#A23E18'
              : '#005147'
            : '#181C1B';

          return (
            <g
              key={midi}
              role="button"
              tabIndex={0}
              aria-label={midiToName(midi)}
              aria-pressed={isActive}
              onClick={(e) => {
                e.stopPropagation();
                onKeyClick(midi);
              }}
              onKeyDown={(e) => {
                e.stopPropagation();
                handleKeyDown(e, midi);
              }}
              className="cursor-pointer focus:outline-none"
            >
              <rect
                x={x}
                y={0}
                width={layout.blackW}
                height={layout.blackH}
                rx="1.5"
                fill={fill}
                stroke="#181C1B"
                strokeWidth="0.8"
              />
              {isActive && (
                <text
                  x={x + layout.blackW / 2}
                  y={layout.blackH - (compact ? 5 : 6)}
                  textAnchor="middle"
                  fontSize={compact ? 7.2 : 8.2}
                  fontWeight="700"
                  fontFamily="Spline Sans Mono, monospace"
                  fill="#FFFFFF"
                  className="pointer-events-none"
                >
                  {noteLabel}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};
