import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createBlankChart } from './data/initialData';
import { AppView, CustomChord, SongChart, StudyList } from './types/music';
import {
  applyVoicing,
  parseChord,
  resolveBarChordSymbol,
  SEMITONE_MAP,
  transposeSymbol,
} from './utils/musicTheory';
import {
  buildRhythmTimeline,
  getEffectiveBarTimeSig,
  getUnitsPerBeat,
} from './utils/rhythm';
import {
  getAudioCurrentTime,
  getSoundPreset,
  playMetronomeClick,
  playNotes,
  setSoundPreset,
  SoundPreset,
  stopAllAudio,
} from './utils/audioEngine';
import {
  loadActiveChartId,
  loadCharts,
  loadCustomChords,
  loadStudyLists,
  saveActiveChartId,
  saveCharts,
  saveCustomChords,
  saveStudyLists,
} from './utils/storage';
import { StudioHeader } from './components/StudioHeader';
import { WorkspaceView } from './components/WorkspaceView';
import { MobilePracticeView } from './components/MobilePracticeView';
import { LibraryView } from './components/LibraryView';
import { ShareExportModal } from './components/ShareExportModal';
import { NewBlankChartModal } from './components/NewBlankChartModal';

export default function App() {
  const [charts, setCharts] = useState<SongChart[]>(() => loadCharts());
  const [studyLists, setStudyLists] = useState<StudyList[]>(() => loadStudyLists());
  const [customChords, setCustomChords] = useState<CustomChord[]>(() => loadCustomChords());
  const [currentSongId, setCurrentSongId] = useState<string>(() => loadActiveChartId(loadCharts()));
  const [view, setView] = useState<AppView>('workspace');

  // Transpose & Bar Selection State
  const [transposeOffset, setTransposeOffset] = useState<number>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const targetTom = params.get('tom');
      const loaded = loadCharts();
      const id = loadActiveChartId(loaded);
      const song = loaded.find((c) => c.id === id);
      if (targetTom && song) {
        const cleanTarget = targetTom.replace(/[-m].*$/, '').replace('♯', '#').replace('♭', 'b');
        const cleanBase = song.key.replace(/[-m].*$/, '').replace('♯', '#').replace('♭', 'b');
        const tIdx = SEMITONE_MAP[cleanTarget];
        const bIdx = SEMITONE_MAP[cleanBase];
        if (tIdx !== undefined && bIdx !== undefined) {
          return ((tIdx - bIdx) % 12 + 12) % 12;
        }
      }
    } catch {}
    return 0;
  });

  const [selectedBarIdx, setSelectedBarIdx] = useState(0);
  const [selectedChordSubIdx, setSelectedChordSubIdx] = useState(0);
  const [selectedVoicingId, setSelectedVoicingId] = useState('inv-0');

  // Practice Playback & Metronome State
  const [isPlaying, setIsPlaying] = useState(false);
  const [isCountingIn, setIsCountingIn] = useState(false);
  const [countInBeat, setCountInBeat] = useState(-1);
  const [currentBeat, setCurrentBeat] = useState(-1);
  const [activeRhythmEventIdx, setActiveRhythmEventIdx] = useState<number | null>(null);
  const [metronomeEnabled, setMetronomeEnabled] = useState(true);
  const [accompEnabled, setAccompEnabled] = useState(true);
  const [loopEnabled, setLoopEnabled] = useState(false);
  const [soundPreset, setSoundPresetState] = useState<SoundPreset>(() => getSoundPreset());

  // Share Modal, New Blank Chart Modal & Toast
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [newBlankModalOpen, setNewBlankModalOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const rhythmTimersRef = useRef<number[]>([]);
  const nextBeatAudioTimeRef = useRef<number>(0);

  const handleChangeSoundPreset = useCallback((preset: SoundPreset) => {
    setSoundPreset(preset);
    setSoundPresetState(preset);
  }, []);

  const currentSong = charts.find((c) => c.id === currentSongId) || charts[0];

  // Persist to localStorage
  useEffect(() => {
    saveCharts(charts);
  }, [charts]);

  useEffect(() => {
    saveStudyLists(studyLists);
  }, [studyLists]);

  useEffect(() => {
    saveCustomChords(customChords);
  }, [customChords]);

  useEffect(() => {
    saveActiveChartId(currentSongId);
  }, [currentSongId]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 2400);
  }, []);

  const getBeatsPerBar = useCallback((timeSig: string) => {
    const num = parseInt((timeSig || '4/4').split('/')[0], 10);
    return isNaN(num) || num < 1 ? 4 : num;
  }, []);

  const beatsPerBar = getBeatsPerBar(currentSong.timeSig);

  // Refs for stable interval playback
  const playbackStateRef = useRef({
    song: currentSong,
    barIdx: selectedBarIdx,
    subIdx: selectedChordSubIdx,
    beat: currentBeat,
    isCountingIn,
    countInBeat,
    transposeOffset,
    voicingId: selectedVoicingId,
    metronomeEnabled,
    accompEnabled,
    loopEnabled,
    customChords,
  });

  playbackStateRef.current = {
    song: currentSong,
    barIdx: selectedBarIdx,
    subIdx: selectedChordSubIdx,
    beat: currentBeat,
    isCountingIn,
    countInBeat,
    transposeOffset,
    voicingId: selectedVoicingId,
    metronomeEnabled,
    accompEnabled,
    loopEnabled,
    customChords,
  };

  const clearRhythmTimers = useCallback(() => {
    rhythmTimersRef.current.forEach((id) => window.clearTimeout(id));
    rhythmTimersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearRhythmTimers();
  }, [clearRhythmTimers]);

  const stopPractice = useCallback(() => {
    clearRhythmTimers();
    stopAllAudio();
    setIsPlaying(false);
    setIsCountingIn(false);
    setCountInBeat(-1);
    setCurrentBeat(-1);
    setActiveRhythmEventIdx(null);
    setSelectedBarIdx(0);
    setSelectedChordSubIdx(0);
  }, [clearRhythmTimers]);

  const pausePractice = useCallback(() => {
    clearRhythmTimers();
    stopAllAudio();
    setIsPlaying(false);
    setIsCountingIn(false);
    setCountInBeat(-1);
    setCurrentBeat(-1);
    setActiveRhythmEventIdx(null);
  }, [clearRhythmTimers]);

  const scheduleVisual = useCallback((delaySec: number, fn: () => void) => {
    const delayMs = Math.round(Math.max(0, delaySec) * 1000);
    if (delayMs <= 4) {
      fn();
    } else {
      const tid = window.setTimeout(fn, delayMs);
      rhythmTimersRef.current.push(tid);
    }
  }, []);

  const triggerChordAudio = useCallback(
    (
      song: SongChart,
      barIdx: number,
      subIdx: number,
      offset: number,
      voicingId: string,
      customs: CustomChord[],
      durationSec = 0.95,
      delaySec = 0,
      gainScale = 1
    ) => {
      const resolved = resolveBarChordSymbol(song.bars, barIdx, subIdx);
      if (!resolved) return;
      const transposed = transposeSymbol(resolved, offset);
      const parsed = parseChord(transposed, customs);
      if (parsed) {
        const voiced = applyVoicing(parsed.notes, parsed.degrees, voicingId, parsed.bassSemitone);
        playNotes(voiced.notes, durationSec, delaySec, gainScale);
      }
    },
    []
  );

  const triggerBeatPlayback = useCallback(
    (
      song: SongChart,
      barIdx: number,
      beatIdx: number,
      beats: number,
      currentSubIdx: number,
      offset: number,
      voicingId: string,
      customs: CustomChord[],
      accompOn: boolean,
      beatDelaySec = 0
    ) => {
      const bar = song.bars[barIdx];
      if (!bar) return;

      const beatSec = 60 / (song.bpm || 80);

      if (bar.rhythm && bar.rhythm.length > 0) {
        const effectiveTimeSig = getEffectiveBarTimeSig(song.bars, barIdx, song.timeSig);
        const unitsPerBeat = getUnitsPerBeat(effectiveTimeSig);
        const beatStartUnit = beatIdx * unitsPerBeat;
        const beatEndUnit = (beatIdx + 1) * unitsPerBeat;
        const timeline = buildRhythmTimeline(song.bars, barIdx, effectiveTimeSig);

        const eventsInBeat = timeline.filter(
          (item) => item.startUnit >= beatStartUnit && item.startUnit < beatEndUnit
        );

        eventsInBeat.forEach((item) => {
          const offsetUnits = item.startUnit - beatStartUnit;
          const delaySec = beatDelaySec + (offsetUnits / unitsPerBeat) * beatSec;

          if (accompOn && !item.event.isRest && !item.isTiedContinuation && item.resolvedChord) {
            const transposed = transposeSymbol(item.resolvedChord, offset);
            const parsed = parseChord(transposed, customs);
            if (parsed) {
              const voiced = applyVoicing(parsed.notes, parsed.degrees, voicingId, parsed.bassSemitone);
              const soundDurationSec = Math.max(
                0.12,
                (item.soundingUnits / unitsPerBeat) * beatSec * 0.94
              );
              const gainScale = item.event.accent ? 1.28 : 1;
              playNotes(voiced.notes, soundDurationSec, delaySec, gainScale);
            }
          }

          scheduleVisual(delaySec, () => {
            setActiveRhythmEventIdx(item.index);
            if (item.event.chord) {
              const foundSub = bar.chords.indexOf(item.event.chord);
              if (foundSub >= 0) setSelectedChordSubIdx(foundSub);
            }
          });
        });
        return;
      }

      scheduleVisual(beatDelaySec, () => setActiveRhythmEventIdx(null));
      const chordDurationSec = Math.min(1.65, beatSec * (bar.chords.length > 1 ? 1.1 : 1.85));

      if (beatIdx === 0) {
        scheduleVisual(beatDelaySec, () => setSelectedChordSubIdx(0));
        if (accompOn) {
          triggerChordAudio(song, barIdx, 0, offset, voicingId, customs, chordDurationSec, beatDelaySec, 1);
        }
      } else if (bar.chords.length > 1) {
        const targetSub = Math.min(
          bar.chords.length - 1,
          Math.floor((beatIdx / beats) * bar.chords.length)
        );
        if (targetSub !== currentSubIdx) {
          playbackStateRef.current.subIdx = targetSub;
          scheduleVisual(beatDelaySec, () => setSelectedChordSubIdx(targetSub));
          if (accompOn) {
            triggerChordAudio(
              song,
              barIdx,
              targetSub,
              offset,
              voicingId,
              customs,
              chordDurationSec,
              beatDelaySec,
              0.96
            );
          }
        }
      }
    },
    [scheduleVisual, triggerChordAudio]
  );

  const scheduleSingleBeat = useCallback(
    (audioDelaySec: number): boolean => {
      const st = playbackStateRef.current;
      const beats = getBeatsPerBar(st.song.timeSig);

      if (st.isCountingIn) {
        const nextCount = st.countInBeat + 1;
        if (nextCount < beats) {
          playbackStateRef.current.countInBeat = nextCount;
          scheduleVisual(audioDelaySec, () => setCountInBeat(nextCount));
          playMetronomeClick(nextCount === 0, audioDelaySec);
          return true;
        }

        // Count-in complete -> start beat 0 of active bar
        playbackStateRef.current.isCountingIn = false;
        playbackStateRef.current.countInBeat = -1;
        playbackStateRef.current.beat = 0;
        playbackStateRef.current.subIdx = 0;

        scheduleVisual(audioDelaySec, () => {
          setIsCountingIn(false);
          setCountInBeat(-1);
          setCurrentBeat(0);
          setSelectedChordSubIdx(0);
        });

        triggerBeatPlayback(
          st.song,
          st.barIdx,
          0,
          beats,
          0,
          st.transposeOffset,
          st.voicingId,
          st.customChords,
          st.accompEnabled,
          audioDelaySec
        );
        if (st.metronomeEnabled) {
          playMetronomeClick(true, audioDelaySec);
        }
        return true;
      }

      let nextBeat = st.beat + 1;
      let nextBarIdx = st.barIdx;
      let currentSub = st.subIdx;

      if (nextBeat >= beats) {
        nextBeat = 0;
        if (st.barIdx + 1 < st.song.bars.length) {
          nextBarIdx = st.barIdx + 1;
        } else if (st.loopEnabled) {
          nextBarIdx = 0;
        } else {
          scheduleVisual(audioDelaySec, () => {
            setIsPlaying(false);
            setIsCountingIn(false);
            setCountInBeat(-1);
            setCurrentBeat(-1);
            setActiveRhythmEventIdx(null);
            setSelectedBarIdx(0);
            setSelectedChordSubIdx(0);
          });
          return false;
        }
        currentSub = 0;
        playbackStateRef.current.barIdx = nextBarIdx;
        playbackStateRef.current.subIdx = 0;
        playbackStateRef.current.beat = 0;

        scheduleVisual(audioDelaySec, () => {
          setSelectedBarIdx(nextBarIdx);
          setSelectedChordSubIdx(0);
          setCurrentBeat(0);
        });
      } else {
        playbackStateRef.current.beat = nextBeat;
        scheduleVisual(audioDelaySec, () => setCurrentBeat(nextBeat));
      }

      triggerBeatPlayback(
        st.song,
        nextBarIdx,
        nextBeat,
        beats,
        currentSub,
        st.transposeOffset,
        st.voicingId,
        st.customChords,
        st.accompEnabled,
        audioDelaySec
      );

      if (st.metronomeEnabled) {
        playMetronomeClick(nextBeat === 0, audioDelaySec);
      }
      return true;
    },
    [getBeatsPerBar, scheduleVisual, triggerBeatPlayback]
  );

  // Precision Web Audio lookahead scheduler (25ms tick, 100ms lookahead)
  useEffect(() => {
    if (!isPlaying) return;
    const lookaheadSec = 0.1;
    const id = window.setInterval(() => {
      const now = getAudioCurrentTime() ?? performance.now() / 1000;
      if (now - nextBeatAudioTimeRef.current > 0.45) {
        nextBeatAudioTimeRef.current = now;
      }
      while (nextBeatAudioTimeRef.current <= now + lookaheadSec) {
        const delaySec = Math.max(0, nextBeatAudioTimeRef.current - now);
        const keepGoing = scheduleSingleBeat(delaySec);
        if (!keepGoing) {
          window.clearInterval(id);
          return;
        }
        const bpm = playbackStateRef.current.song.bpm || 80;
        nextBeatAudioTimeRef.current += 60 / bpm;
      }
    }, 25);
    return () => window.clearInterval(id);
  }, [isPlaying, scheduleSingleBeat]);

  const handleTogglePlay = () => {
    if (isPlaying) {
      pausePractice();
    } else {
      clearRhythmTimers();
      setIsCountingIn(true);
      setCountInBeat(0);
      setCurrentBeat(-1);
      setActiveRhythmEventIdx(null);
      setSelectedChordSubIdx(0);
      playbackStateRef.current.isCountingIn = true;
      playbackStateRef.current.countInBeat = 0;
      playbackStateRef.current.beat = -1;
      playbackStateRef.current.subIdx = 0;
      // Trigger first count-in beat immediately on user gesture and anchor lookahead clock
      playMetronomeClick(true, 0);
      const now = getAudioCurrentTime() ?? performance.now() / 1000;
      nextBeatAudioTimeRef.current = now + 60 / (currentSong.bpm || 80);
      setIsPlaying(true);
    }
  };

  const spaceShortcutRef = useRef({
    togglePlay: handleTogglePlay,
    view,
    shareModalOpen,
  });
  spaceShortcutRef.current = {
    togglePlay: handleTogglePlay,
    view,
    shareModalOpen,
  };

  useEffect(() => {
    const isTextElement = (el: HTMLElement | null) =>
      Boolean(
        el &&
          ((el.tagName === 'INPUT' &&
            !['button', 'checkbox', 'radio', 'range', 'submit', 'reset'].includes(
              (el as HTMLInputElement).type
            )) ||
            el.tagName === 'TEXTAREA' ||
            el.tagName === 'SELECT' ||
            el.isContentEditable)
      );

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && e.key !== ' ') return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const { view: curView, shareModalOpen: modalOpen, togglePlay } = spaceShortcutRef.current;
      if (curView !== 'workspace' || modalOpen) return;
      if (isTextElement(document.activeElement as HTMLElement | null)) return;

      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) {
        togglePlay();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && e.key !== ' ') return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const { view: curView, shareModalOpen: modalOpen } = spaceShortcutRef.current;
      if (curView !== 'workspace' || modalOpen) return;
      if (isTextElement(document.activeElement as HTMLElement | null)) return;

      e.preventDefault();
      e.stopPropagation();
    };

    window.addEventListener('keydown', onKeyDown, { capture: true });
    window.addEventListener('keyup', onKeyUp, { capture: true });
    return () => {
      window.removeEventListener('keydown', onKeyDown, { capture: true });
      window.removeEventListener('keyup', onKeyUp, { capture: true });
    };
  }, []);

  // Song Actions
  const handleSelectSong = (songId: string) => {
    stopPractice();
    setCurrentSongId(songId);
    setTransposeOffset(0);
    setSelectedBarIdx(0);
    setSelectedChordSubIdx(0);
    setSelectedVoicingId('inv-0');
    setView('workspace');
  };

  const handleNewBlankSong = () => {
    setNewBlankModalOpen(true);
  };

  const handleConfirmNewBlankSong = (barCount: number) => {
    stopPractice();
    const blank = createBlankChart(barCount);
    setCharts((prev) => [blank, ...prev]);
    setCurrentSongId(blank.id);
    setTransposeOffset(0);
    setSelectedBarIdx(0);
    setSelectedChordSubIdx(0);
    setSelectedVoicingId('inv-0');
    setView('workspace');
    setNewBlankModalOpen(false);
    showToast(
      `Nova cifra criada com ${barCount} ${barCount === 1 ? 'compasso vazio' : 'compassos vazios'}!`
    );
  };

  const handleUpdateCurrentSong = (updater: (prev: SongChart) => SongChart) => {
    setCharts((prev) =>
      prev.map((c) => (c.id === currentSong.id ? updater(c) : c))
    );
  };

  const handleSaveChart = () => {
    const cleanTitle = currentSong.title.trim() || 'Sem título';
    if (transposeOffset !== 0) {
      // Bake transposition into saved chart
      const bakedKey = transposeSymbol(currentSong.key, transposeOffset);
      const bakedBars = currentSong.bars.map((b) => ({
        ...b,
        chords: b.chords.map((ch) => transposeSymbol(ch, transposeOffset)),
        rhythm: b.rhythm?.map((ev) =>
          ev.chord ? { ...ev, chord: transposeSymbol(ev.chord, transposeOffset) } : ev
        ),
      }));
      handleUpdateCurrentSong((prev) => ({
        ...prev,
        title: cleanTitle,
        key: bakedKey,
        bars: bakedBars,
        updatedAt: 'Agora',
      }));
      setTransposeOffset(0);
    } else {
      handleUpdateCurrentSong((prev) => ({
        ...prev,
        title: cleanTitle,
        updatedAt: 'Agora',
      }));
    }
    showToast(`Cifra "${cleanTitle}" salva!`);
  };

  // Library Actions
  const handleToggleFavorite = (chartId: string) => {
    const target = charts.find((c) => c.id === chartId);
    if (!target) return;
    const nextFav = !target.favorite;
    setCharts((prev) =>
      prev.map((c) => (c.id === chartId ? { ...c, favorite: nextFav } : c))
    );
    showToast(
      nextFav
        ? `${target.title} adicionada às favoritas`
        : `${target.title} removida das favoritas`
    );
  };

  const handleToggleChartInList = (chartId: string, listId: string) => {
    const chart = charts.find((c) => c.id === chartId);
    const listName = studyLists.find((l) => l.id === listId)?.name || 'lista';
    if (!chart) return;
    const exists = chart.lists.includes(listId);
    setCharts((prev) =>
      prev.map((c) =>
        c.id === chartId
          ? {
              ...c,
              lists: exists ? c.lists.filter((id) => id !== listId) : [...c.lists, listId],
            }
          : c
      )
    );
    showToast(
      exists
        ? `${chart.title} removida de ${listName}`
        : `${chart.title} adicionada a ${listName}`
    );
  };

  const handleCreateStudyList = (name: string) => {
    const newList: StudyList = {
      id: `list-${Date.now()}`,
      name,
      icon: 'queue_music',
      desc: `Lista personalizada de estudo: ${name}.`,
    };
    setStudyLists((prev) => [...prev, newList]);
    showToast(`Lista "${name}" criada!`);
  };

  const handleDeleteChart = (chartId: string) => {
    if (charts.length <= 1) return;
    const target = charts.find((c) => c.id === chartId);
    const remaining = charts.filter((c) => c.id !== chartId);
    setCharts(remaining);
    if (currentSongId === chartId && remaining[0]) {
      setCurrentSongId(remaining[0].id);
    }
    if (target) showToast(`Cifra "${target.title}" removida.`);
  };

  const handleAddCustomChord = (chord: CustomChord) => {
    setCustomChords((prev) => {
      const filtered = prev.filter((c) => c.symbol.toLowerCase() !== chord.symbol.toLowerCase());
      return [chord, ...filtered];
    });
  };

  const handleDeleteCustomChord = (symbol: string) => {
    setCustomChords((prev) => prev.filter((c) => c.symbol !== symbol));
    showToast(`Acorde ${symbol} removido do dicionário.`);
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-background text-light-on-surface font-body">
      <StudioHeader
        view={view}
        onNavigate={(nextView) => {
          if (nextView === 'library') pausePractice();
          setView(nextView);
        }}
        charts={charts}
        currentSong={currentSong}
        transposeOffset={transposeOffset}
        onSelectSong={handleSelectSong}
        onNewBlankSong={handleNewBlankSong}
        onTranspose={(delta) => setTransposeOffset((prev) => prev + delta)}
        onBpmChange={(bpm) => handleUpdateCurrentSong((prev) => ({ ...prev, bpm }))}
        onTimeSigChange={(timeSig) =>
          handleUpdateCurrentSong((prev) => {
            const nextBars = [...prev.bars];
            if (nextBars[0]) {
              nextBars[0] = { ...nextBars[0], timeSig };
            }
            return { ...prev, timeSig, bars: nextBars };
          })
        }
        onSaveChart={handleSaveChart}
        onOpenShareModal={() => setShareModalOpen(true)}
      />

      {view === 'workspace' ? (
        <>
          <WorkspaceView
            song={currentSong}
            transposeOffset={transposeOffset}
            selectedBarIdx={Math.min(selectedBarIdx, currentSong.bars.length - 1)}
            selectedChordSubIdx={selectedChordSubIdx}
            isPlaying={isPlaying}
            isCountingIn={isCountingIn}
            countInBeat={countInBeat}
            currentBeat={currentBeat}
            activeRhythmEventIdx={activeRhythmEventIdx}
            beatsPerBar={beatsPerBar}
            metronomeEnabled={metronomeEnabled}
            accompEnabled={accompEnabled}
            loopEnabled={loopEnabled}
            customChords={customChords}
            selectedVoicingId={selectedVoicingId}
            soundPreset={soundPreset}
            onChangeSoundPreset={handleChangeSoundPreset}
            onSelectBar={(barIdx, subIdx = 0) => {
              setSelectedBarIdx(barIdx);
              setSelectedChordSubIdx(subIdx);
            }}
            onUpdateSong={handleUpdateCurrentSong}
            onTogglePlay={handleTogglePlay}
            onPausePlayback={pausePractice}
            onStop={stopPractice}
            onToggleMetronome={() => setMetronomeEnabled((v) => !v)}
            onToggleAccomp={() => setAccompEnabled((v) => !v)}
            onToggleLoop={() => setLoopEnabled((v) => !v)}
            onSelectVoicing={setSelectedVoicingId}
            onAddCustomChord={handleAddCustomChord}
            onDeleteCustomChord={handleDeleteCustomChord}
            onShowToast={showToast}
          />

          <MobilePracticeView
            charts={charts}
            song={currentSong}
            transposeOffset={transposeOffset}
            selectedBarIdx={Math.min(selectedBarIdx, currentSong.bars.length - 1)}
            selectedChordSubIdx={selectedChordSubIdx}
            isPlaying={isPlaying}
            isCountingIn={isCountingIn}
            countInBeat={countInBeat}
            currentBeat={currentBeat}
            activeRhythmEventIdx={activeRhythmEventIdx}
            beatsPerBar={beatsPerBar}
            metronomeEnabled={metronomeEnabled}
            accompEnabled={accompEnabled}
            customChords={customChords}
            selectedVoicingId={selectedVoicingId}
            soundPreset={soundPreset}
            onChangeSoundPreset={handleChangeSoundPreset}
            onSelectSong={handleSelectSong}
            onNavigateLibrary={() => {
              pausePractice();
              setView('library');
            }}
            onOpenShareModal={() => setShareModalOpen(true)}
            onTranspose={(delta) => setTransposeOffset((prev) => prev + delta)}
            onBpmChange={(bpm) => handleUpdateCurrentSong((prev) => ({ ...prev, bpm }))}
            onSelectBar={(barIdx, subIdx = 0) => {
              setSelectedBarIdx(barIdx);
              setSelectedChordSubIdx(subIdx);
            }}
            onCycleVoicing={(optionIds) => {
              const curIdx = optionIds.indexOf(selectedVoicingId);
              const nextId = optionIds[(curIdx + 1) % optionIds.length] || 'inv-0';
              setSelectedVoicingId(nextId);
            }}
            onTogglePlay={handleTogglePlay}
            onStop={stopPractice}
            onToggleMetronome={() => setMetronomeEnabled((v) => !v)}
            onToggleAccomp={() => setAccompEnabled((v) => !v)}
          />
        </>
      ) : (
        <LibraryView
          charts={charts}
          studyLists={studyLists}
          onOpenChart={handleSelectSong}
          onToggleFavorite={handleToggleFavorite}
          onToggleChartInList={handleToggleChartInList}
          onCreateStudyList={handleCreateStudyList}
          onDeleteChart={handleDeleteChart}
        />
      )}

      <ShareExportModal
        isOpen={shareModalOpen}
        song={currentSong}
        transposeOffset={transposeOffset}
        customChords={customChords}
        onClose={() => setShareModalOpen(false)}
        onShowToast={showToast}
      />

      <NewBlankChartModal
        isOpen={newBlankModalOpen}
        onClose={() => setNewBlankModalOpen(false)}
        onConfirm={handleConfirmNewBlankSong}
      />

      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 right-6 z-50 px-gutter-md py-gutter-sm rounded bg-light-on-surface text-light-surface-container-lowest font-label text-label-lg"
        >
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
}
