import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bar,
  CustomChord,
  CustomChordCategory,
  RhythmEvent,
  RhythmFigure,
  SongChart,
} from '../types/music';
import {
  applyVoicing,
  CHORD_QUALITIES,
  CUSTOM_CHORD_CATEGORIES,
  detectChordFromMidiNotes,
  DISPLAY_NOTE_NAMES,
  getVoicingOptions,
  inferCustomChordMeta,
  midiToName,
  NOTE_NAMES,
  parseChord,
  resolveBarChordSymbol,
  resolveCustomChordMeta,
  SEMITONE_MAP,
  transposeSymbol,
} from '../utils/musicTheory';
import {
  buildRhythmTimeline,
  createFillRests,
  createRhythmEventId,
  deriveBarChordsFromRhythm,
  formatUnitsAsBeats,
  getBarCapacityUnits,
  getBeatUnitLabel,
  getEffectiveBarTimeSig,
  getEventUnits,
  getRhythmTotalUnits,
  RHYTHM_FIGURES,
} from '../utils/rhythm';
import { playMetronomeClick, SoundPreset } from '../utils/audioEngine';
import {
  clampNudgeOffset,
  getNudgeTranslateClass,
  NUDGE_END,
  NUDGE_HOME,
  NUDGE_STEP,
} from '../utils/nudge';
import { useMidiController } from '../utils/useMidiController';
import { PianoKeyboard } from './PianoKeyboard';
import { RhythmStaff, RhythmSymbolIcon } from './RhythmStaff';

interface WorkspaceViewProps {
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
  loopEnabled: boolean;
  customChords: CustomChord[];
  selectedVoicingId: string;
  soundPreset: SoundPreset;
  onSelectBar: (barIdx: number, subIdx?: number) => void;
  onUpdateSong: (updater: (prev: SongChart) => SongChart) => void;
  onTogglePlay: () => void;
  onPausePlayback: () => void;
  onStop: () => void;
  onToggleMetronome: () => void;
  onToggleAccomp: () => void;
  onToggleLoop: () => void;
  onSelectVoicing: (voicingId: string) => void;
  onChangeSoundPreset: (preset: SoundPreset) => void;
  onAddCustomChord: (chord: CustomChord) => void;
  onDeleteCustomChord: (symbol: string) => void;
  onShowToast: (msg: string) => void;
}

export const WorkspaceView: React.FC<WorkspaceViewProps> = ({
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
  loopEnabled,
  customChords,
  selectedVoicingId,
  soundPreset,
  onSelectBar,
  onUpdateSong,
  onTogglePlay,
  onPausePlayback,
  onStop,
  onToggleMetronome,
  onToggleAccomp,
  onToggleLoop,
  onSelectVoicing,
  onChangeSoundPreset,
  onAddCustomChord,
  onDeleteCustomChord,
  onShowToast,
}) => {
  const [barChordInput, setBarChordInput] = useState('C6');
  const [activeTab, setActiveTab] = useState<'dictionary' | 'user-dictionary' | 'custom'>('dictionary');
  const [dictRoot, setDictRoot] = useState<string>('C');
  const [dictCategory, setDictCategory] = useState<string>('Todos');
  const [dictSearchQuery, setDictSearchQuery] = useState('');
  const [userDictRoot, setUserDictRoot] = useState<string>('Todas');
  const [userDictCategory, setUserDictCategory] = useState<'Todas' | CustomChordCategory>('Todas');
  const [userDictSearchQuery, setUserDictSearchQuery] = useState('');
  const [inspectedChordOverride, setInspectedChordOverride] = useState<string | null>(null);

  const [customSymbol, setCustomSymbol] = useState('');
  const [customDesc, setCustomDesc] = useState('');
  const [customRoot, setCustomRoot] = useState<string>('C');
  const [customCategory, setCustomCategory] = useState<CustomChordCategory>('Maiores');
  const [customBuilderNotes, setCustomBuilderNotes] = useState<number[]>([48, 52, 55, 59, 66]);
  const customMetaLockedRef = useRef<{ root: boolean; category: boolean }>({
    root: false,
    category: false,
  });

  const [editingStyle, setEditingStyle] = useState(false);
  const barChordInputRef = useRef<HTMLInputElement>(null);
  const pendingRhythmEventIdxRef = useRef<number | null>(null);
  const pendingRhythmChordIdxRef = useRef<number | null>(null);
  const pendingNudgeTargetRef = useRef<'chord' | 'rhythm-event' | 'rhythm-chord' | null>(null);

  // Rhythmic notation editor & horizontal element nudge state
  const [rhythmEditorOpen, setRhythmEditorOpen] = useState(false);
  const [selectedRhythmEventIdx, setSelectedRhythmEventIdx] = useState<number | null>(null);
  const [selectedRhythmChordIdx, setSelectedRhythmChordIdx] = useState<number | null>(null);
  const [nudgeTarget, setNudgeTarget] = useState<'chord' | 'rhythm-event' | 'rhythm-chord'>('chord');
  const [rhythmNoteChordInput, setRhythmNoteChordInput] = useState('');
  const [insertDotted, setInsertDotted] = useState(false);
  const [insertTie, setInsertTie] = useState(false);
  const [insertAccent, setInsertAccent] = useState(false);

  // Copy/paste bar clipboard state
  const [copiedBar, setCopiedBar] = useState<Bar | null>(null);

  // MIDI controller state for Custom Chord builder
  const [midiCaptureMode, setMidiCaptureMode] = useState<'replace' | 'accumulate'>('replace');
  const [lastMidiNote, setLastMidiNote] = useState<string | null>(null);
  const activeTabRef = useRef(activeTab);
  const midiCaptureModeRef = useRef(midiCaptureMode);
  const heldMidiNotesRef = useRef<Set<number>>(new Set());
  const sustainDownRef = useRef(false);
  const sustainedNotesRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  useEffect(() => {
    midiCaptureModeRef.current = midiCaptureMode;
  }, [midiCaptureMode]);

  useEffect(() => {
    if (activeTab !== 'custom') return;
    const inferred = inferCustomChordMeta(customSymbol, customBuilderNotes);
    if (!customMetaLockedRef.current.root) {
      setCustomRoot(inferred.root);
    }
    if (!customMetaLockedRef.current.category) {
      setCustomCategory(inferred.category);
    }
  }, [activeTab, customSymbol, customBuilderNotes]);

  // Step Record Compasso state & refs
  const [stepRecPhase, setStepRecPhase] = useState<'idle' | 'count-in' | 'listening'>('idle');
  const [stepRecBeat, setStepRecBeat] = useState(-1);
  const [stepRecTotalBeats, setStepRecTotalBeats] = useState(4);
  const [stepRecAutoAdvance, setStepRecAutoAdvance] = useState(true);
  const [stepRecPreviewChord, setStepRecPreviewChord] = useState<string | null>(null);
  const [stepRecLastRecorded, setStepRecLastRecorded] = useState<string | null>(null);
  const [stepRecLiveNotes, setStepRecLiveNotes] = useState<number[]>([]);

  const stepRecPhaseRef = useRef(stepRecPhase);
  const stepRecAutoAdvanceRef = useRef(stepRecAutoAdvance);
  const selectedBarIdxRef = useRef(selectedBarIdx);
  const selectedChordSubIdxRef = useRef(selectedChordSubIdx);
  const songRef = useRef(song);
  const transposeOffsetRef = useRef(transposeOffset);
  const customChordsRef = useRef(customChords);
  const nudgeTargetRef = useRef(nudgeTarget);
  const selectedRhythmEventIdxRef = useRef(selectedRhythmEventIdx);
  const selectedRhythmChordIdxRef = useRef(selectedRhythmChordIdx);
  const stepRecTimersRef = useRef<number[]>([]);
  const stepRecCommitTimerRef = useRef<number | null>(null);
  const stepRecCaptureNotesRef = useRef<Set<number>>(new Set());
  const stepRecWaitingReleaseRef = useRef(false);

  stepRecPhaseRef.current = stepRecPhase;
  stepRecAutoAdvanceRef.current = stepRecAutoAdvance;
  selectedBarIdxRef.current = selectedBarIdx;
  selectedChordSubIdxRef.current = selectedChordSubIdx;
  songRef.current = song;
  transposeOffsetRef.current = transposeOffset;
  customChordsRef.current = customChords;
  nudgeTargetRef.current = nudgeTarget;
  selectedRhythmEventIdxRef.current = selectedRhythmEventIdx;
  selectedRhythmChordIdxRef.current = selectedRhythmChordIdx;

  const clearStepRecTimers = () => {
    stepRecTimersRef.current.forEach((id) => window.clearTimeout(id));
    stepRecTimersRef.current = [];
    if (stepRecCommitTimerRef.current !== null) {
      window.clearTimeout(stepRecCommitTimerRef.current);
      stepRecCommitTimerRef.current = null;
    }
  };

  const stopStepRecord = (clearLast = false) => {
    clearStepRecTimers();
    stepRecCaptureNotesRef.current.clear();
    stepRecWaitingReleaseRef.current = false;
    setStepRecPhase('idle');
    setStepRecBeat(-1);
    setStepRecPreviewChord(null);
    setStepRecLiveNotes([]);
    if (clearLast) setStepRecLastRecorded(null);
  };

  useEffect(() => {
    return () => clearStepRecTimers();
  }, []);

  useEffect(() => {
    stopStepRecord(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [song.id]);

  const commitStepRecordChord = (rawNotes: number[]) => {
    stepRecCommitTimerRef.current = null;
    if (stepRecPhaseRef.current !== 'listening') return;
    if (rawNotes.length < 2) {
      stepRecCaptureNotesRef.current.clear();
      setStepRecPreviewChord(null);
      onShowToast('Toque ao menos 2 notas juntas no controlador MIDI.');
      return;
    }

    const detected = detectChordFromMidiNotes(rawNotes, customChordsRef.current);
    stepRecCaptureNotesRef.current.clear();
    setStepRecPreviewChord(null);
    stepRecWaitingReleaseRef.current =
      heldMidiNotesRef.current.size > 0 || sustainDownRef.current;

    if (!detected) {
      onShowToast('Combinação de notas não reconhecida — tente novamente.');
      return;
    }

    const curSong = songRef.current;
    const barIdx = selectedBarIdxRef.current;
    const subIdx = selectedChordSubIdxRef.current;
    const curBar = curSong.bars[barIdx];
    if (!curBar) return;

    const storedSymbol = transposeSymbol(detected.symbol, -transposeOffsetRef.current);

    onUpdateSong((prev) => {
      const nextBars = [...prev.bars];
      const target = nextBars[barIdx];
      if (!target) return prev;
      const nextChords = [...target.chords];
      const safeSubIdx = Math.min(subIdx, Math.max(0, nextChords.length - 1));
      nextChords[safeSubIdx] = storedSymbol;

      let nextRhythm = target.rhythm;
      if (target.rhythm && target.rhythm.some((ev) => !ev.isRest && Boolean(ev.chord))) {
        let chordSlot = 0;
        nextRhythm = target.rhythm.map((ev) => {
          if (!ev.isRest && ev.chord) {
            const updated = chordSlot === safeSubIdx ? { ...ev, chord: storedSymbol } : ev;
            chordSlot += 1;
            return updated;
          }
          return ev;
        });
      }

      nextBars[barIdx] = {
        ...target,
        chords: nextChords,
        rhythm: nextRhythm,
      };
      return { ...prev, bars: nextBars };
    });

    setInspectedChordOverride(null);
    setStepRecLastRecorded(detected.symbol);

    if (stepRecAutoAdvanceRef.current) {
      if (subIdx + 1 < curBar.chords.length) {
        onSelectBar(barIdx, subIdx + 1);
        onShowToast(`#${barIdx + 1}: ${detected.symbol} gravado`);
      } else if (barIdx + 1 < curSong.bars.length) {
        onSelectBar(barIdx + 1, 0);
        onShowToast(`#${barIdx + 1}: ${detected.symbol} gravado`);
      } else {
        stopStepRecord(false);
        onShowToast(`${detected.symbol} gravado — último compasso concluído!`);
      }
    } else {
      stopStepRecord(false);
      onShowToast(`Compasso #${barIdx + 1}: ${detected.symbol} gravado!`);
    }
  };

  const mapMidiToKeyboardRange = (midi: number): number => {
    let m = midi;
    while (m < 36) m += 12;
    while (m > 95) m -= 12;
    return m;
  };

  const midiController = useMidiController({
    onNoteOn: (rawMidi) => {
      setLastMidiNote(midiToName(rawMidi));

      const isFreshChord =
        heldMidiNotesRef.current.size === 0 && sustainedNotesRef.current.size === 0;
      heldMidiNotesRef.current.add(rawMidi);
      if (sustainDownRef.current) {
        sustainedNotesRef.current.add(rawMidi);
      }

      if (stepRecPhaseRef.current === 'listening') {
        setStepRecLiveNotes(Array.from(heldMidiNotesRef.current).sort((a, b) => a - b));
        if (!stepRecWaitingReleaseRef.current) {
          stepRecCaptureNotesRef.current.add(rawMidi);
          const captured = Array.from(stepRecCaptureNotesRef.current).sort((a, b) => a - b);
          const liveDetected = detectChordFromMidiNotes(captured, customChordsRef.current);
          setStepRecPreviewChord(liveDetected ? liveDetected.symbol : null);

          if (stepRecCommitTimerRef.current !== null) {
            window.clearTimeout(stepRecCommitTimerRef.current);
          }
          const waitMs = captured.length >= 3 ? 115 : captured.length === 2 ? 220 : 340;
          stepRecCommitTimerRef.current = window.setTimeout(() => {
            commitStepRecordChord(Array.from(stepRecCaptureNotesRef.current));
          }, waitMs);
        }
      }

      if (activeTabRef.current !== 'custom') return;
      const mapped = mapMidiToKeyboardRange(rawMidi);

      if (midiCaptureModeRef.current === 'replace') {
        setCustomBuilderNotes((prev) => {
          if (isFreshChord) return [mapped];
          if (prev.includes(mapped)) return prev;
          return [...prev, mapped].sort((a, b) => a - b);
        });
      } else {
        setCustomBuilderNotes((prev) => {
          const exists = prev.includes(mapped);
          const next = exists ? prev.filter((n) => n !== mapped) : [...prev, mapped];
          return next.sort((a, b) => a - b);
        });
      }
    },
    onNoteOff: (rawMidi) => {
      heldMidiNotesRef.current.delete(rawMidi);
      const remaining = Array.from(heldMidiNotesRef.current).sort((a, b) => a - b);
      if (stepRecPhaseRef.current === 'listening') {
        setStepRecLiveNotes(remaining);
      }
      if (heldMidiNotesRef.current.size === 0 && !sustainDownRef.current) {
        stepRecWaitingReleaseRef.current = false;
        if (stepRecPhaseRef.current === 'listening') {
          if (stepRecCaptureNotesRef.current.size < 2 && stepRecCommitTimerRef.current !== null) {
            window.clearTimeout(stepRecCommitTimerRef.current);
            stepRecCommitTimerRef.current = null;
            stepRecCaptureNotesRef.current.clear();
          }
          setStepRecPreviewChord(null);
        }
      }
    },
    onSustainChange: (down) => {
      sustainDownRef.current = down;
      if (down) {
        heldMidiNotesRef.current.forEach((n) => sustainedNotesRef.current.add(n));
      } else {
        sustainedNotesRef.current.clear();
        if (heldMidiNotesRef.current.size === 0) {
          stepRecWaitingReleaseRef.current = false;
        }
      }
    },
    onAllNotesOff: () => {
      heldMidiNotesRef.current.clear();
      sustainedNotesRef.current.clear();
      stepRecWaitingReleaseRef.current = false;
      setStepRecLiveNotes([]);
      setStepRecPreviewChord(null);
    },
  });

  // Sync bar input when selected bar or transpose changes
  useEffect(() => {
    const bar = song.bars[selectedBarIdx];
    if (bar) {
      const transposed = bar.chords.map((c) => transposeSymbol(c, transposeOffset));
      setBarChordInput(transposed.join(' '));
    }
  }, [song.id, song.bars, selectedBarIdx, transposeOffset]);

  // Clear inspected override and reset selected rhythm note when switching bars
  useEffect(() => {
    setInspectedChordOverride(null);
    setSelectedRhythmEventIdx(pendingRhythmEventIdxRef.current);
    setSelectedRhythmChordIdx(pendingRhythmChordIdxRef.current);
    setNudgeTarget(pendingNudgeTargetRef.current || 'chord');
    pendingRhythmEventIdxRef.current = null;
    pendingRhythmChordIdxRef.current = null;
    pendingNudgeTargetRef.current = null;
  }, [selectedBarIdx, song.id]);

  useEffect(() => {
    setInspectedChordOverride(null);
  }, [selectedChordSubIdx]);

  const activeBar: Bar | undefined = song.bars[selectedBarIdx];
  const effectiveBarTimeSig = useMemo(
    () => getEffectiveBarTimeSig(song.bars, selectedBarIdx, song.timeSig),
    [song.bars, selectedBarIdx, song.timeSig]
  );

  const activeRhythmTimeline = useMemo(
    () => buildRhythmTimeline(song.bars, selectedBarIdx, effectiveBarTimeSig),
    [song.bars, selectedBarIdx, effectiveBarTimeSig]
  );

  const selectedRhythmItem =
    selectedRhythmEventIdx !== null && activeRhythmTimeline[selectedRhythmEventIdx]
      ? activeRhythmTimeline[selectedRhythmEventIdx]
      : null;

  useEffect(() => {
    if (selectedRhythmItem && !selectedRhythmItem.event.isRest) {
      const raw = selectedRhythmItem.event.chord || selectedRhythmItem.resolvedChord || '';
      setRhythmNoteChordInput(raw ? transposeSymbol(raw, transposeOffset) : '');
    } else {
      setRhythmNoteChordInput('');
    }
  }, [selectedRhythmItem, transposeOffset]);

  const activeBarLabel = activeBar
    ? activeBar.chords.length > 0
      ? `#${selectedBarIdx + 1} · ${activeBar.chords.map((c) => transposeSymbol(c, transposeOffset)).join(' ')}`
      : `#${selectedBarIdx + 1} · (vazio)`
    : '#1';

  const transposedKey = transposeSymbol(song.key, transposeOffset);

  // Determine currently inspected chord for Piano Inspector
  const parsedPianoChord = useMemo(() => {
    if (activeTab === 'custom') {
      const sorted = [...customBuilderNotes].sort((a, b) => a - b);
      const customRootSemi = SEMITONE_MAP[customRoot];
      return {
        symbol: customSymbol.trim() || 'Acorde Personalizado',
        name: customDesc.trim() || 'Montagem livre no teclado',
        rootSemitone:
          customRootSemi !== undefined
            ? customRootSemi
            : sorted.length > 0
            ? sorted[0] % 12
            : 0,
        notes: sorted,
        degrees: sorted.map((_, i) => (i === 0 ? '1' : `${i + 1}`)),
        isCustom: true,
        bassSemitone: undefined,
      };
    }

    const rhythmResolvedChord =
      selectedRhythmItem && !selectedRhythmItem.event.isRest && selectedRhythmItem.resolvedChord
        ? transposeSymbol(selectedRhythmItem.resolvedChord, transposeOffset)
        : null;

    const rawResolved = resolveBarChordSymbol(song.bars, selectedBarIdx, selectedChordSubIdx);
    const targetSymbol =
      inspectedChordOverride ||
      rhythmResolvedChord ||
      (rawResolved ? transposeSymbol(rawResolved, transposeOffset) : '');

    if (!targetSymbol) {
      return {
        symbol: 'Compasso vazio',
        name: 'Digite, grave por MIDI ou insira um acorde',
        rootSemitone: 0,
        notes: [],
        degrees: [],
        isCustom: false,
        bassSemitone: undefined,
      };
    }

    return (
      parseChord(targetSymbol, customChords) ||
      parseChord('C6', customChords)!
    );
  }, [
    activeTab,
    customBuilderNotes,
    customSymbol,
    customDesc,
    customRoot,
    inspectedChordOverride,
    selectedRhythmItem,
    song.bars,
    selectedBarIdx,
    selectedChordSubIdx,
    transposeOffset,
    customChords,
  ]);

  const voicingOptions = useMemo(() => {
    if (activeTab === 'custom') return [{ id: 'inv-0', label: 'Fundamental', type: 'inversion' as const, inversionIndex: 0 }];
    return getVoicingOptions(parsedPianoChord.notes.length);
  }, [activeTab, parsedPianoChord.notes.length]);

  const effectiveVoicingId = voicingOptions.some((v) => v.id === selectedVoicingId)
    ? selectedVoicingId
    : 'inv-0';

  const voiced = useMemo(() => {
    if (activeTab === 'custom') {
      return { notes: parsedPianoChord.notes, degrees: parsedPianoChord.degrees };
    }
    return applyVoicing(
      parsedPianoChord.notes,
      parsedPianoChord.degrees,
      effectiveVoicingId,
      parsedPianoChord.bassSemitone
    );
  }, [activeTab, parsedPianoChord, effectiveVoicingId]);

  const handleApplyBarChord = () => {
    const rawVal = barChordInput.trim();
    if (!rawVal || !activeBar) return;
    const parts = rawVal
      .split(/\s+/)
      .slice(0, 4)
      .map((p) => transposeSymbol(p, -transposeOffset));
    onUpdateSong((prev) => {
      const nextBars = [...prev.bars];
      nextBars[selectedBarIdx] = { ...nextBars[selectedBarIdx], chords: parts };
      return { ...prev, bars: nextBars };
    });
    setInspectedChordOverride(null);
    onSelectBar(selectedBarIdx, 0);
  };

  const handleInsertBar = () => {
    onUpdateSong((prev) => {
      const nextBars = [...prev.bars];
      nextBars.splice(selectedBarIdx + 1, 0, {
        chords: [transposeSymbol('C7M', -transposeOffset)],
        barlineLeft: '|',
        barlineRight: '|',
      });
      return { ...prev, bars: nextBars };
    });
    onSelectBar(selectedBarIdx + 1, 0);
  };

  const handleDeleteBar = () => {
    if (song.bars.length <= 1) {
      onShowToast('A cifra precisa ter pelo menos 1 compasso.');
      return;
    }
    const nextIdx = Math.max(0, selectedBarIdx - 1);
    onUpdateSong((prev) => {
      const nextBars = prev.bars.filter((_, idx) => idx !== selectedBarIdx);
      return { ...prev, bars: nextBars };
    });
    onSelectBar(nextIdx, 0);
  };

  const handleAppendBar = () => {
    const newBarIdx = song.bars.length;
    onUpdateSong((prev) => ({
      ...prev,
      bars: [
        ...prev.bars,
        {
          chords: [transposeSymbol('C7M', -transposeOffset)],
          barlineLeft: '|',
          barlineRight: '|',
        },
      ],
    }));
    onSelectBar(newBarIdx, 0);
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        barChordInputRef.current?.focus();
        barChordInputRef.current?.select();
      });
    });
  };

  const handleRemoveLastBar = () => {
    if (song.bars.length <= 1) {
      onShowToast('A cifra precisa ter pelo menos 1 compasso.');
      return;
    }
    const nextLength = song.bars.length - 1;
    onUpdateSong((prev) => ({
      ...prev,
      bars: prev.bars.slice(0, -1),
    }));
    if (selectedBarIdx >= nextLength) {
      onSelectBar(nextLength - 1, 0);
    }
  };

  const handleToggleRepeatSign = () => {
    if (!activeBar) return;
    onUpdateSong((prev) => {
      const nextBars = [...prev.bars];
      nextBars[selectedBarIdx] = { ...nextBars[selectedBarIdx], chords: ['%'] };
      return { ...prev, bars: nextBars };
    });
  };

  const handleCopyBar = () => {
    if (!activeBar) return;
    setCopiedBar({
      ...activeBar,
      chords: [...activeBar.chords],
      chordOffsets: activeBar.chordOffsets ? [...activeBar.chordOffsets] : undefined,
      rhythm: activeBar.rhythm ? activeBar.rhythm.map((ev) => ({ ...ev })) : undefined,
    });
    onShowToast(
      `Compasso #${selectedBarIdx + 1} copiado (Ctrl+C). Selecione o destino e pressione Ctrl+V.`
    );
  };

  const handlePasteBar = () => {
    if (!activeBar || !copiedBar) return;
    onUpdateSong((prev) => {
      const nextBars = [...prev.bars];
      const dest = nextBars[selectedBarIdx];
      nextBars[selectedBarIdx] = {
        ...dest,
        chords: [...copiedBar.chords],
        chordOffsets: copiedBar.chordOffsets ? [...copiedBar.chordOffsets] : undefined,
        rhythm: copiedBar.rhythm
          ? copiedBar.rhythm.map((ev) => ({ ...ev, id: createRhythmEventId() }))
          : undefined,
      };
      return { ...prev, bars: nextBars };
    });
    setSelectedRhythmEventIdx(null);
    setSelectedRhythmChordIdx(null);
    setNudgeTarget('chord');
    onSelectBar(selectedBarIdx, 0);
    onShowToast(`Compasso colado em #${selectedBarIdx + 1}!`);
  };

  const copyPasteHandlersRef = useRef({
    copy: handleCopyBar,
    paste: handlePasteBar,
    hasCopied: Boolean(copiedBar),
  });
  copyPasteHandlersRef.current = {
    copy: handleCopyBar,
    paste: handlePasteBar,
    hasCopied: Boolean(copiedBar),
  };

  const nudgeSelectedElement = (mode: 'delta' | 'set', value: number) => {
    const barIdx = selectedBarIdxRef.current;
    const subIdx = selectedChordSubIdxRef.current;
    const target = nudgeTargetRef.current;
    const evIdx = selectedRhythmEventIdxRef.current;
    const rChordIdx = selectedRhythmChordIdxRef.current;

    onUpdateSong((prev) => {
      const nextBars = [...prev.bars];
      const bar = nextBars[barIdx];
      if (!bar) return prev;

      if (target === 'rhythm-event' && evIdx !== null && bar.rhythm && bar.rhythm[evIdx]) {
        const nextRhythm = [...bar.rhythm];
        const cur = nextRhythm[evIdx].xOffset || 0;
        const nextVal = clampNudgeOffset(mode === 'set' ? value : cur + value);
        nextRhythm[evIdx] = {
          ...nextRhythm[evIdx],
          xOffset: nextVal === 0 ? undefined : nextVal,
        };
        nextBars[barIdx] = { ...bar, rhythm: nextRhythm };
        return { ...prev, bars: nextBars };
      }

      if (target === 'rhythm-chord' && rChordIdx !== null && bar.rhythm && bar.rhythm[rChordIdx]) {
        const nextRhythm = [...bar.rhythm];
        const cur = nextRhythm[rChordIdx].chordOffset || 0;
        const nextVal = clampNudgeOffset(mode === 'set' ? value : cur + value);
        nextRhythm[rChordIdx] = {
          ...nextRhythm[rChordIdx],
          chordOffset: nextVal === 0 ? undefined : nextVal,
        };
        nextBars[barIdx] = { ...bar, rhythm: nextRhythm };
        return { ...prev, bars: nextBars };
      }

      if (bar.rhythm && bar.rhythm.some((ev) => !ev.isRest && Boolean(ev.chord))) {
        const firstChordIdx = bar.rhythm.findIndex((ev) => !ev.isRest && Boolean(ev.chord));
        if (firstChordIdx >= 0) {
          const nextRhythm = [...bar.rhythm];
          const cur = nextRhythm[firstChordIdx].chordOffset || 0;
          const nextVal = clampNudgeOffset(mode === 'set' ? value : cur + value);
          nextRhythm[firstChordIdx] = {
            ...nextRhythm[firstChordIdx],
            chordOffset: nextVal === 0 ? undefined : nextVal,
          };
          nextBars[barIdx] = { ...bar, rhythm: nextRhythm };
          return { ...prev, bars: nextBars };
        }
      }

      const safeSub = Math.min(subIdx, Math.max(0, bar.chords.length - 1));
      const nextOffsets = bar.chords.map((_, idx) => bar.chordOffsets?.[idx] || 0);
      const cur = nextOffsets[safeSub] || 0;
      const nextVal = clampNudgeOffset(mode === 'set' ? value : cur + value);
      nextOffsets[safeSub] = nextVal;
      const hasNonZero = nextOffsets.some((v) => v !== 0);
      nextBars[barIdx] = {
        ...bar,
        chordOffsets: hasNonZero ? nextOffsets : undefined,
      };
      return { ...prev, bars: nextBars };
    });
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (window.innerWidth < 768) return;

      if (e.key === 'Escape' && stepRecPhaseRef.current !== 'idle') {
        e.preventDefault();
        stopStepRecord(false);
        onShowToast('Step Record encerrado.');
        return;
      }

      const activeEl = document.activeElement as HTMLElement | null;
      const isTextField =
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.tagName === 'SELECT' ||
          activeEl.isContentEditable);
      if (isTextField) return;

      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          nudgeSelectedElement('delta', e.shiftKey ? -NUDGE_STEP * 3 : -NUDGE_STEP);
          return;
        }
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          nudgeSelectedElement('delta', e.shiftKey ? NUDGE_STEP * 3 : NUDGE_STEP);
          return;
        }
        if (e.key === 'Home') {
          e.preventDefault();
          nudgeSelectedElement('set', NUDGE_HOME);
          return;
        }
        if (e.key === 'End') {
          e.preventDefault();
          nudgeSelectedElement('set', NUDGE_END);
          return;
        }
        if (e.key === '0') {
          e.preventDefault();
          nudgeSelectedElement('set', 0);
          return;
        }
      }

      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key !== 'c' && key !== 'v') return;

      const selectedText = window.getSelection()?.toString();
      if (key === 'c' && selectedText) return;

      if (key === 'c') {
        e.preventDefault();
        copyPasteHandlersRef.current.copy();
      } else if (key === 'v' && copyPasteHandlersRef.current.hasCopied) {
        e.preventDefault();
        copyPasteHandlersRef.current.paste();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleToggleStepRecord = async () => {
    if (stepRecPhase !== 'idle') {
      stopStepRecord(false);
      onShowToast('Step Record encerrado.');
      return;
    }

    if (isPlaying) {
      onPausePlayback();
    }

    if (!midiController.isSupported) {
      onShowToast('Web MIDI indisponível neste navegador. Use Chrome ou Edge.');
      return;
    }

    if (!midiController.isConnected) {
      const ok = await midiController.connect();
      if (!ok) {
        onShowToast('Não foi possível conectar ao controlador MIDI.');
        return;
      }
    }

    stopStepRecord(true);

    const parsedNum = parseInt((effectiveBarTimeSig || '4/4').split('/')[0], 10);
    const beats = isNaN(parsedNum) || parsedNum < 1 ? 4 : Math.min(12, parsedNum);
    const beatSec = 60 / (song.bpm || 80);

    setStepRecTotalBeats(beats);
    setStepRecPhase('count-in');
    setStepRecBeat(0);

    for (let b = 0; b < beats; b++) {
      const delaySec = b * beatSec;
      playMetronomeClick(b === 0, delaySec);
      if (b > 0) {
        const tid = window.setTimeout(() => {
          setStepRecBeat(b);
        }, Math.round(delaySec * 1000));
        stepRecTimersRef.current.push(tid);
      }
    }

    const armTid = window.setTimeout(() => {
      stepRecCaptureNotesRef.current.clear();
      stepRecWaitingReleaseRef.current = heldMidiNotesRef.current.size > 0;
      setStepRecBeat(-1);
      setStepRecPhase('listening');
    }, Math.round(beats * beatSec * 1000));
    stepRecTimersRef.current.push(armTid);
  };

  const handleSetChordCount = (targetCount: 1 | 2 | 3 | 4) => {
    if (!activeBar) return;
    const defaultFillers = ['G7', 'Dm7', 'C7M', 'Am7'];
    onUpdateSong((prev) => {
      const nextBars = [...prev.bars];
      const cur = nextBars[selectedBarIdx];
      let nextChords = [...cur.chords];
      if (targetCount < nextChords.length) {
        nextChords = nextChords.slice(0, targetCount);
      } else if (targetCount > nextChords.length) {
        while (nextChords.length < targetCount) {
          const candidate =
            defaultFillers.find(
              (f) => !nextChords.includes(transposeSymbol(f, -transposeOffset))
            ) || defaultFillers[nextChords.length % defaultFillers.length];
          nextChords.push(transposeSymbol(candidate, -transposeOffset));
        }
      }
      nextBars[selectedBarIdx] = { ...cur, chords: nextChords };
      return { ...prev, bars: nextBars };
    });
    onSelectBar(selectedBarIdx, Math.min(selectedChordSubIdx, targetCount - 1));
  };

  const handleToggleSection = (sec: string) => {
    if (!activeBar) return;
    onUpdateSong((prev) => {
      const nextBars = [...prev.bars];
      const cur = nextBars[selectedBarIdx];
      nextBars[selectedBarIdx] = {
        ...cur,
        section: cur.section === sec ? undefined : sec,
      };
      return { ...prev, bars: nextBars };
    });
  };

  const handleToggleBarline = (bl: 'start-repeat' | 'end-repeat') => {
    if (!activeBar) return;
    onUpdateSong((prev) => {
      const nextBars = [...prev.bars];
      const cur = nextBars[selectedBarIdx];
      if (bl === 'start-repeat') {
        nextBars[selectedBarIdx] = {
          ...cur,
          barlineLeft: cur.barlineLeft === '|:' ? '|' : '|:',
        };
      } else {
        nextBars[selectedBarIdx] = {
          ...cur,
          barlineRight: cur.barlineRight === ':|' ? '|' : ':|',
        };
      }
      return { ...prev, bars: nextBars };
    });
  };

  const handleToggleEnding = (ed: string) => {
    if (!activeBar) return;
    onUpdateSong((prev) => {
      const nextBars = [...prev.bars];
      const cur = nextBars[selectedBarIdx];
      nextBars[selectedBarIdx] = {
        ...cur,
        ending: cur.ending === ed ? undefined : ed,
      };
      return { ...prev, bars: nextBars };
    });
  };

  // Rhythm Editor Handlers
  const activeBarRhythm = activeBar?.rhythm || [];
  const barCapacityUnits = getBarCapacityUnits(effectiveBarTimeSig);
  const usedRhythmUnits = getRhythmTotalUnits(activeBarRhythm);
  const remainingRhythmUnits = Math.max(0, barCapacityUnits - usedRhythmUnits);

  const handleAddRhythmFigure = (figure: RhythmFigure, isRest: boolean) => {
    if (!activeBar) return;
    const candidateUnits = getEventUnits({ figure, dotted: insertDotted });
    if (usedRhythmUnits + candidateUnits > barCapacityUnits) {
      onShowToast(
        `Sem espaço suficiente no compasso (${formatUnitsAsBeats(remainingRhythmUnits, effectiveBarTimeSig)} ${getBeatUnitLabel(effectiveBarTimeSig)} restantes).`
      );
      return;
    }

    const hasAnyNonRest = activeBarRhythm.some((ev) => !ev.isRest);
    const startingChord = resolveBarChordSymbol(song.bars, selectedBarIdx, 0);
    const newEvent: RhythmEvent = {
      id: createRhythmEventId(),
      figure,
      isRest,
      dotted: insertDotted || undefined,
      tieToNext: !isRest && insertTie ? true : undefined,
      accent: !isRest && insertAccent ? true : undefined,
      chord: !isRest && !hasAnyNonRest && startingChord && startingChord !== '%' ? startingChord : undefined,
    };

    const nextRhythm = [...activeBarRhythm, newEvent];
    onUpdateSong((prev) => {
      const nextBars = [...prev.bars];
      const cur = nextBars[selectedBarIdx];
      nextBars[selectedBarIdx] = {
        ...cur,
        rhythm: nextRhythm,
        chords: deriveBarChordsFromRhythm(nextRhythm, cur.chords),
      };
      return { ...prev, bars: nextBars };
    });

    setSelectedRhythmEventIdx(nextRhythm.length - 1);
    setInsertDotted(false);
    setInsertTie(false);
    setInsertAccent(false);
  };

  const handleAssignChordToRhythmNote = (noteIdx: number, rawChordInput: string | null) => {
    if (!activeBar || !activeBar.rhythm || !activeBar.rhythm[noteIdx]) return;
    const ev = activeBar.rhythm[noteIdx];
    if (ev.isRest) return;

    const cleanChord =
      rawChordInput && rawChordInput.trim()
        ? transposeSymbol(rawChordInput.trim(), -transposeOffset)
        : undefined;

    onUpdateSong((prev) => {
      const nextBars = [...prev.bars];
      const cur = nextBars[selectedBarIdx];
      const nextRhythm = [...(cur.rhythm || [])];

      // Ensure first non-rest note keeps the starting bar chord if assigning a chord to a later note
      if (cleanChord) {
        const firstNonRestIdx = nextRhythm.findIndex((item) => !item.isRest);
        if (
          firstNonRestIdx >= 0 &&
          firstNonRestIdx < noteIdx &&
          !nextRhythm[firstNonRestIdx].chord
        ) {
          const fallbackStart = cur.chords[0] && cur.chords[0] !== '%' ? cur.chords[0] : 'C7M';
          nextRhythm[firstNonRestIdx] = {
            ...nextRhythm[firstNonRestIdx],
            chord: fallbackStart,
          };
        }
      }

      nextRhythm[noteIdx] = {
        ...nextRhythm[noteIdx],
        chord: cleanChord,
      };

      nextBars[selectedBarIdx] = {
        ...cur,
        rhythm: nextRhythm,
        chords: deriveBarChordsFromRhythm(nextRhythm, cur.chords),
      };
      return { ...prev, bars: nextBars };
    });
  };

  const handleToggleSelectedRhythmProp = (prop: 'dotted' | 'tieToNext' | 'accent') => {
    if (selectedRhythmEventIdx === null || !activeBar?.rhythm?.[selectedRhythmEventIdx]) return;
    const target = activeBar.rhythm[selectedRhythmEventIdx];
    if (prop !== 'dotted' && target.isRest) return;

    if (prop === 'dotted') {
      const nextDotted = !target.dotted;
      const diff = getEventUnits({ figure: target.figure, dotted: nextDotted }) - getEventUnits(target);
      if (usedRhythmUnits + diff > barCapacityUnits) {
        onShowToast('Adicionar ponto ultrapassa a duração do compasso.');
        return;
      }
    }

    onUpdateSong((prev) => {
      const nextBars = [...prev.bars];
      const cur = nextBars[selectedBarIdx];
      const nextRhythm = [...(cur.rhythm || [])];
      const item = nextRhythm[selectedRhythmEventIdx];
      if (!item) return prev;
      nextRhythm[selectedRhythmEventIdx] = {
        ...item,
        [prop]: !item[prop] || undefined,
      };
      nextBars[selectedBarIdx] = { ...cur, rhythm: nextRhythm };
      return { ...prev, bars: nextBars };
    });
  };

  const handleRemoveRhythmEvent = (idxToRemove: number) => {
    if (!activeBar?.rhythm) return;
    const nextRhythm = activeBar.rhythm.filter((_, idx) => idx !== idxToRemove);
    onUpdateSong((prev) => {
      const nextBars = [...prev.bars];
      const cur = nextBars[selectedBarIdx];
      nextBars[selectedBarIdx] = {
        ...cur,
        rhythm: nextRhythm.length > 0 ? nextRhythm : undefined,
        chords: nextRhythm.length > 0 ? deriveBarChordsFromRhythm(nextRhythm, cur.chords) : cur.chords,
      };
      return { ...prev, bars: nextBars };
    });
    if (nextRhythm.length === 0) {
      setSelectedRhythmEventIdx(null);
    } else {
      setSelectedRhythmEventIdx(Math.min(idxToRemove, nextRhythm.length - 1));
    }
  };

  const handleFillRests = () => {
    if (!activeBar || remainingRhythmUnits < 2) return;
    const addedRests = createFillRests(remainingRhythmUnits);
    if (addedRests.length === 0) return;
    const nextRhythm = [...activeBarRhythm, ...addedRests];
    onUpdateSong((prev) => {
      const nextBars = [...prev.bars];
      const cur = nextBars[selectedBarIdx];
      nextBars[selectedBarIdx] = { ...cur, rhythm: nextRhythm };
      return { ...prev, bars: nextBars };
    });
  };

  const handleClearRhythm = () => {
    if (!activeBar) return;
    onUpdateSong((prev) => {
      const nextBars = [...prev.bars];
      const cur = nextBars[selectedBarIdx];
      nextBars[selectedBarIdx] = { ...cur, rhythm: undefined };
      return { ...prev, bars: nextBars };
    });
    setSelectedRhythmEventIdx(null);
  };

  const handlePianoKeyClick = (midi: number) => {
    if (activeTab === 'custom') {
      setCustomBuilderNotes((prev) => {
        const exists = prev.includes(midi);
        const next = exists ? prev.filter((n) => n !== midi) : [...prev, midi];
        return next.sort((a, b) => a - b);
      });
    }
  };

  const handleSaveCustomChord = () => {
    const sym = customSymbol.trim();
    const desc = customDesc.trim() || 'Acorde personalizado';
    if (!sym || customBuilderNotes.length === 0) {
      onShowToast('Informe o símbolo e selecione teclas no piano.');
      return;
    }
    const sorted = [...customBuilderNotes].sort((a, b) => a - b);
    const newChord: CustomChord = {
      symbol: sym,
      name: desc,
      notes: sorted,
      degrees: sorted.map((_, i) => (i === 0 ? '1' : `${i + 1}`)),
      root: customRoot,
      category: customCategory,
      isCustom: true,
    };
    onAddCustomChord(newChord);
    customMetaLockedRef.current = { root: false, category: false };
    setUserDictRoot(customRoot);
    setUserDictCategory(customCategory);
    setUserDictSearchQuery('');
    setActiveTab('user-dictionary');
    setInspectedChordOverride(sym);
    onShowToast(
      `Acorde ${sym} salvo em Dicionário user (${customCategory} · ${DISPLAY_NOTE_NAMES[customRoot] || customRoot})!`
    );
  };

  const handleEditCustomChord = (chord: CustomChord) => {
    const meta = resolveCustomChordMeta(chord);
    customMetaLockedRef.current = { root: true, category: true };
    setCustomSymbol(chord.symbol);
    setCustomDesc(chord.name);
    setCustomRoot(meta.root);
    setCustomCategory(meta.category);
    setCustomBuilderNotes([...chord.notes].sort((a, b) => a - b));
    setActiveTab('custom');
  };

  // Standard Dictionary items
  const dictionaryItems = useMemo(() => {
    const items: { symbol: string; name: string; cat: string }[] = [];
    CHORD_QUALITIES.forEach((q) => {
      if (dictCategory !== 'Todos' && q.cat !== dictCategory) return;
      items.push({
        symbol: dictRoot + q.suffix,
        name: q.name,
        cat: q.cat,
      });
    });
    if (dictSearchQuery.trim()) {
      const q = dictSearchQuery.trim().toLowerCase();
      return items.filter(
        (it) => it.symbol.toLowerCase().includes(q) || it.name.toLowerCase().includes(q)
      );
    }
    return items;
  }, [dictCategory, dictRoot, dictSearchQuery]);

  const dictCategories = [
    'Todos',
    'Maiores',
    'Menores',
    'Dominantes',
    'Alterados',
    'Diminutos',
  ];

  // User Dictionary (saved custom chords grouped/filtered by root & category)
  const enrichedCustomChords = useMemo(
    () =>
      customChords.map((chord) => {
        const meta = resolveCustomChordMeta(chord);
        return {
          ...chord,
          resolvedRoot: meta.root,
          resolvedCategory: meta.category,
        };
      }),
    [customChords]
  );

  const userDictRootCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    enrichedCustomChords.forEach((item) => {
      if (userDictCategory !== 'Todas' && item.resolvedCategory !== userDictCategory) return;
      counts[item.resolvedRoot] = (counts[item.resolvedRoot] || 0) + 1;
    });
    return counts;
  }, [enrichedCustomChords, userDictCategory]);

  const userDictCategoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    enrichedCustomChords.forEach((item) => {
      if (userDictRoot !== 'Todas' && item.resolvedRoot !== userDictRoot) return;
      counts[item.resolvedCategory] = (counts[item.resolvedCategory] || 0) + 1;
    });
    return counts;
  }, [enrichedCustomChords, userDictRoot]);

  const userDictionaryItems = useMemo(() => {
    const q = userDictSearchQuery.trim().toLowerCase();
    return enrichedCustomChords.filter((item) => {
      if (userDictRoot !== 'Todas' && item.resolvedRoot !== userDictRoot) return false;
      if (userDictCategory !== 'Todas' && item.resolvedCategory !== userDictCategory) return false;
      if (q) {
        const hay = `${item.symbol} ${item.name} ${item.resolvedCategory} ${
          DISPLAY_NOTE_NAMES[item.resolvedRoot] || item.resolvedRoot
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [enrichedCustomChords, userDictRoot, userDictCategory, userDictSearchQuery]);

  return (
    <main className="hidden md:grid flex-1 max-w-7xl w-full mx-auto p-gutter-lg pb-24 grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
      {/* LEFT COLUMN (7/12 ~58%): Practice Transport + Real Book Bar-Grid Editor */}
      <section className="lg:col-span-7 flex flex-col gap-gutter-md" aria-label="Editor de Cifra">
        {/* Practice / Continuous Playback & Metronome Bar */}
        <div
          className="p-gutter-md rounded-md bg-light-surface-container-lowest border border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-md"
          role="region"
          aria-label="Modo de Prática e Metrônomo"
        >
          <div className="flex items-center gap-gutter-sm">
            <button
              id="practice-play-btn"
              type="button"
              onClick={onTogglePlay}
              title="Reproduzir / Parar (Barra de espaço)"
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg transition-colors duration-state-change hover:bg-light-primary-container whitespace-nowrap shrink-0"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                {isPlaying ? 'pause' : 'play_arrow'}
              </span>
              <span>{isPlaying ? 'Pausar' : 'Praticar'}</span>
            </button>

            <button
              id="practice-stop-btn"
              type="button"
              onClick={onStop}
              aria-label="Parar e voltar ao início"
              className="inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">stop</span>
            </button>

            {/* Visual Beat Metronome */}
            <div className="flex items-center gap-gutter-xs pl-gutter-sm border-l border-light-outline-variant">
              <span
                className={`font-label text-label-sm mr-1 ${
                  isPlaying && isCountingIn
                    ? 'text-light-secondary font-medium'
                    : 'text-light-on-surface-variant'
                }`}
              >
                {isPlaying && isCountingIn ? 'Contagem' : 'Pulso'}
              </span>
              <div className="flex items-center gap-gutter-xs" aria-label="Indicador de tempos do compasso">
                {Array.from({ length: beatsPerBar }).map((_, i) => {
                  const isCountBeat = isPlaying && isCountingIn && countInBeat === i;
                  const isCurrent = isPlaying && !isCountingIn && currentBeat === i;
                  return (
                    <span
                      key={i}
                      className={`inline-flex items-center justify-center w-6 h-6 rounded-full font-mono text-mono-sm tabular-nums transition-colors duration-state-change ${
                        isCountBeat
                          ? 'bg-light-secondary text-light-on-secondary'
                          : isCurrent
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
            </div>
          </div>

          {/* Practice Options */}
          <div className="flex flex-wrap items-center gap-gutter-xs">
            <button
              type="button"
              onClick={onToggleMetronome}
              aria-pressed={metronomeEnabled}
              className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm border transition-colors duration-state-change whitespace-nowrap shrink-0 ${
                metronomeEnabled
                  ? 'bg-light-primary text-light-on-primary border-light-primary'
                  : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant hover:bg-light-surface-container'
              }`}
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">timer</span>
              <span>Metrônomo</span>
            </button>

            <button
              type="button"
              onClick={onToggleAccomp}
              aria-pressed={accompEnabled}
              className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm border transition-colors duration-state-change whitespace-nowrap shrink-0 ${
                accompEnabled
                  ? 'bg-light-primary text-light-on-primary border-light-primary'
                  : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant hover:bg-light-surface-container'
              }`}
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">piano</span>
              <span>Acompanhamento</span>
            </button>

            <button
              type="button"
              onClick={onToggleLoop}
              aria-pressed={loopEnabled}
              className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm border transition-colors duration-state-change whitespace-nowrap shrink-0 ${
                loopEnabled
                  ? 'bg-light-primary text-light-on-primary border-light-primary'
                  : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant hover:bg-light-surface-container'
              }`}
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">repeat</span>
              <span>Repetir</span>
            </button>
          </div>
        </div>

        {/* Palette-Assisted Bar Builder Toolbar */}
        <div className="p-gutter-md rounded-md bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-gutter-sm">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <span className="font-label text-label-sm text-light-on-surface-variant">Compasso ativo:</span>
              <span
                id="active-bar-label"
                className="font-mono text-mono-sm px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container text-light-on-surface tabular-nums"
              >
                {activeBarLabel}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-gutter-xs">
              <button
                type="button"
                onClick={handleInsertBar}
                className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-label text-label-sm hover:bg-light-surface-container"
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">add</span>
                <span>Compasso</span>
              </button>
              <button
                type="button"
                onClick={handleToggleRepeatSign}
                title="Inserir sinal de repetição %"
                className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-mono text-mono-sm hover:bg-light-surface-container"
              >
                <span>%</span>
              </button>
              <select
                aria-label="Quantidade de acordes no compasso"
                title="Quantidade de acordes no compasso (1 a 4)"
                value={Math.min(4, Math.max(1, activeBar?.chords.length || 1))}
                onChange={(e) =>
                  handleSetChordCount(Number(e.target.value) as 1 | 2 | 3 | 4)
                }
                className="rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-label text-label-sm py-gutter-xs pl-gutter-sm pr-gutter-lg focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary cursor-pointer"
              >
                <option value={1}>1 acorde</option>
                <option value={2}>2 acordes</option>
                <option value={3}>3 acordes</option>
                <option value={4}>4 acordes</option>
              </select>
              <button
                type="button"
                onClick={() => setRhythmEditorOpen((v) => !v)}
                aria-expanded={rhythmEditorOpen}
                title="Abrir ou fechar ferramenta de divisão rítmica (contratempos e pausas)"
                className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded border font-label text-label-sm transition-colors duration-state-change whitespace-nowrap shrink-0 ${
                  rhythmEditorOpen || activeBarRhythm.length > 0
                    ? 'bg-light-primary text-light-on-primary border-light-primary'
                    : 'bg-light-surface-container-low border-light-outline-variant text-light-on-surface hover:bg-light-surface-container'
                }`}
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">music_note</span>
                <span>Divisão rítmica</span>
              </button>
              <button
                type="button"
                onClick={handleCopyBar}
                title="Copiar compasso selecionado (Ctrl+C)"
                aria-label="Copiar compasso selecionado"
                className="inline-flex items-center justify-center w-7 h-7 rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface hover:text-light-primary hover:bg-light-surface-container"
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">content_copy</span>
              </button>
              <button
                type="button"
                onClick={handlePasteBar}
                disabled={!copiedBar}
                title="Colar no compasso selecionado (Ctrl+V)"
                aria-label="Colar no compasso selecionado"
                className={`inline-flex items-center justify-center w-7 h-7 rounded border transition-colors ${
                  copiedBar
                    ? 'bg-light-surface-container-low border-light-outline-variant text-light-primary hover:bg-light-surface-container'
                    : 'bg-light-surface-container-low border-light-outline-variant text-light-on-surface-variant opacity-40 pointer-events-none'
                }`}
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">content_paste</span>
              </button>
              <button
                type="button"
                onClick={handleDeleteBar}
                title="Remover compasso selecionado"
                aria-label="Remover compasso selecionado"
                className="inline-flex items-center justify-center w-7 h-7 rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant hover:text-light-error hover:bg-light-surface-container"
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">delete</span>
              </button>
            </div>
          </div>

          {/* Inline Chord & Notation Controls */}
          <div className="flex flex-wrap items-center gap-gutter-sm pt-gutter-xs border-t border-light-outline-variant">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleApplyBarChord();
              }}
              className="flex items-center gap-gutter-xs flex-1 min-w-48"
            >
              <label htmlFor="bar-chord-input" className="sr-only">Acorde do compasso selecionado</label>
              <input
                ref={barChordInputRef}
                id="bar-chord-input"
                type="text"
                value={barChordInput}
                onChange={(e) => setBarChordInput(e.target.value)}
                placeholder="Ex: C7M ou F#ø7 B7♭9"
                className="w-full px-gutter-sm py-gutter-xs rounded bg-light-surface-container-low border border-light-outline-variant font-title text-title-md text-light-on-surface focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
              />
              <button
                id="apply-bar-chord-btn"
                type="submit"
                className="px-gutter-md py-gutter-xs rounded bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container whitespace-nowrap shrink-0"
              >
                Aplicar
              </button>
            </form>

            {/* Section & Barline Quick Chips */}
            <div className="flex flex-wrap items-center gap-gutter-xs" role="group" aria-label="Marcadores de seção e barras">
              {['Intro', 'A', 'B'].map((sec) => {
                const isActive = activeBar?.section === sec;
                return (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => handleToggleSection(sec)}
                    className={`px-gutter-sm py-gutter-xs rounded-sm font-label text-label-sm transition-colors ${
                      isActive
                        ? 'bg-light-on-surface text-light-surface-container-lowest'
                        : 'bg-light-surface-container text-light-on-surface hover:bg-light-surface-container-high'
                    }`}
                  >
                    {sec}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => handleToggleBarline('start-repeat')}
                title="Início de ritornelo"
                className={`px-gutter-sm py-gutter-xs rounded-sm font-mono text-mono-sm transition-colors ${
                  activeBar?.barlineLeft === '|:'
                    ? 'bg-light-primary text-light-on-primary'
                    : 'bg-light-surface-container text-light-on-surface hover:bg-light-surface-container-high'
                }`}
              >
                |:
              </button>
              <button
                type="button"
                onClick={() => handleToggleBarline('end-repeat')}
                title="Fim de ritornelo"
                className={`px-gutter-sm py-gutter-xs rounded-sm font-mono text-mono-sm transition-colors ${
                  activeBar?.barlineRight === ':|'
                    ? 'bg-light-primary text-light-on-primary'
                    : 'bg-light-surface-container text-light-on-surface hover:bg-light-surface-container-high'
                }`}
              >
                :|
              </button>
              {['1.', '2.'].map((ed) => {
                const isActive = activeBar?.ending === ed;
                return (
                  <button
                    key={ed}
                    type="button"
                    onClick={() => handleToggleEnding(ed)}
                    title={`Casa ${ed.replace('.', '')}`}
                    className={`px-gutter-sm py-gutter-xs rounded-sm font-mono text-mono-sm transition-colors ${
                      isActive
                        ? 'bg-light-secondary text-light-on-secondary'
                        : 'bg-light-surface-container text-light-on-surface hover:bg-light-surface-container-high'
                    }`}
                  >
                    {ed}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Horizontal Element Nudge Bar (Arrows, Home, End, 0) */}
          {activeBar && (() => {
            const hasRhythmWithExplicitChords = Boolean(
              activeBar.rhythm?.some((ev) => !ev.isRest && Boolean(ev.chord))
            );
            let targetLabel = '';
            let currentOffset = 0;

            if (
              nudgeTarget === 'rhythm-event' &&
              selectedRhythmEventIdx !== null &&
              activeBar.rhythm?.[selectedRhythmEventIdx]
            ) {
              const ev = activeBar.rhythm[selectedRhythmEventIdx];
              targetLabel = `${ev.isRest ? 'Pausa' : 'Figura'} #${selectedRhythmEventIdx + 1}`;
              currentOffset = ev.xOffset || 0;
            } else if (
              nudgeTarget === 'rhythm-chord' &&
              selectedRhythmChordIdx !== null &&
              activeBar.rhythm?.[selectedRhythmChordIdx]?.chord
            ) {
              const sym = transposeSymbol(
                activeBar.rhythm[selectedRhythmChordIdx].chord!,
                transposeOffset
              );
              targetLabel = `Cifra ${sym}`;
              currentOffset = activeBar.rhythm[selectedRhythmChordIdx].chordOffset || 0;
            } else if (hasRhythmWithExplicitChords && activeBar.rhythm) {
              const firstChordIdx = activeBar.rhythm.findIndex((ev) => !ev.isRest && Boolean(ev.chord));
              if (firstChordIdx >= 0) {
                const sym = transposeSymbol(activeBar.rhythm[firstChordIdx].chord!, transposeOffset);
                targetLabel = `Cifra ${sym}`;
                currentOffset = activeBar.rhythm[firstChordIdx].chordOffset || 0;
              } else {
                const safeSub = Math.min(selectedChordSubIdx, Math.max(0, activeBar.chords.length - 1));
                targetLabel = `Cifra ${transposeSymbol(activeBar.chords[safeSub] || '', transposeOffset)}`;
                currentOffset = activeBar.chordOffsets?.[safeSub] || 0;
              }
            } else {
              const safeSub = Math.min(selectedChordSubIdx, Math.max(0, activeBar.chords.length - 1));
              targetLabel = `Cifra ${transposeSymbol(activeBar.chords[safeSub] || '', transposeOffset)}`;
              currentOffset = activeBar.chordOffsets?.[safeSub] || 0;
            }

            return (
              <div className="pt-gutter-xs border-t border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-xs text-light-on-surface-variant">
                <div className="flex items-center gap-gutter-xs min-w-0">
                  <span className="material-symbols-outlined text-body-md text-light-primary" aria-hidden="true">
                    open_with
                  </span>
                  <span className="font-label text-label-sm text-light-on-surface truncate">
                    Posição ({targetLabel}):
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded-sm font-mono text-mono-sm tabular-nums ${
                      currentOffset !== 0
                        ? 'bg-light-primary/15 text-light-primary font-semibold'
                        : 'bg-light-surface-container text-light-on-surface-variant'
                    }`}
                  >
                    {currentOffset > 0 ? `+${currentOffset}px` : `${currentOffset}px`}
                  </span>
                  <span className="hidden xl:inline font-body text-body-sm text-light-on-surface-variant ml-1">
                    Clique na cifra ou figura e use ← →, Home, End ou 0
                  </span>
                </div>

                <div className="flex items-center gap-1 shrink-0" role="group" aria-label="Mover elemento selecionado no compasso">
                  <button
                    type="button"
                    onClick={() => nudgeSelectedElement('set', NUDGE_HOME)}
                    title="Mover para a esquerda (Home)"
                    aria-label="Mover para o início do compasso (Home)"
                    className="px-1.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface hover:bg-light-surface-container hover:border-light-primary"
                  >
                    Home
                  </button>
                  <button
                    type="button"
                    onClick={() => nudgeSelectedElement('delta', -NUDGE_STEP)}
                    title="Mover para a esquerda (Seta Esquerda)"
                    aria-label="Mover para a esquerda"
                    className="inline-flex items-center justify-center w-6 h-6 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container hover:border-light-primary"
                  >
                    <span className="material-symbols-outlined text-body-md" aria-hidden="true">chevron_left</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => nudgeSelectedElement('set', 0)}
                    disabled={currentOffset === 0}
                    title="Centralizar / resetar posição (tecla 0)"
                    aria-label="Resetar posição horizontal"
                    className="px-1.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface hover:bg-light-surface-container hover:border-light-primary disabled:opacity-40 disabled:pointer-events-none"
                  >
                    0
                  </button>
                  <button
                    type="button"
                    onClick={() => nudgeSelectedElement('delta', NUDGE_STEP)}
                    title="Mover para a direita (Seta Direita)"
                    aria-label="Mover para a direita"
                    className="inline-flex items-center justify-center w-6 h-6 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container hover:border-light-primary"
                  >
                    <span className="material-symbols-outlined text-body-md" aria-hidden="true">chevron_right</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => nudgeSelectedElement('set', NUDGE_END)}
                    title="Mover para a direita (End)"
                    aria-label="Mover para o fim do compasso (End)"
                    className="px-1.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface hover:bg-light-surface-container hover:border-light-primary"
                  >
                    End
                  </button>
                </div>
              </div>
            );
          })()}

          {/* Step Record Compasso Live Status Strip */}
          {stepRecPhase !== 'idle' && (
            <div
              role="status"
              aria-live="polite"
              className="pt-gutter-sm border-t border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm"
            >
              <div className="flex flex-wrap items-center gap-gutter-sm min-w-0">
                <span className="inline-flex items-center gap-1.5 px-gutter-sm py-0.5 rounded-full bg-light-secondary text-light-on-secondary font-label text-label-sm shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-light-on-secondary animate-pulse" aria-hidden="true" />
                  <span>Step Record</span>
                </span>

                {stepRecPhase === 'count-in' ? (
                  <div className="flex items-center gap-gutter-sm">
                    <span className="font-body text-body-sm text-light-on-surface">
                      Contagem para o compasso #{selectedBarIdx + 1}:
                    </span>
                    <div className="flex items-center gap-1" aria-label="Contagem do metrônomo">
                      {Array.from({ length: stepRecTotalBeats }).map((_, i) => (
                        <span
                          key={i}
                          className={`inline-flex items-center justify-center w-5 h-5 rounded-full font-mono text-mono-sm tabular-nums ${
                            stepRecBeat === i
                              ? 'bg-light-secondary text-light-on-secondary font-bold'
                              : i < stepRecBeat
                              ? 'bg-light-secondary/20 text-light-secondary'
                              : 'bg-light-surface-container text-light-on-surface-variant'
                          }`}
                        >
                          {i + 1}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-gutter-xs min-w-0">
                    <span className="font-body text-body-sm text-light-on-surface">
                      Compasso #{selectedBarIdx + 1}
                      {activeBar && activeBar.chords.length > 1
                        ? ` (acorde ${selectedChordSubIdx + 1}/${activeBar.chords.length})`
                        : ''}
                      {' — '}
                      {midiController.devices.length === 0
                        ? 'conecte um teclado USB MIDI e toque o acorde'
                        : 'toque o acorde no controlador MIDI'}
                    </span>
                    {stepRecLiveNotes.length > 0 && (
                      <span className="px-gutter-sm py-0.5 rounded-sm bg-light-surface-container font-mono text-mono-sm text-light-on-surface tabular-nums">
                        {stepRecLiveNotes.map((n) => midiToName(n)).join(' · ')}
                        {stepRecPreviewChord ? ` → ${stepRecPreviewChord}` : ''}
                      </span>
                    )}
                    {stepRecLastRecorded && stepRecLiveNotes.length === 0 && (
                      <span className="px-gutter-sm py-0.5 rounded-sm bg-light-primary/10 text-light-primary font-label text-label-sm">
                        Último: {stepRecLastRecorded}
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-gutter-xs shrink-0">
                {midiController.devices.length > 1 && (
                  <select
                    aria-label="Controlador MIDI para Step Record"
                    value={midiController.selectedDeviceId}
                    onChange={(e) => midiController.setSelectedDeviceId(e.target.value)}
                    className="rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-label text-label-sm py-0.5 pl-gutter-xs pr-gutter-md focus:border-light-primary focus:outline-none"
                  >
                    <option value="all">Todos ({midiController.devices.length})</option>
                    {midiController.devices.map((dev) => (
                      <option key={dev.id} value={dev.id}>
                        {dev.name}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={() => setStepRecAutoAdvance((v) => !v)}
                  aria-pressed={stepRecAutoAdvance}
                  title="Avançar automaticamente para o próximo acorde/compasso após gravar"
                  className={`px-gutter-sm py-0.5 rounded-full border font-label text-label-sm transition-colors ${
                    stepRecAutoAdvance
                      ? 'bg-light-primary text-light-on-primary border-light-primary'
                      : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant hover:bg-light-surface-container'
                  }`}
                >
                  Avançar compasso
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopStepRecord(false);
                    onShowToast('Step Record encerrado.');
                  }}
                  className="px-gutter-sm py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm text-light-on-surface hover:bg-light-surface-container"
                >
                  Parar (Esc)
                </button>
              </div>
            </div>
          )}

          {/* Interactive Single-Line Rhythm & Rest Library */}
          {rhythmEditorOpen && activeBar && (
            <div className="pt-gutter-sm border-t border-light-outline-variant flex flex-col gap-gutter-sm">
              <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
                <div className="flex items-center gap-gutter-sm">
                  <span className="font-label text-label-sm text-light-on-surface font-semibold">
                    Pauta rítmica · Compasso #{selectedBarIdx + 1}
                  </span>
                  <span
                    className={`font-mono text-mono-sm tabular-nums ${
                      usedRhythmUnits === barCapacityUnits
                        ? 'text-light-primary font-semibold'
                        : 'text-light-on-surface-variant'
                    }`}
                  >
                    {formatUnitsAsBeats(usedRhythmUnits, effectiveBarTimeSig)} /{' '}
                    {formatUnitsAsBeats(barCapacityUnits, effectiveBarTimeSig)}{' '}
                    {getBeatUnitLabel(effectiveBarTimeSig)}
                  </span>
                </div>

                <div className="flex items-center gap-gutter-xs">
                  {remainingRhythmUnits >= 2 && (
                    <button
                      type="button"
                      onClick={handleFillRests}
                      className="px-gutter-sm py-1 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm text-light-on-surface hover:bg-light-surface-container"
                    >
                      Completar pausas
                    </button>
                  )}
                  {activeBarRhythm.length > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleRemoveRhythmEvent(activeBarRhythm.length - 1)}
                        className="px-gutter-sm py-1 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm text-light-on-surface hover:bg-light-surface-container"
                      >
                        Desfazer
                      </button>
                      <button
                        type="button"
                        onClick={handleClearRhythm}
                        className="px-gutter-sm py-1 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm text-light-secondary hover:bg-light-surface-container"
                      >
                        Limpar
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Clickable 1-line staff preview */}
              <div className="px-gutter-sm py-gutter-xs rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface">
                <RhythmStaff
                  bars={song.bars}
                  barIdx={selectedBarIdx}
                  timeSig={effectiveBarTimeSig}
                  transposeOffset={transposeOffset}
                  selectedEventIdx={nudgeTarget === 'rhythm-event' ? selectedRhythmEventIdx : null}
                  selectedChordEventIdx={nudgeTarget === 'rhythm-chord' ? selectedRhythmChordIdx : null}
                  playingEventIdx={isPlaying && !isCountingIn ? activeRhythmEventIdx : null}
                  interactive
                  showChordLabelsAbove
                  onSelectEvent={(evIdx) => {
                    setSelectedRhythmEventIdx(evIdx);
                    setSelectedRhythmChordIdx(null);
                    setNudgeTarget('rhythm-event');
                  }}
                  onSelectChord={(evIdx) => {
                    setSelectedRhythmChordIdx(evIdx);
                    setSelectedRhythmEventIdx(null);
                    setNudgeTarget('rhythm-chord');
                  }}
                />
              </div>

              {/* Selected Rhythm Note Controls (Chord Picker + Articulations) */}
              {selectedRhythmItem && (
                <div className="px-gutter-sm py-gutter-xs rounded bg-light-surface-container border border-light-outline-variant flex flex-col gap-gutter-xs">
                  <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
                    <span className="font-label text-label-sm text-light-on-surface">
                      {selectedRhythmItem.event.isRest
                        ? `Pausa #${selectedRhythmItem.index + 1} selecionada`
                        : `Nota #${selectedRhythmItem.index + 1} selecionada`}
                    </span>

                    <div className="flex flex-wrap items-center gap-gutter-xs">
                      <button
                        type="button"
                        onClick={() => handleToggleSelectedRhythmProp('dotted')}
                        aria-pressed={Boolean(selectedRhythmItem.event.dotted)}
                        className={`px-gutter-sm py-0.5 rounded-sm font-mono text-mono-sm border transition-colors ${
                          selectedRhythmItem.event.dotted
                            ? 'bg-light-primary text-light-on-primary border-light-primary'
                            : 'bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant'
                        }`}
                      >
                        Ponto (.)
                      </button>
                      {!selectedRhythmItem.event.isRest && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleToggleSelectedRhythmProp('tieToNext')}
                            aria-pressed={Boolean(selectedRhythmItem.event.tieToNext)}
                            className={`px-gutter-sm py-0.5 rounded-sm font-label text-label-sm border transition-colors ${
                              selectedRhythmItem.event.tieToNext
                                ? 'bg-light-primary text-light-on-primary border-light-primary'
                                : 'bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant'
                            }`}
                          >
                            Ligadura
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleSelectedRhythmProp('accent')}
                            aria-pressed={Boolean(selectedRhythmItem.event.accent)}
                            className={`px-gutter-sm py-0.5 rounded-sm font-mono text-mono-sm border transition-colors ${
                              selectedRhythmItem.event.accent
                                ? 'bg-light-secondary text-light-on-secondary border-light-secondary'
                                : 'bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant'
                            }`}
                          >
                            &gt; Acento
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRemoveRhythmEvent(selectedRhythmItem.index)}
                        className="px-gutter-sm py-0.5 rounded-sm bg-light-surface-container-lowest border border-light-outline-variant font-label text-label-sm text-light-error hover:bg-light-surface-container-low"
                      >
                        Remover
                      </button>
                    </div>
                  </div>

                  {!selectedRhythmItem.event.isRest && (
                    <div className="flex flex-wrap items-center gap-gutter-xs pt-1 border-t border-light-outline-variant">
                      <span className="font-label text-label-sm text-light-on-surface-variant">
                        Acorde nesta nota:
                      </span>
                      {activeBar.chords
                        .filter((c) => c && c !== '%')
                        .map((c, cIdx) => {
                          const disp = transposeSymbol(c, transposeOffset);
                          const isCurrent = selectedRhythmItem.event.chord === c;
                          return (
                            <button
                              key={`${c}-${cIdx}`}
                              type="button"
                              onClick={() => handleAssignChordToRhythmNote(selectedRhythmItem.index, disp)}
                              className={`px-gutter-sm py-0.5 rounded-sm font-title text-body-sm border transition-colors ${
                                isCurrent
                                  ? 'bg-light-primary text-light-on-primary border-light-primary'
                                  : 'bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant hover:border-light-primary'
                              }`}
                            >
                              {disp}
                            </button>
                          );
                        })}
                      <button
                        type="button"
                        onClick={() => handleAssignChordToRhythmNote(selectedRhythmItem.index, null)}
                        title="Continuar com o acorde anterior sem repetir cifra acima da nota"
                        className={`px-gutter-sm py-0.5 rounded-sm font-label text-label-sm border transition-colors ${
                          !selectedRhythmItem.event.chord
                            ? 'bg-light-on-surface text-light-surface-container-lowest border-light-on-surface'
                            : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:text-light-on-surface'
                        }`}
                      >
                        Manter anterior
                      </button>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleAssignChordToRhythmNote(selectedRhythmItem.index, rhythmNoteChordInput);
                        }}
                        className="flex items-center gap-1 ml-auto"
                      >
                        <input
                          type="text"
                          value={rhythmNoteChordInput}
                          onChange={(e) => setRhythmNoteChordInput(e.target.value)}
                          placeholder="Outro acorde (ex: G7)"
                          aria-label="Acorde para a nota selecionada"
                          className="w-28 px-gutter-xs py-0.5 rounded-sm bg-light-surface-container-lowest border border-light-outline-variant font-title text-body-sm text-light-on-surface focus:border-light-primary focus:outline-none"
                        />
                        <button
                          type="submit"
                          className="px-gutter-sm py-0.5 rounded-sm bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container whitespace-nowrap shrink-0"
                        >
                          Definir
                        </button>
                      </form>
                    </div>
                  )}
                </div>
              )}

              {/* Library of Figures (Slash) & Rests */}
              <div className="flex flex-col gap-gutter-xs">
                <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Biblioteca de figuras e pausas (clique para adicionar ao compasso)
                  </span>
                  <div className="flex items-center gap-gutter-xs">
                    <button
                      type="button"
                      onClick={() => setInsertDotted((v) => !v)}
                      aria-pressed={insertDotted}
                      title="Próxima figura com ponto de aumento"
                      className={`px-gutter-sm py-0.5 rounded-sm font-mono text-mono-sm border transition-colors ${
                        insertDotted
                          ? 'bg-light-primary text-light-on-primary border-light-primary'
                          : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant'
                      }`}
                    >
                      Ponto (.)
                    </button>
                    <button
                      type="button"
                      onClick={() => setInsertTie((v) => !v)}
                      aria-pressed={insertTie}
                      title="Ligar próxima nota à seguinte"
                      className={`px-gutter-sm py-0.5 rounded-sm font-label text-label-sm border transition-colors ${
                        insertTie
                          ? 'bg-light-primary text-light-on-primary border-light-primary'
                          : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant'
                      }`}
                    >
                      Ligadura
                    </button>
                    <button
                      type="button"
                      onClick={() => setInsertAccent((v) => !v)}
                      aria-pressed={insertAccent}
                      title="Acentuar próxima nota"
                      className={`px-gutter-sm py-0.5 rounded-sm font-mono text-mono-sm border transition-colors ${
                        insertAccent
                          ? 'bg-light-secondary text-light-on-secondary border-light-secondary'
                          : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant'
                      }`}
                    >
                      &gt; Acento
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-5 gap-gutter-xs" role="group" aria-label="Figuras rítmicas (slash)">
                  {RHYTHM_FIGURES.map((item) => (
                    <button
                      key={`note-${item.figure}`}
                      type="button"
                      onClick={() => handleAddRhythmFigure(item.figure, false)}
                      title={`Adicionar ${item.label}`}
                      className="flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface hover:border-light-primary hover:bg-light-surface-container transition-colors"
                    >
                      <RhythmSymbolIcon figure={item.figure} isRest={false} dotted={insertDotted} className="w-6 h-6 text-light-primary" />
                      <span className="font-label text-label-sm leading-tight truncate max-w-full">{item.label}</span>
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-5 gap-gutter-xs" role="group" aria-label="Pausas musicais">
                  {RHYTHM_FIGURES.map((item) => (
                    <button
                      key={`rest-${item.figure}`}
                      type="button"
                      onClick={() => handleAddRhythmFigure(item.figure, true)}
                      title={`Adicionar ${item.restLabel}`}
                      className="flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant hover:border-light-secondary hover:text-light-on-surface hover:bg-light-surface-container transition-colors"
                    >
                      <RhythmSymbolIcon figure={item.figure} isRest={true} dotted={insertDotted} className="w-6 h-6" />
                      <span className="font-label text-label-sm leading-tight truncate max-w-full">Pausa</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Lead Sheet Paper (Real Book / iReal Pro 4-column bar grid) */}
        <article className="p-gutter-lg rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface">
          {/* Song Sheet Header */}
          <header className="flex flex-wrap items-baseline justify-between gap-gutter-md pb-gutter-md mb-gutter-md border-b border-light-outline-variant">
            <div className="min-w-0 flex-1">
              {editingStyle ? (
                <div className="flex items-center gap-gutter-xs mb-1">
                  <input
                    type="text"
                    value={song.style}
                    onChange={(e) => onUpdateSong((prev) => ({ ...prev, style: e.target.value }))}
                    onBlur={() => setEditingStyle(false)}
                    onKeyDown={(e) => e.key === 'Enter' && setEditingStyle(false)}
                    autoFocus
                    aria-label="Estilo musical"
                    className="px-gutter-xs py-0.5 rounded bg-light-surface-container-low border border-light-primary font-body text-body-sm text-light-on-surface focus:outline-none"
                  />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setEditingStyle(true)}
                  className="font-body text-body-sm text-light-on-surface-variant hover:text-light-primary text-left"
                  title="Clique para editar o estilo"
                >
                  No estilo de: {song.style}
                </button>
              )}
              <input
                id="sheet-title"
                type="text"
                value={song.title}
                onChange={(e) => onUpdateSong((prev) => ({ ...prev, title: e.target.value }))}
                aria-label="Título da música"
                className="block w-full font-headline text-headline-lg text-light-on-surface bg-transparent border-0 p-0 focus:outline-none focus:ring-0"
              />
            </div>

            <div className="flex items-center gap-gutter-sm font-mono text-mono-sm text-light-on-surface-variant tabular-nums shrink-0">
              <span>Tom {transposedKey}</span>
              <span aria-hidden="true">|</span>
              <span>{song.bpm} BPM</span>
              <span aria-hidden="true">|</span>
              <span>{song.timeSig}</span>
            </div>
          </header>

          {/* 4-Column Bar Grid */}
          <div id="chord-grid" className="grid grid-cols-2 sm:grid-cols-4 gap-y-2.5" role="grid" aria-label="Grade de compassos da cifra">
            {song.bars.map((bar, barIdx) => {
              const isSelectedBar = barIdx === selectedBarIdx;
              const displayedChords = bar.chords.map((c) => transposeSymbol(c, transposeOffset));
              const chordCount = displayedChords.length;
              const totalChars = displayedChords.join('').length;
              const hasRhythm = Boolean(bar.rhythm && bar.rhythm.length > 0);
              const hasExplicitRhythmChords = Boolean(
                bar.rhythm?.some((ev) => !ev.isRest && Boolean(ev.chord))
              );

              const spanTwo =
                (hasRhythm && ((bar.rhythm?.length || 0) >= 4 || chordCount >= 2 || totalChars > 9)) ||
                chordCount >= 3 ||
                (chordCount === 2 && totalChars > 11) ||
                (chordCount === 1 && totalChars > 10);
              const barSpan: 1 | 2 = spanTwo ? 2 : 1;
              const effectiveChars = totalChars + (bar.timeSig ? 3 : 0);

              let borderClasses = `relative ${
                hasRhythm ? 'min-h-24' : 'min-h-12'
              } px-2 py-1 flex items-center justify-between transition-colors duration-state-change `;
              borderClasses +=
                bar.barlineLeft === '|:' || bar.barlineLeft === '||'
                  ? 'border-l-4 border-double border-light-on-surface '
                  : 'border-l border-light-on-surface ';

              if (bar.barlineRight === ':|') {
                borderClasses += 'border-r-4 border-double border-light-on-surface ';
              } else if (bar.barlineRight === '|' || bar.barlineRight === '||') {
                borderClasses += 'border-r border-light-on-surface ';
              }

              if (bar.ending) {
                borderClasses += 'border-t border-light-on-surface ';
              }

              if (isSelectedBar) {
                borderClasses += 'bg-light-primary text-light-on-primary rounded-sm ';
              } else {
                borderClasses += 'hover:bg-light-surface-container-low cursor-pointer ';
              }

              if (spanTwo) {
                borderClasses += 'col-span-2 ';
              }

              const barTimeSig = getEffectiveBarTimeSig(song.bars, barIdx, song.timeSig);

              return (
                <div
                  key={barIdx}
                  role="gridcell"
                  tabIndex={0}
                  onClick={() => {
                    setInspectedChordOverride(null);
                    onSelectBar(barIdx, 0);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setInspectedChordOverride(null);
                      onSelectBar(barIdx, 0);
                    }
                  }}
                  className={borderClasses}
                >
                  {bar.section && (
                    <span className="absolute -top-3 left-1 px-1.5 py-0.5 rounded-sm bg-light-on-surface text-light-surface-container-lowest font-label text-label-sm leading-none">
                      {bar.section}
                    </span>
                  )}

                  {bar.repeatLabel && (
                    <span className="absolute -top-3 left-10 px-1.5 py-0.5 rounded-sm bg-light-secondary text-light-on-secondary font-label text-label-sm leading-none">
                      {bar.repeatLabel}
                    </span>
                  )}

                  {bar.ending && (
                    <span
                      className={`absolute top-0.5 left-1.5 font-mono text-mono-sm leading-none ${
                        isSelectedBar ? 'text-light-on-primary' : 'text-light-on-surface-variant'
                      }`}
                    >
                      {bar.ending}
                    </span>
                  )}

                  {isSelectedBar && (
                    <button
                      id="step-rec-btn"
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleStepRecord();
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.stopPropagation();
                        }
                      }}
                      disabled={!midiController.isSupported || midiController.isConnecting}
                      aria-label={
                        stepRecPhase === 'idle'
                          ? 'Gravar cifra por MIDI neste compasso (Step Record)'
                          : 'Parar gravação Step Record MIDI'
                      }
                      title={
                        stepRecPhase === 'idle'
                          ? 'Step Record MIDI: metrônomo conta 1 compasso e escreve o acorde tocado'
                          : 'Parar Step Record MIDI'
                      }
                      className={`absolute top-0.5 ${
                        bar.barlineRight === ':|' ? 'right-2.5' : 'right-0.5'
                      } z-10 inline-flex items-center gap-1 px-1 py-0.5 rounded-sm font-label text-[10px] leading-none transition-colors disabled:opacity-40 disabled:pointer-events-none ${
                        stepRecPhase !== 'idle'
                          ? 'bg-light-secondary text-light-on-secondary'
                          : 'bg-light-on-primary/15 text-light-on-primary/85 hover:bg-light-secondary hover:text-light-on-secondary'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          stepRecPhase !== 'idle'
                            ? 'bg-light-on-secondary animate-pulse'
                            : 'bg-light-secondary-container'
                        }`}
                        aria-hidden="true"
                      />
                      <span>
                        {stepRecPhase === 'count-in'
                          ? `${stepRecBeat + 1}/${stepRecTotalBeats}`
                          : 'Rec'}
                      </span>
                    </button>
                  )}

                  {bar.timeSig && (
                    <span
                      className={`font-mono text-mono-sm mr-1 font-bold leading-tight shrink-0 ${
                        isSelectedBar ? 'text-light-on-primary' : 'text-light-on-surface'
                      }`}
                    >
                      {bar.timeSig}
                    </span>
                  )}

                  {bar.barlineLeft === '|:' && (
                    <span
                      className={`font-mono text-mono-md mr-1 shrink-0 ${
                        isSelectedBar ? 'text-light-on-primary' : 'text-light-on-surface'
                      }`}
                    >
                      :
                    </span>
                  )}

                  {hasRhythm ? (
                    <div className="flex-1 flex flex-col justify-center min-w-0">
                      {!hasExplicitRhythmChords && (
                        <div
                          className={`flex items-center ${
                            chordCount >= 3 ? 'justify-between gap-1' : 'justify-start gap-2.5'
                          } mb-0.5 pl-0.5 min-w-0`}
                        >
                          {displayedChords.map((displayChord, subIdx) => {
                            const isSubSelected =
                              isSelectedBar && subIdx === selectedChordSubIdx && nudgeTarget === 'chord';
                            const nudgeCls = getNudgeTranslateClass(bar.chordOffsets?.[subIdx]);
                            const rChordCls =
                              chordCount >= 4 || effectiveChars > 18 * barSpan
                                ? 'text-title-lg font-bold tracking-tight leading-tight'
                                : chordCount >= 3 || effectiveChars > 12 * barSpan
                                ? 'text-headline-md font-bold leading-tight'
                                : 'text-headline-lg font-bold leading-tight';
                            return (
                              <button
                                key={subIdx}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setInspectedChordOverride(null);
                                  setSelectedRhythmEventIdx(null);
                                  setSelectedRhythmChordIdx(null);
                                  setNudgeTarget('chord');
                                  onSelectBar(barIdx, subIdx);
                                }}
                                className={`px-0.5 rounded-sm font-title ${rChordCls} ${nudgeCls} whitespace-nowrap truncate min-w-0 transition-transform ${
                                  isSelectedBar
                                    ? isSubSelected
                                      ? 'bg-light-on-primary text-light-primary'
                                      : 'text-light-on-primary'
                                    : 'text-light-on-surface'
                                }`}
                              >
                                {displayChord}
                              </button>
                            );
                          })}
                        </div>
                      )}
                      <RhythmStaff
                        bars={song.bars}
                        barIdx={barIdx}
                        timeSig={barTimeSig}
                        transposeOffset={transposeOffset}
                        selectedEventIdx={
                          isSelectedBar && nudgeTarget === 'rhythm-event' ? selectedRhythmEventIdx : null
                        }
                        selectedChordEventIdx={
                          isSelectedBar && nudgeTarget === 'rhythm-chord' ? selectedRhythmChordIdx : null
                        }
                        playingEventIdx={
                          isPlaying && !isCountingIn && isSelectedBar ? activeRhythmEventIdx : null
                        }
                        isSelectedBar={isSelectedBar}
                        showChordLabelsAbove={hasExplicitRhythmChords}
                        span={barSpan}
                        onSelectEvent={(evIdx) => {
                          setInspectedChordOverride(null);
                          setRhythmEditorOpen(true);
                          if (barIdx === selectedBarIdx) {
                            setSelectedRhythmEventIdx(evIdx);
                            setSelectedRhythmChordIdx(null);
                            setNudgeTarget('rhythm-event');
                          } else {
                            pendingRhythmEventIdxRef.current = evIdx;
                            pendingRhythmChordIdxRef.current = null;
                            pendingNudgeTargetRef.current = 'rhythm-event';
                            onSelectBar(barIdx, 0);
                          }
                        }}
                        onSelectChord={(evIdx) => {
                          setInspectedChordOverride(null);
                          if (barIdx === selectedBarIdx) {
                            setSelectedRhythmChordIdx(evIdx);
                            setSelectedRhythmEventIdx(null);
                            setNudgeTarget('rhythm-chord');
                          } else {
                            pendingRhythmChordIdxRef.current = evIdx;
                            pendingRhythmEventIdxRef.current = null;
                            pendingNudgeTargetRef.current = 'rhythm-chord';
                            onSelectBar(barIdx, 0);
                          }
                        }}
                      />
                    </div>
                  ) : (
                    <div
                      className={`flex-1 flex items-center min-w-0 pl-0.5 ${
                        chordCount >= 3
                          ? 'justify-between gap-1'
                          : 'justify-start gap-2.5'
                      }`}
                    >
                      {displayedChords.map((displayChord, subIdx) => {
                        const isSubSelected =
                          isSelectedBar && subIdx === selectedChordSubIdx && nudgeTarget === 'chord';
                        const nudgeCls = getNudgeTranslateClass(bar.chordOffsets?.[subIdx]);
                        const sizeCls =
                          chordCount >= 4
                            ? effectiveChars > 24
                              ? 'text-xs font-semibold tracking-tight leading-tight px-0.5'
                              : effectiveChars > 16
                              ? 'text-body-sm font-semibold leading-tight px-0.5'
                              : 'text-title-md leading-tight px-0.5'
                            : chordCount === 3
                            ? effectiveChars > 22
                              ? 'text-xs font-semibold tracking-tight leading-tight px-0.5'
                              : effectiveChars > 15
                              ? 'text-body-sm font-semibold leading-tight px-0.5'
                              : 'text-title-md leading-tight px-0.5'
                            : chordCount === 2
                            ? (!spanTwo && effectiveChars > 9) || effectiveChars > 18
                              ? 'text-body-sm font-semibold px-0.5'
                              : 'text-title-md px-1'
                            : !spanTwo && effectiveChars > 8
                            ? 'text-title-md px-0.5'
                            : effectiveChars > 11
                            ? 'text-title-lg px-0.5'
                            : 'text-headline-md px-1';
                        return (
                          <button
                            key={subIdx}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setInspectedChordOverride(null);
                              setSelectedRhythmEventIdx(null);
                              setSelectedRhythmChordIdx(null);
                              setNudgeTarget('chord');
                              onSelectBar(barIdx, subIdx);
                            }}
                            className={`py-0.5 rounded-sm font-title whitespace-nowrap truncate min-w-0 transition-all ${sizeCls} ${nudgeCls} ${
                              isSelectedBar
                                ? isSubSelected
                                  ? 'bg-light-on-primary text-light-primary font-bold'
                                  : 'text-light-on-primary hover:underline'
                                : 'text-light-on-surface hover:text-light-primary'
                            }`}
                          >
                            {displayChord}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {bar.barlineRight === ':|' && (
                    <span
                      className={`font-mono text-mono-md ml-1 ${
                        isSelectedBar ? 'text-light-on-primary' : 'text-light-on-surface'
                      }`}
                    >
                      :
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Compact bottom bar controls aligned left */}
          <div className="mt-gutter-md flex items-center gap-gutter-xs">
            <button
              type="button"
              onClick={handleAppendBar}
              title="Adicionar compasso ao final da cifra"
              className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-label text-label-sm hover:bg-light-surface-container hover:border-light-primary transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-body-md text-light-primary" aria-hidden="true">add</span>
              <span>Compasso</span>
            </button>
            <button
              type="button"
              onClick={handleRemoveLastBar}
              disabled={song.bars.length <= 1}
              title="Remover último compasso"
              className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant font-label text-label-sm hover:bg-light-surface-container hover:text-light-error disabled:opacity-40 disabled:pointer-events-none transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">remove</span>
              <span>Compasso</span>
            </button>
          </div>

          <footer className="mt-gutter-md pt-gutter-sm border-t border-light-outline-variant flex items-center justify-between text-light-on-surface-variant">
            <span className="font-body text-body-sm">
              Clique em qualquer acorde da grade para ver as aberturas no piano ou editar o compasso.
            </span>
            <span className="font-mono text-mono-sm tabular-nums">
              {song.bars.length} {song.bars.length === 1 ? 'compasso' : 'compassos'}
            </span>
          </footer>
        </article>
      </section>

      {/* RIGHT COLUMN (5/12 ~42%): Sticky Piano Voicings + Dictionary & Custom Chords */}
      <aside className="lg:col-span-5 lg:sticky lg:top-20 flex flex-col gap-gutter-md" aria-label="Piano e Dicionário de Acordes">
        {/* PIANO VOICINGS & INVERSIONS CARD */}
        <article className="p-gutter-md rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface flex flex-col gap-gutter-md">
          {/* Selected Chord Summary Header */}
          <div className="flex items-start justify-between gap-gutter-sm">
            <div className="min-w-0">
              <div className="flex items-center gap-gutter-sm">
                <h2 className="font-headline text-display-lg-mobile text-light-primary truncate">
                  {parsedPianoChord.symbol}
                </h2>
                {parsedPianoChord.isCustom && (
                  <span className="px-gutter-sm py-gutter-xs rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm shrink-0">
                    Personalizado
                  </span>
                )}
              </div>
              <p className="font-body text-body-md text-light-on-surface-variant truncate">
                {parsedPianoChord.name}
              </p>
            </div>

            <div className="flex items-center gap-gutter-xs shrink-0">
              <select
                aria-label="Timbre do instrumento"
                title="Timbre de reprodução"
                value={soundPreset}
                onChange={(e) => {
                  const next = e.target.value as SoundPreset;
                  onChangeSoundPreset(next);
                }}
                className="h-9 px-gutter-sm rounded bg-light-surface-container-low text-light-on-surface border border-light-outline-variant font-label text-label-sm transition-colors duration-state-change ease-state-change hover:bg-light-surface-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
              >
                <option value="rhodes">Rhodes Vintage</option>
                <option value="grand">Piano Acústico</option>
                <option value="nylon">Violão Nylon</option>
              </select>
            </div>
          </div>

          {/* Notes & Interval Formula */}
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm px-gutter-sm py-gutter-xs rounded bg-light-surface-container-low border border-light-outline-variant">
            <div className="flex items-center gap-gutter-sm">
              <span className="font-label text-label-sm text-light-on-surface-variant">Notas:</span>
              <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                {voiced.notes.length > 0
                  ? voiced.notes.map((m) => NOTE_NAMES[m % 12]).join(' · ')
                  : 'Nenhuma tecla'}
              </span>
            </div>
            <div className="flex items-center gap-gutter-sm">
              <span className="font-label text-label-sm text-light-on-surface-variant">Graus:</span>
              <span className="font-mono text-mono-sm text-light-primary tabular-nums">
                {voiced.degrees.length > 0 ? voiced.degrees.join(' · ') : '—'}
              </span>
            </div>
          </div>

          {/* Voicings & Inversions Chips */}
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Aberturas (voicings) e inversões
            </span>
            <div className="flex flex-wrap items-center gap-gutter-xs" role="group" aria-label="Selecionar abertura ou inversão">
              {voicingOptions.map((opt) => {
                const isSelected = effectiveVoicingId === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      onSelectVoicing(opt.id);
                    }}
                    className={`inline-flex items-center px-gutter-md py-gutter-xs rounded-full font-label text-label-sm border transition-colors duration-state-change whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'bg-light-primary text-light-on-primary border-light-primary'
                        : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant hover:bg-light-surface-container'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 5-Octave Interactive Piano Keyboard (C2 - B6) */}
          <div className="flex flex-col gap-gutter-xs">
            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="font-body text-body-sm text-light-on-surface-variant">
                {activeTab !== 'custom'
                  ? 'Visualização das teclas (5 oitavas · C2–B6)'
                  : midiController.isConnected
                  ? 'Toque no controlador MIDI ou clique nas teclas (C2–B6)'
                  : 'Clique nas teclas para montar seu acorde (C2–B6)'}
              </span>
              <div className="flex items-center gap-gutter-sm shrink-0">
                <span className="inline-flex items-center gap-gutter-xs font-body text-body-sm text-light-on-surface-variant">
                  <span className="w-2.5 h-2.5 rounded-full bg-light-secondary inline-block" />
                  <span>Tônica</span>
                </span>
                <span className="inline-flex items-center gap-gutter-xs font-body text-body-sm text-light-on-surface-variant">
                  <span className="w-2.5 h-2.5 rounded-full bg-light-primary inline-block" />
                  <span>Extensões</span>
                </span>
              </div>
            </div>

            <PianoKeyboard
              activeNotes={voiced.notes}
              rootSemitone={parsedPianoChord.rootSemitone}
              onKeyClick={handlePianoKeyClick}
            />
          </div>
        </article>

        {/* DICTIONARY, USER DICTIONARY & CUSTOM CHORD TABS CARD */}
        <article className="p-gutter-md rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface flex flex-col gap-gutter-md">
          <div className="w-full">
            <div
              role="tablist"
              aria-label="Dicionário e criação de acordes"
              className="flex flex-wrap sm:flex-nowrap items-center gap-gutter-xs p-gutter-xs rounded bg-light-surface-container border border-light-outline-variant"
            >
              <button
                role="tab"
                id="tab-dictionary"
                type="button"
                aria-selected={activeTab === 'dictionary'}
                onClick={() => setActiveTab('dictionary')}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 px-gutter-sm py-gutter-sm rounded-sm font-label text-label-md transition-colors duration-state-change ease-state-change whitespace-nowrap ${
                  activeTab === 'dictionary'
                    ? 'bg-light-surface-container-lowest text-light-primary'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">menu_book</span>
                <span>Dicionário</span>
              </button>
              <button
                role="tab"
                id="tab-user-dictionary"
                type="button"
                aria-selected={activeTab === 'user-dictionary'}
                onClick={() => setActiveTab('user-dictionary')}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 px-gutter-sm py-gutter-sm rounded-sm font-label text-label-md transition-colors duration-state-change ease-state-change whitespace-nowrap ${
                  activeTab === 'user-dictionary'
                    ? 'bg-light-surface-container-lowest text-light-primary'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">bookmarks</span>
                <span>Dicionário user</span>
                {customChords.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded-sm bg-light-surface-container-high text-light-on-surface-variant font-mono text-[10px] leading-none">
                    {customChords.length}
                  </span>
                )}
              </button>
              <button
                role="tab"
                id="tab-custom"
                type="button"
                aria-selected={activeTab === 'custom'}
                onClick={() => setActiveTab('custom')}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 px-gutter-sm py-gutter-sm rounded-sm font-label text-label-md transition-colors duration-state-change ease-state-change whitespace-nowrap ${
                  activeTab === 'custom'
                    ? 'bg-light-surface-container-lowest text-light-primary'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">tune</span>
                <span>Acorde personalizado</span>
              </button>
            </div>

            {/* TAB PANEL 1: COMPLETE CHORD DICTIONARY */}
            {activeTab === 'dictionary' && (
              <div role="tabpanel" aria-labelledby="tab-dictionary" className="pt-gutter-md flex flex-col gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs w-full">
                  <span className="sr-only">Buscar acorde no dicionário</span>
                  <div className="relative flex items-center">
                    <span className="material-symbols-outlined text-title-lg text-light-on-surface-variant absolute left-3 pointer-events-none" aria-hidden="true">search</span>
                    <input
                      id="dict-search"
                      type="search"
                      value={dictSearchQuery}
                      onChange={(e) => setDictSearchQuery(e.target.value)}
                      placeholder="Buscar por símbolo ou qualidade (ex: ø7, 7M, m7)"
                      className="w-full pl-10 pr-gutter-md py-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-body text-body-md placeholder:text-light-outline focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                    />
                  </div>
                </label>

                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-light-on-surface-variant">Nota fundamental</span>
                  <div className="grid grid-cols-6 gap-gutter-xs" role="group" aria-label="Selecionar tônica do dicionário">
                    {NOTE_NAMES.map((r) => {
                      const isSel = r === dictRoot;
                      return (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setDictRoot(r)}
                          className={`py-gutter-xs rounded-sm font-mono text-mono-sm border transition-colors ${
                            isSel
                              ? 'bg-light-primary text-light-on-primary border-light-primary'
                              : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant hover:bg-light-surface-container'
                          }`}
                        >
                          {DISPLAY_NOTE_NAMES[r] || r}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-gutter-xs" role="group" aria-label="Filtrar por qualidade">
                  {dictCategories.map((c) => {
                    const isSel = c === dictCategory;
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setDictCategory(c)}
                        className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm border transition-colors ${
                          isSel
                            ? 'bg-light-primary text-light-on-primary border-light-primary'
                            : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant hover:bg-light-surface-container'
                        }`}
                      >
                        {c}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-gutter-sm max-h-64 overflow-y-auto pr-gutter-xs cadencia-scroll">
                  {dictionaryItems.map((item) => (
                    <div
                      key={`q-${item.symbol}`}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        setInspectedChordOverride(item.symbol);
                        onSelectVoicing('inv-0');
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setInspectedChordOverride(item.symbol);
                          onSelectVoicing('inv-0');
                        }
                      }}
                      className="p-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary hover:bg-light-surface-container cursor-pointer flex flex-col justify-between gap-gutter-xs transition-colors"
                    >
                      <div className="flex items-center justify-between gap-gutter-xs">
                        <span className="font-title text-title-md text-light-on-surface truncate">
                          {item.symbol}
                        </span>
                      </div>
                      <p className="font-body text-body-sm text-light-on-surface-variant line-clamp-1">
                        {item.name}
                      </p>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!activeBar) return;
                          onUpdateSong((prev) => {
                            const nextBars = [...prev.bars];
                            const curChords = [...nextBars[selectedBarIdx].chords];
                            const targetSub = curChords.length === 0 ? 0 : Math.min(selectedChordSubIdx, curChords.length - 1);
                            curChords[targetSub] = transposeSymbol(item.symbol, -transposeOffset);
                            nextBars[selectedBarIdx] = { ...nextBars[selectedBarIdx], chords: curChords };
                            return { ...prev, bars: nextBars };
                          });
                          setInspectedChordOverride(null);
                          onShowToast(`${item.symbol} inserido no compasso #${selectedBarIdx + 1}`);
                        }}
                        className="mt-gutter-xs w-full py-1 rounded-sm bg-light-surface-container-lowest border border-light-outline-variant font-label text-label-sm text-light-primary hover:bg-light-primary hover:text-light-on-primary transition-colors"
                      >
                        Inserir no compasso
                      </button>
                    </div>
                  ))}
                  {dictionaryItems.length === 0 && (
                    <div className="col-span-full py-gutter-lg text-center font-body text-body-sm text-light-on-surface-variant">
                      Nenhum acorde encontrado para esta busca.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB PANEL 2: USER DICTIONARY (SAVED CUSTOM CHORDS BY ROOT & CATEGORY) */}
            {activeTab === 'user-dictionary' && (
              <div role="tabpanel" aria-labelledby="tab-user-dictionary" className="pt-gutter-md flex flex-col gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs w-full">
                  <span className="sr-only">Buscar acorde no dicionário do usuário</span>
                  <div className="relative flex items-center">
                    <span className="material-symbols-outlined text-title-lg text-light-on-surface-variant absolute left-3 pointer-events-none" aria-hidden="true">search</span>
                    <input
                      id="user-dict-search"
                      type="search"
                      value={userDictSearchQuery}
                      onChange={(e) => setUserDictSearchQuery(e.target.value)}
                      placeholder="Buscar por cifra, descrição ou categoria"
                      className="w-full pl-10 pr-gutter-md py-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-body text-body-md placeholder:text-light-outline focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                    />
                  </div>
                </label>

                {/* Filter by Root (Tônica) */}
                <div className="flex flex-col gap-gutter-xs">
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      Tônica
                    </span>
                    <button
                      type="button"
                      onClick={() => setUserDictRoot('Todas')}
                      className={`px-gutter-sm py-0.5 rounded-sm font-label text-label-sm border transition-colors ${
                        userDictRoot === 'Todas'
                          ? 'bg-light-primary text-light-on-primary border-light-primary'
                          : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant hover:bg-light-surface-container'
                      }`}
                    >
                      Todas ({customChords.length})
                    </button>
                  </div>
                  <div className="grid grid-cols-6 gap-gutter-xs" role="group" aria-label="Filtrar acordes do usuário por tônica">
                    {NOTE_NAMES.map((r) => {
                      const isSel = r === userDictRoot;
                      const count = userDictRootCounts[r] || 0;
                      return (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setUserDictRoot(isSel ? 'Todas' : r)}
                          className={`py-gutter-xs px-1 rounded-sm font-mono text-mono-sm border transition-colors flex items-center justify-center gap-1 ${
                            isSel
                              ? 'bg-light-primary text-light-on-primary border-light-primary'
                              : count > 0
                              ? 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant hover:border-light-primary'
                              : 'bg-light-surface-container-low/50 text-light-on-surface-variant/65 border-light-outline-variant/60 hover:bg-light-surface-container'
                          }`}
                        >
                          <span>{DISPLAY_NOTE_NAMES[r] || r}</span>
                          {count > 0 && (
                            <span
                              className={`text-[10px] leading-none ${
                                isSel ? 'text-light-on-primary/85' : 'text-light-primary font-semibold'
                              }`}
                            >
                              ·{count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Filter by Category */}
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Categoria
                  </span>
                  <div className="flex flex-wrap items-center gap-gutter-xs" role="group" aria-label="Filtrar acordes do usuário por categoria">
                    {(['Todas', ...CUSTOM_CHORD_CATEGORIES] as const).map((cat) => {
                      const isSel = cat === userDictCategory;
                      const count =
                        cat === 'Todas'
                          ? Object.values(userDictCategoryCounts).reduce((a, b) => a + b, 0)
                          : userDictCategoryCounts[cat] || 0;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setUserDictCategory(cat)}
                          className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm border transition-colors ${
                            isSel
                              ? 'bg-light-primary text-light-on-primary border-light-primary'
                              : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant hover:bg-light-surface-container'
                          }`}
                        >
                          {cat}
                          {count > 0 ? ` (${count})` : ''}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Saved User Chords Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm max-h-72 overflow-y-auto pr-gutter-xs cadencia-scroll">
                  {userDictionaryItems.map((item) => (
                    <div
                      key={`u-${item.symbol}`}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        setInspectedChordOverride(item.symbol);
                        onSelectVoicing('inv-0');
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setInspectedChordOverride(item.symbol);
                          onSelectVoicing('inv-0');
                        }
                      }}
                      className="p-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary hover:bg-light-surface-container cursor-pointer flex flex-col justify-between gap-gutter-xs transition-colors"
                    >
                      <div className="flex items-start justify-between gap-gutter-xs">
                        <div className="min-w-0">
                          <span className="font-title text-title-md text-light-on-surface block truncate">
                            {item.symbol}
                          </span>
                          <span className="font-label text-[11px] text-light-primary">
                            {DISPLAY_NOTE_NAMES[item.resolvedRoot] || item.resolvedRoot} · {item.resolvedCategory}
                          </span>
                        </div>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleEditCustomChord(item);
                            }}
                            title="Editar acorde personalizado"
                            aria-label={`Editar ${item.symbol}`}
                            className="inline-flex items-center justify-center p-1 rounded-sm text-light-on-surface-variant hover:text-light-primary hover:bg-light-surface-container-high"
                          >
                            <span className="material-symbols-outlined text-body-sm" aria-hidden="true">edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteCustomChord(item.symbol);
                            }}
                            title="Remover acorde do Dicionário user"
                            aria-label={`Remover ${item.symbol}`}
                            className="inline-flex items-center justify-center p-1 rounded-sm text-light-secondary hover:text-light-error hover:bg-light-surface-container-high"
                          >
                            <span className="material-symbols-outlined text-body-sm" aria-hidden="true">close</span>
                          </button>
                        </div>
                      </div>
                      <p className="font-body text-body-sm text-light-on-surface-variant line-clamp-1">
                        {item.name}
                      </p>
                      <p className="font-mono text-[11px] text-light-outline truncate">
                        {item.notes.map((n) => midiToName(n)).join(' · ')}
                      </p>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!activeBar) return;
                          onUpdateSong((prev) => {
                            const nextBars = [...prev.bars];
                            const curChords = [...nextBars[selectedBarIdx].chords];
                            const targetSub = curChords.length === 0 ? 0 : Math.min(selectedChordSubIdx, curChords.length - 1);
                            curChords[targetSub] = transposeSymbol(item.symbol, -transposeOffset);
                            nextBars[selectedBarIdx] = { ...nextBars[selectedBarIdx], chords: curChords };
                            return { ...prev, bars: nextBars };
                          });
                          setInspectedChordOverride(null);
                          onShowToast(`${item.symbol} inserido no compasso #${selectedBarIdx + 1}`);
                        }}
                        className="mt-gutter-xs w-full py-1 rounded-sm bg-light-surface-container-lowest border border-light-outline-variant font-label text-label-sm text-light-primary hover:bg-light-primary hover:text-light-on-primary transition-colors"
                      >
                        Inserir no compasso
                      </button>
                    </div>
                  ))}
                  {userDictionaryItems.length === 0 && (
                    <div className="col-span-full py-gutter-lg text-center flex flex-col items-center gap-gutter-sm">
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        Nenhum acorde salvo para esta tônica e categoria.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          const targetRoot = userDictRoot !== 'Todas' ? userDictRoot : 'C';
                          const targetCat = userDictCategory !== 'Todas' ? userDictCategory : 'Maiores';
                          customMetaLockedRef.current = { root: true, category: true };
                          setCustomRoot(targetRoot);
                          setCustomCategory(targetCat);
                          setActiveTab('custom');
                        }}
                        className="inline-flex items-center gap-1 px-gutter-sm py-1 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm text-light-primary hover:border-light-primary"
                      >
                        <span className="material-symbols-outlined text-body-md" aria-hidden="true">add</span>
                        <span>Criar acorde personalizado</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB PANEL 3: CUSTOM CHORD BUILDER */}
            {activeTab === 'custom' && (
              <div role="tabpanel" aria-labelledby="tab-custom" className="pt-gutter-md flex flex-col gap-gutter-md">
                {/* Web MIDI Controller Bar */}
                <div className="p-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-gutter-sm">
                  <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                    <div className="flex items-center gap-gutter-sm min-w-0">
                      <span
                        className={`inline-flex items-center justify-center w-8 h-8 rounded shrink-0 ${
                          midiController.isConnected
                            ? 'bg-light-primary text-light-on-primary'
                            : 'bg-light-surface-container text-light-on-surface-variant'
                        }`}
                      >
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          piano
                        </span>
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-gutter-xs">
                          <span className="font-label text-label-lg text-light-on-surface">
                            Controlador MIDI
                          </span>
                          {midiController.isConnected && lastMidiNote && (
                            <span className="px-1.5 py-0.5 rounded-sm bg-light-primary text-light-on-primary font-mono text-mono-sm leading-none">
                              {lastMidiNote}
                            </span>
                          )}
                        </div>
                        <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                          {midiController.isConnected
                            ? midiController.devices.length > 0
                              ? `${midiController.devices.length} ${
                                  midiController.devices.length === 1
                                    ? 'dispositivo pronto'
                                    : 'dispositivos prontos'
                                } — toque o acorde no teclado`
                              : 'Conectado — plugue um controlador USB MIDI e toque uma tecla'
                            : midiController.isSupported
                            ? 'Conecte seu teclado MIDI para montar acordes tocando'
                            : 'Web MIDI indisponível neste navegador (use Chrome ou Edge)'}
                        </p>
                      </div>
                    </div>

                    {midiController.isConnected ? (
                      <button
                        type="button"
                        onClick={() => {
                          midiController.disconnect();
                          setLastMidiNote(null);
                          heldMidiNotesRef.current.clear();
                          sustainedNotesRef.current.clear();
                        }}
                        className="px-gutter-sm py-1.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-secondary font-label text-label-sm hover:bg-light-surface-container whitespace-nowrap shrink-0"
                      >
                        Desconectar MIDI
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => midiController.connect()}
                        disabled={!midiController.isSupported || midiController.isConnecting}
                        className="inline-flex items-center gap-gutter-xs px-gutter-sm py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap shrink-0"
                      >
                        <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                          usb
                        </span>
                        <span>
                          {midiController.isConnecting ? 'Conectando...' : 'Conectar controlador MIDI'}
                        </span>
                      </button>
                    )}
                  </div>

                  {midiController.error && (
                    <p className="font-body text-body-sm text-light-error bg-light-error-container/40 px-gutter-sm py-1 rounded-sm">
                      {midiController.error}
                    </p>
                  )}

                  {midiController.isConnected && (
                    <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-xs border-t border-light-outline-variant">
                      <label className="flex items-center gap-gutter-xs flex-1 min-w-44">
                        <span className="font-label text-label-sm text-light-on-surface-variant shrink-0">
                          Entrada:
                        </span>
                        <select
                          aria-label="Selecionar controlador MIDI"
                          value={midiController.selectedDeviceId}
                          onChange={(e) => midiController.setSelectedDeviceId(e.target.value)}
                          className="w-full rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-sm py-1 pl-gutter-xs pr-gutter-md focus:border-light-primary focus:outline-none"
                        >
                          <option value="all">
                            Todos os controladores ({midiController.devices.length})
                          </option>
                          {midiController.devices.map((dev) => (
                            <option key={dev.id} value={dev.id}>
                              {dev.name}
                            </option>
                          ))}
                        </select>
                      </label>

                      <div
                        className="flex items-center gap-1 bg-light-surface-container p-0.5 rounded-sm border border-light-outline-variant"
                        role="group"
                        aria-label="Modo de captura MIDI"
                      >
                        <button
                          type="button"
                          onClick={() => setMidiCaptureMode('replace')}
                          title="Ao soltar as mãos e tocar outro acorde, o acorde anterior é substituído"
                          className={`px-2 py-0.5 rounded-sm font-label text-label-sm transition-colors ${
                            midiCaptureMode === 'replace'
                              ? 'bg-light-surface-container-lowest text-light-primary'
                              : 'text-light-on-surface-variant hover:text-light-on-surface'
                          }`}
                        >
                          Acorde ao vivo
                        </button>
                        <button
                          type="button"
                          onClick={() => setMidiCaptureMode('accumulate')}
                          title="Cada tecla tocada no controlador soma ou remove notas"
                          className={`px-2 py-0.5 rounded-sm font-label text-label-sm transition-colors ${
                            midiCaptureMode === 'accumulate'
                              ? 'bg-light-surface-container-lowest text-light-primary'
                              : 'text-light-on-surface-variant hover:text-light-on-surface'
                          }`}
                        >
                          Somar teclas
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {midiController.isConnected
                    ? 'Toque as notas no seu controlador MIDI ou clique diretamente nas teclas do piano acima e depois salve no Dicionário user.'
                    : 'Clique diretamente nas teclas do piano acima (ou conecte um controlador MIDI) para escolher as notas do seu acorde personalizado.'}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-light-on-surface-variant">Símbolo da cifra</span>
                    <input
                      id="custom-chord-symbol"
                      type="text"
                      value={customSymbol}
                      onChange={(e) => setCustomSymbol(e.target.value)}
                      placeholder="Ex: C7M(9)(#11)"
                      className="w-full px-gutter-sm py-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-title text-title-md placeholder:text-light-outline focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                    />
                  </label>

                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-light-on-surface-variant">Descrição / Abertura</span>
                    <input
                      id="custom-chord-desc"
                      type="text"
                      value={customDesc}
                      onChange={(e) => setCustomDesc(e.target.value)}
                      placeholder="Ex: Voicing Quartal"
                      className="w-full px-gutter-sm py-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-body text-body-md placeholder:text-light-outline focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                    />
                  </label>
                </div>

                {/* Root (Tônica) & Category Selectors for User Dictionary Organization */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      Tônica (salvo em)
                    </span>
                    <select
                      id="custom-chord-root"
                      value={customRoot}
                      onChange={(e) => {
                        customMetaLockedRef.current.root = true;
                        setCustomRoot(e.target.value);
                      }}
                      className="w-full px-gutter-sm py-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-mono text-mono-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                    >
                      {NOTE_NAMES.map((r) => (
                        <option key={r} value={r}>
                          {DISPLAY_NOTE_NAMES[r] || r}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      Categoria
                    </span>
                    <select
                      id="custom-chord-category"
                      value={customCategory}
                      onChange={(e) => {
                        customMetaLockedRef.current.category = true;
                        setCustomCategory(e.target.value as CustomChordCategory);
                      }}
                      className="w-full px-gutter-sm py-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                    >
                      {CUSTOM_CHORD_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="flex flex-col gap-gutter-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      Teclas selecionadas no piano
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        customMetaLockedRef.current = { root: false, category: false };
                        setCustomBuilderNotes([]);
                      }}
                      className="font-label text-label-sm text-light-secondary hover:underline"
                    >
                      Limpar teclas
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-gutter-xs min-h-8 p-gutter-xs rounded bg-light-surface-container-low border border-light-outline-variant">
                    {customBuilderNotes.length === 0 ? (
                      <span className="font-body text-body-sm text-light-on-surface-variant px-gutter-xs">
                        Nenhuma tecla selecionada — clique no piano acima.
                      </span>
                    ) : (
                      customBuilderNotes.map((midi) => (
                        <span
                          key={midi}
                          className="inline-flex items-center gap-gutter-xs pl-gutter-sm pr-1 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-mono text-mono-sm"
                        >
                          <span>{midiToName(midi)}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setCustomBuilderNotes((prev) => prev.filter((n) => n !== midi))
                            }
                            aria-label={`Remover ${midiToName(midi)}`}
                            className="inline-flex items-center justify-center rounded-full hover:bg-light-surface-container-high p-0.5"
                          >
                            <span className="material-symbols-outlined text-body-sm" aria-hidden="true">close</span>
                          </button>
                        </span>
                      ))
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-gutter-sm pt-gutter-xs">
                  <button
                    type="button"
                    onClick={handleSaveCustomChord}
                    className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg transition-colors duration-state-change ease-state-change hover:bg-light-primary-container"
                  >
                    <span className="material-symbols-outlined text-title-lg" aria-hidden="true">add</span>
                    <span>Salvar no Dicionário user</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </article>
      </aside>
    </main>
  );
};
