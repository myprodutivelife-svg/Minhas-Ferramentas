import React from 'react';
import { Bar, RhythmEvent, RhythmFigure } from '../types/music';
import { transposeSymbol } from '../utils/musicTheory';
import {
  buildRhythmTimeline,
  getBarCapacityUnits,
  getUnitsPerBeat,
  PositionedRhythmEvent,
} from '../utils/rhythm';

interface RhythmSymbolIconProps {
  figure: RhythmFigure;
  isRest: boolean;
  dotted?: boolean;
  className?: string;
}

/**
 * Mini SVG icon for the Rhythm Figure & Rest Library buttons (diagonal slash with stem or rest symbol).
 */
export const RhythmSymbolIcon: React.FC<RhythmSymbolIconProps> = ({
  figure,
  isRest,
  dotted = false,
  className = 'w-6 h-6',
}) => {
  const lineY = 18;
  return (
    <svg
      viewBox="0 0 28 28"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      {/* Subtle 1-line staff reference */}
      <line x1="2" y1={lineY} x2="26" y2={lineY} stroke="currentColor" strokeOpacity="0.32" strokeWidth="1" />

      {!isRest ? (
        <g>
          {/* Diagonal rhythmic slash head centered at (13, 18) */}
          {figure === 'whole' || figure === 'half' ? (
            <polygon
              points="8.5,20.5 13.5,14.5 17.5,15.5 12.5,21.5"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinejoin="round"
              fill="none"
            />
          ) : (
            <polygon
              points="8.5,20.5 13.5,14.5 17.5,15.5 12.5,21.5"
              fill="currentColor"
            />
          )}

          {/* Stem (upwards from right edge of slash) */}
          {figure !== 'whole' && (
            <line
              x1="16.8"
              y1="15.8"
              x2="16.8"
              y2="4"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          )}

          {/* Flags for eighth / sixteenth */}
          {(figure === 'eighth' || figure === 'sixteenth') && (
            <path
              d="M 16.8 4.2 C 20.8 6.2, 22.5 9.2, 19.6 12.2"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              fill="none"
            />
          )}
          {figure === 'sixteenth' && (
            <path
              d="M 16.8 7.8 C 20.8 9.8, 22.5 12.6, 19.6 15.2"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              fill="none"
            />
          )}

          {dotted && <circle cx="20.8" cy="19.5" r="1.35" fill="currentColor" />}
        </g>
      ) : (
        <g>
          {figure === 'whole' && (
            <rect x="9.5" y={lineY} width="9" height="3.6" fill="currentColor" />
          )}
          {figure === 'half' && (
            <rect x="9.5" y={lineY - 3.6} width="9" height="3.6" fill="currentColor" />
          )}
          {figure === 'quarter' && (
            <path
              d="M 13 7.5 L 16 11.2 L 12.5 14.8 L 16 18.5 C 13.8 19.2, 12.5 21, 14.5 23.2"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          )}
          {figure === 'eighth' && (
            <g>
              <circle cx="11.5" cy="13.2" r="1.6" fill="currentColor" />
              <path
                d="M 12.2 13.8 Q 14.5 14.6, 16.4 12.2 L 13.4 22.8"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                fill="none"
              />
            </g>
          )}
          {figure === 'sixteenth' && (
            <g>
              <circle cx="12" cy="11" r="1.45" fill="currentColor" />
              <circle cx="10.8" cy="15.4" r="1.45" fill="currentColor" />
              <path
                d="M 12.6 11.5 Q 14.8 12.3, 16.6 10.2 L 13 23.4 M 11.5 15.9 Q 13.7 16.7, 15.4 14.8"
                stroke="currentColor"
                strokeWidth="1.45"
                strokeLinecap="round"
                fill="none"
              />
            </g>
          )}
          {dotted && <circle cx="20.8" cy="15.5" r="1.35" fill="currentColor" />}
        </g>
      )}
    </svg>
  );
};

interface RhythmStaffProps {
  bars: Bar[];
  barIdx: number;
  timeSig: string;
  transposeOffset?: number;
  selectedEventIdx?: number | null;
  selectedChordEventIdx?: number | null;
  playingEventIdx?: number | null;
  interactive?: boolean;
  compact?: boolean;
  isSelectedBar?: boolean;
  showChordLabelsAbove?: boolean;
  span?: 1 | 2;
  onSelectEvent?: (eventIdx: number) => void;
  onSelectChord?: (eventIdx: number) => void;
}

export const RhythmStaff: React.FC<RhythmStaffProps> = ({
  bars,
  barIdx,
  timeSig,
  transposeOffset = 0,
  selectedEventIdx = null,
  selectedChordEventIdx = null,
  playingEventIdx = null,
  interactive = false,
  compact = false,
  isSelectedBar = false,
  showChordLabelsAbove = false,
  span = 1,
  onSelectEvent,
  onSelectChord,
}) => {
  const bar = bars[barIdx];
  const events: RhythmEvent[] = bar?.rhythm || [];
  const capacityUnits = getBarCapacityUnits(timeSig);
  const unitsPerBeat = getUnitsPerBeat(timeSig);
  const timeline = buildRhythmTimeline(bars, barIdx, timeSig);

  // Keep height constant while scaling width by span (1x or 2x) so double bars preserve uniform row height
  const baseSheetWidth = compact ? 155 : 230;
  const width = interactive ? 480 : baseSheetWidth * span;
  const height = showChordLabelsAbove ? (interactive ? 112 : 90) : interactive ? 78 : 56;
  const staffY = showChordLabelsAbove ? (interactive ? 79 : 65) : interactive ? 51 : 37;
  const padL = interactive ? 18 : 6;
  const padR = interactive ? 22 : 12;
  const usableW = width - padL - padR;

  const eventCount = timeline.length;
  const eventsPerCol = eventCount / span;
  const chordLabels = showChordLabelsAbove
    ? timeline
        .filter((t) => !t.event.isRest && Boolean(t.event.chord))
        .map((t) => transposeSymbol(t.event.chord!, transposeOffset))
    : [];
  const totalChordChars = chordLabels.reduce((acc, c) => acc + c.length, 0);
  const charsPerCol = totalChordChars / span;
  const chordsPerCol = chordLabels.length / span;

  const denseRhythm = !interactive && (eventsPerCol > 4.5 || eventCount >= 8);
  const veryDenseRhythm = !interactive && (eventsPerCol > 7 || eventCount >= 12);

  const unitToX = (u: number) => padL + (Math.min(capacityUnits, u) / Math.max(1, capacityUnits)) * usableW;
  const offsetScale = width / (230 * span);
  const getFigureX = (item: PositionedRhythmEvent) =>
    Math.max(4, Math.min(width - 6, unitToX(item.startUnit) + (item.event.xOffset || 0) * offsetScale));
  const getChordX = (item: PositionedRhythmEvent) =>
    Math.max(4, Math.min(width - 6, unitToX(item.startUnit) + (item.event.chordOffset || 0) * offsetScale));

  // Group consecutive eighth/sixteenth non-rest notes within the same beat for clean beaming
  const beamedGroups = new Map<number, { isBeamed: boolean; isStart: boolean; isEnd: boolean; groupIndices: number[] }>();
  for (let i = 0; i < timeline.length; i++) {
    const cur = timeline[i];
    if (
      cur.event.isRest ||
      (cur.event.figure !== 'eighth' && cur.event.figure !== 'sixteenth') ||
      cur.event.dotted
    ) {
      continue;
    }
    const beatIdx = Math.floor(cur.startUnit / unitsPerBeat);
    const group: PositionedRhythmEvent[] = [cur];
    let j = i + 1;
    while (j < timeline.length) {
      const nxt = timeline[j];
      const nxtBeat = Math.floor(nxt.startUnit / unitsPerBeat);
      if (
        !nxt.event.isRest &&
        (nxt.event.figure === 'eighth' || nxt.event.figure === 'sixteenth') &&
        !nxt.event.dotted &&
        nxtBeat === beatIdx
      ) {
        group.push(nxt);
        j++;
      } else {
        break;
      }
    }
    if (group.length >= 2) {
      const indices = group.map((g) => g.index);
      group.forEach((g, idx) => {
        beamedGroups.set(g.index, {
          isBeamed: true,
          isStart: idx === 0,
          isEnd: idx === group.length - 1,
          groupIndices: indices,
        });
      });
      i = j - 1;
    }
  }

  const stemTopY = staffY - (interactive ? 36 : veryDenseRhythm ? 23 : denseRhythm ? 26 : 29);
  const slashScale = interactive
    ? 1.38
    : veryDenseRhythm
    ? compact
      ? 0.84
      : 0.92
    : denseRhythm
    ? compact
      ? 0.96
      : 1.06
    : compact
    ? 1.08
    : 1.2;
  const slashVScale = slashScale * 1.32;
  const restScale = interactive ? 1.58 : slashScale * 1.26;
  const chordFontSize = interactive
    ? 24
    : charsPerCol > 16 || chordsPerCol >= 3.5
    ? compact
      ? 14
      : 16
    : charsPerCol > 10 || chordsPerCol >= 2.5
    ? compact
      ? 16.5
      : 19
    : compact
    ? 19
    : 22.5;
  const chordBaseY = interactive ? 24 : 22;

  const beatCount = Math.max(1, Math.round(capacityUnits / unitsPerBeat));

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-auto select-none overflow-visible"
      role="img"
      aria-label="Linha de divisão rítmica do compasso"
    >
      {/* Subtle beat tick guide marks in interactive editor */}
      {interactive &&
        Array.from({ length: beatCount }).map((_, bIdx) => {
          const bx = unitToX(bIdx * unitsPerBeat);
          return (
            <g key={`beat-${bIdx}`}>
              <line
                x1={bx}
                y1={staffY - 8}
                x2={bx}
                y2={staffY + 8}
                stroke="currentColor"
                strokeOpacity="0.22"
                strokeWidth="1"
              />
              <text
                x={bx}
                y={height - 2}
                textAnchor="middle"
                fontSize="10"
                fontFamily="Spline Sans Mono, monospace"
                fill="currentColor"
                fillOpacity="0.45"
              >
                {bIdx + 1}
              </text>
            </g>
          );
        })}

      {/* Main single-line rhythmic staff */}
      <line
        x1={4}
        y1={staffY}
        x2={width - 4}
        y2={staffY}
        stroke="currentColor"
        strokeOpacity={isSelectedBar ? 0.55 : 0.45}
        strokeWidth={interactive ? 1.4 : 1.15}
      />

      {/* Empty guide prompt in interactive mode */}
      {interactive && events.length === 0 && (
        <text
          x={width / 2}
          y={staffY - 12}
          textAnchor="middle"
          fontSize="11.5"
          fontFamily="Instrument Sans, sans-serif"
          fill="currentColor"
          fillOpacity="0.5"
        >
          Escolha uma figura ou pausa abaixo para montar a divisão rítmica
        </text>
      )}

      {/* Beams for grouped 8th/16th notes */}
      {Array.from(beamedGroups.entries()).map(([evIdx, meta]) => {
        if (!meta.isStart) return null;
        const firstEv = timeline[meta.groupIndices[0]];
        const lastEv = timeline[meta.groupIndices[meta.groupIndices.length - 1]];
        const x1 = getFigureX(firstEv) + 4.4 * slashScale;
        const x2 = getFigureX(lastEv) + 4.4 * slashScale;
        const hasSixteenth = meta.groupIndices.some((gi) => timeline[gi].event.figure === 'sixteenth');
        return (
          <g key={`beam-${evIdx}`}>
            <line
              x1={x1}
              y1={stemTopY}
              x2={x2}
              y2={stemTopY}
              stroke="currentColor"
              strokeWidth={interactive ? 3.2 : 2.6}
              strokeLinecap="butt"
            />
            {hasSixteenth &&
              meta.groupIndices.map((gi, pos) => {
                const curEv = timeline[gi];
                if (curEv.event.figure !== 'sixteenth') return null;
                const cx = getFigureX(curEv) + 4.4 * slashScale;
                const nextEv = pos + 1 < meta.groupIndices.length ? timeline[meta.groupIndices[pos + 1]] : null;
                const prevEv = pos > 0 ? timeline[meta.groupIndices[pos - 1]] : null;
                if (nextEv && nextEv.event.figure === 'sixteenth') {
                  const nx = getFigureX(nextEv) + 4.4 * slashScale;
                  return (
                    <line
                      key={`beam16-${gi}`}
                      x1={cx}
                      y1={stemTopY + 4.8}
                      x2={nx}
                      y2={stemTopY + 4.8}
                      stroke="currentColor"
                      strokeWidth={interactive ? 2.7 : 2.2}
                    />
                  );
                }
                if (!prevEv || prevEv.event.figure !== 'sixteenth') {
                  // Partial stub beam for single 16th paired with 8th
                  const dir = nextEv ? 1 : -1;
                  return (
                    <line
                      key={`beam16-stub-${gi}`}
                      x1={cx}
                      y1={stemTopY + 4.8}
                      x2={cx + dir * 7.5 * Math.max(0.9, slashScale)}
                      y2={stemTopY + 4.8}
                      stroke="currentColor"
                      strokeWidth={interactive ? 2.7 : 2.2}
                    />
                  );
                }
                return null;
              })}
          </g>
        );
      })}

      {/* Render each rhythmic event */}
      {timeline.map((item) => {
        const { event: ev, index: idx, startUnit } = item;
        const x = getFigureX(item);
        const cxChord = getChordX(item);
        const isSel = selectedEventIdx === idx;
        const isChordSel = selectedChordEventIdx === idx;
        const isPlay = playingEventIdx === idx;
        const beamMeta = beamedGroups.get(idx);
        const isBeamed = Boolean(beamMeta?.isBeamed);

        const highlightColor = isSel
          ? '#A23E18'
          : isPlay
          ? isSelectedBar
            ? '#FFFFFF'
            : '#005147'
          : 'currentColor';

        const slashPoints = `${x - 4.4 * slashScale},${staffY + 4.8 * slashVScale} ${
          x + 0.8 * slashScale
        },${staffY - 4.8 * slashVScale} ${x + 4.8 * slashScale},${staffY - 3.6 * slashVScale} ${
          x - 0.5 * slashScale
        },${staffY + 5.8 * slashVScale}`;

        const stemX = x + 4.4 * slashScale;
        const stemBottomY = staffY - 3.0 * slashVScale;

        const nextEv = timeline[idx + 1];
        const chordText =
          showChordLabelsAbove && !ev.isRest && ev.chord
            ? transposeSymbol(ev.chord, transposeOffset)
            : '';
        const chordAnchor =
          idx === 0
            ? 'start'
            : idx === timeline.length - 1 && startUnit >= capacityUnits * 0.75
            ? 'end'
            : 'middle';
        const approxChordW = Math.max(20, chordText.length * chordFontSize * 0.62);
        const chordRectX =
          chordAnchor === 'start'
            ? cxChord - 3
            : chordAnchor === 'end'
            ? cxChord - approxChordW - 3
            : cxChord - approxChordW / 2 - 3;

        return (
          <g
            key={ev.id}
            style={{ color: highlightColor }}
            className={onSelectEvent ? 'cursor-pointer' : undefined}
            onClick={(e) => {
              if (!onSelectEvent) return;
              e.stopPropagation();
              onSelectEvent(idx);
            }}
          >
            {/* Selection / playback halo */}
            {(isSel || isPlay) && (
              <circle
                cx={x}
                cy={staffY}
                r={interactive ? 16 : 11.5}
                fill={isSel ? '#A23E18' : isSelectedBar ? '#FFFFFF' : '#005147'}
                fillOpacity={isSel ? 0.14 : 0.18}
                stroke={isSel ? '#A23E18' : 'none'}
                strokeWidth="1"
              />
            )}

            {/* Invisible wider hit target for figure clicking */}
            {onSelectEvent && (
              <rect
                x={x - (interactive ? 16 : 11)}
                y={showChordLabelsAbove ? (interactive ? 29 : 26) : 0}
                width={interactive ? 32 : 22}
                height={showChordLabelsAbove ? height - (interactive ? 29 : 26) : height}
                fill="transparent"
              />
            )}

            {/* Chord label directly above its rhythmic kick */}
            {chordText && (
              <g
                className={onSelectChord ? 'cursor-pointer' : undefined}
                onClick={(e) => {
                  if (!onSelectChord) return;
                  e.stopPropagation();
                  onSelectChord(idx);
                }}
              >
                {isChordSel && (
                  <rect
                    x={chordRectX}
                    y={chordBaseY - chordFontSize + 1}
                    width={approxChordW + 6}
                    height={chordFontSize + 4}
                    rx="2"
                    fill={isSelectedBar ? '#FFFFFF' : '#A23E18'}
                    fillOpacity={isSelectedBar ? 0.22 : 0.14}
                    stroke={isSelectedBar ? '#FFFFFF' : '#A23E18'}
                    strokeWidth="1"
                    strokeDasharray="2 2"
                  />
                )}
                <text
                  x={cxChord}
                  y={chordBaseY}
                  textAnchor={chordAnchor}
                  fontSize={chordFontSize}
                  fontWeight="700"
                  fontFamily="Bitter, Georgia, serif"
                  fill={isSelectedBar ? '#FFFFFF' : isChordSel || isSel ? '#A23E18' : '#181C1B'}
                >
                  {chordText}
                </text>
              </g>
            )}

            {!ev.isRest ? (
              <g>
                {/* Accent mark */}
                {ev.accent && (
                  <path
                    d={`M ${x - 4.2 * slashScale} ${stemTopY - 7} L ${x + 3.8 * slashScale} ${
                      stemTopY - 4.3
                    } L ${x - 4.2 * slashScale} ${stemTopY - 1.6}`}
                    stroke="currentColor"
                    strokeWidth={interactive ? 1.6 : 1.4}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                  />
                )}

                {/* Diagonal slash notehead */}
                <polygon
                  points={slashPoints}
                  fill={ev.figure === 'whole' || ev.figure === 'half' ? 'none' : 'currentColor'}
                  stroke="currentColor"
                  strokeWidth={ev.figure === 'whole' || ev.figure === 'half' ? 1.85 : 0.7}
                  strokeLinejoin="round"
                />

                {/* Stem */}
                {ev.figure !== 'whole' && (
                  <line
                    x1={stemX}
                    y1={stemBottomY}
                    x2={stemX}
                    y2={stemTopY}
                    stroke="currentColor"
                    strokeWidth={interactive ? 1.75 : 1.5}
                    strokeLinecap="round"
                  />
                )}

                {/* Single flag when not beamed */}
                {!isBeamed && (ev.figure === 'eighth' || ev.figure === 'sixteenth') && (
                  <path
                    d={`M ${stemX} ${stemTopY} C ${stemX + 4.6 * slashScale} ${
                      stemTopY + 2.8 * slashScale
                    }, ${stemX + 6.2 * slashScale} ${stemTopY + 6.6 * slashScale}, ${
                      stemX + 3.6 * slashScale
                    } ${stemTopY + 10.2 * slashScale}`}
                    stroke="currentColor"
                    strokeWidth={interactive ? 1.75 : 1.5}
                    strokeLinecap="round"
                    fill="none"
                  />
                )}
                {!isBeamed && ev.figure === 'sixteenth' && (
                  <path
                    d={`M ${stemX} ${stemTopY + 4.6 * slashScale} C ${stemX + 4.6 * slashScale} ${
                      stemTopY + 7.4 * slashScale
                    }, ${stemX + 6.2 * slashScale} ${stemTopY + 11.2 * slashScale}, ${
                      stemX + 3.6 * slashScale
                    } ${stemTopY + 14.6 * slashScale}`}
                    stroke="currentColor"
                    strokeWidth={interactive ? 1.75 : 1.5}
                    strokeLinecap="round"
                    fill="none"
                  />
                )}

                {/* Augmentation dot */}
                {ev.dotted && (
                  <circle
                    cx={x + 7.8 * slashScale}
                    cy={staffY + 3.4 * slashScale}
                    r={interactive ? 2.1 : 1.75}
                    fill="currentColor"
                  />
                )}

                {/* Tie arc to next note */}
                {ev.tieToNext && nextEv && !nextEv.event.isRest && (
                  <path
                    d={`M ${x + 3.5 * slashScale} ${staffY + 7.5 * Math.max(1, slashScale * 0.9)} Q ${
                      (x + getFigureX(nextEv)) / 2
                    } ${staffY + 15.5 * Math.max(1, slashScale * 0.9)} ${
                      getFigureX(nextEv) - 2.5 * slashScale
                    } ${staffY + 7.5 * Math.max(1, slashScale * 0.9)}`}
                    stroke="currentColor"
                    strokeWidth={interactive ? 1.55 : 1.35}
                    fill="none"
                  />
                )}
              </g>
            ) : (
              <g transform={`translate(${x}, ${staffY}) scale(${restScale}) translate(${-x}, ${-staffY})`}>
                {ev.figure === 'whole' && (
                  <rect x={x - 5} y={staffY} width="10" height="4.4" fill="currentColor" />
                )}
                {ev.figure === 'half' && (
                  <rect x={x - 5} y={staffY - 4.4} width="10" height="4.4" fill="currentColor" />
                )}
                {ev.figure === 'quarter' && (
                  <path
                    d={`M ${x - 1.2} ${staffY - 12.5} L ${x + 2.4} ${staffY - 7.5} L ${x - 1.8} ${staffY - 2.5} L ${
                      x + 2.4
                    } ${staffY + 2.5} C ${x - 0.6} ${staffY + 3.8}, ${x - 1.4} ${staffY + 6.4}, ${
                      x + 1
                    } ${staffY + 9}`}
                    stroke="currentColor"
                    strokeWidth={interactive ? 1.7 : 1.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                  />
                )}
                {ev.figure === 'eighth' && (
                  <g>
                    <circle cx={x - 2.2} cy={staffY - 6} r={interactive ? 1.65 : 1.45} fill="currentColor" />
                    <path
                      d={`M ${x - 1.4} ${staffY - 5.2} Q ${x + 1.2} ${staffY - 4}, ${x + 3.2} ${staffY - 7.2} L ${
                        x - 0.3
                      } ${staffY + 7.8}`}
                      stroke="currentColor"
                      strokeWidth={interactive ? 1.5 : 1.3}
                      strokeLinecap="round"
                      fill="none"
                    />
                  </g>
                )}
                {ev.figure === 'sixteenth' && (
                  <g>
                    <circle cx={x - 1.6} cy={staffY - 8.8} r={interactive ? 1.45 : 1.3} fill="currentColor" />
                    <circle cx={x - 2.8} cy={staffY - 3.2} r={interactive ? 1.45 : 1.3} fill="currentColor" />
                    <path
                      d={`M ${x - 1} ${staffY - 8.2} Q ${x + 1.4} ${staffY - 7}, ${x + 3.2} ${staffY - 9.8} L ${
                        x - 0.7
                      } ${staffY + 8.5} M ${x - 2.2} ${staffY - 2.6} Q ${x + 0.3} ${staffY - 1.5}, ${x + 1.8} ${
                        staffY - 4
                      }`}
                      stroke="currentColor"
                      strokeWidth={interactive ? 1.45 : 1.25}
                      strokeLinecap="round"
                      fill="none"
                    />
                  </g>
                )}
                {ev.dotted && (
                  <circle cx={x + 6.4} cy={staffY - 3.2} r={interactive ? 1.4 : 1.25} fill="currentColor" />
                )}
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
};
