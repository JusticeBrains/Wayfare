import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2, Pause, Play, SkipForward } from "lucide-react";
import { ComposerPanel, type ComposePayload } from "./components/ComposerPanel";
import { Header, type ActiveView } from "./components/Header";
import { PlayerStage } from "./components/PlayerStage";
import { QueuePanel } from "./components/QueuePanel";
import { TranscriptView } from "./components/TranscriptView";
import {
  formatDuration,
  INITIAL_BRIEFINGS,
  pickCoverForCategory,
} from "./data/samples";
import {
  base64ToWavBlob,
  deleteChapterAudio,
  getChapterAudio,
  listCachedChapterIds,
  saveChapterAudio,
  triggerAudioDownload,
} from "./lib/audioStore";
import {
  prepareBriefingRequest,
  synthesizeChapterRequest,
} from "./lib/briefingApi";
import {
  PLAYBACK_SPEEDS,
  type Briefing,
  type Chapter,
  type DialogueTurn,
  type PlaybackSpeed,
} from "./types/briefing";

const STORAGE_KEY_BRIEFINGS = "wayfare_briefings_v1";
const STORAGE_KEY_PREFS = "wayfare_prefs_v1";
const BAR_COUNT = 24;
const IDLE_BARS = Array.from({ length: BAR_COUNT }, () => 0.14);

interface StoredPrefs {
  playbackSpeed: PlaybackSpeed;
  autoAdvance: boolean;
  volume: number;
  activeBriefingId: string | null;
  activeChapterIndex: number;
}

function loadInitialBriefings(): Briefing[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_BRIEFINGS);
    if (!raw) return INITIAL_BRIEFINGS;
    const parsed = JSON.parse(raw) as Briefing[];
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    return INITIAL_BRIEFINGS;
  } catch {
    return INITIAL_BRIEFINGS;
  }
}

function loadInitialPrefs(): StoredPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PREFS);
    if (!raw) {
      return {
        playbackSpeed: 1,
        autoAdvance: true,
        volume: 0.9,
        activeBriefingId: INITIAL_BRIEFINGS[0]?.id || null,
        activeChapterIndex: 0,
      };
    }
    const parsed = JSON.parse(raw) as Partial<StoredPrefs>;
    const validSpeed = PLAYBACK_SPEEDS.includes(
      parsed.playbackSpeed as PlaybackSpeed
    )
      ? (parsed.playbackSpeed as PlaybackSpeed)
      : 1;
    return {
      playbackSpeed: validSpeed,
      autoAdvance: parsed.autoAdvance ?? true,
      volume:
        typeof parsed.volume === "number"
          ? Math.max(0, Math.min(1, parsed.volume))
          : 0.9,
      activeBriefingId: parsed.activeBriefingId ?? INITIAL_BRIEFINGS[0]?.id ?? null,
      activeChapterIndex:
        typeof parsed.activeChapterIndex === "number"
          ? Math.max(0, parsed.activeChapterIndex)
          : 0,
    };
  } catch {
    return {
      playbackSpeed: 1,
      autoAdvance: true,
      volume: 0.9,
      activeBriefingId: INITIAL_BRIEFINGS[0]?.id || null,
      activeChapterIndex: 0,
    };
  }
}

function parseDialogueFromText(text: string): DialogueTurn[] | undefined {
  const lines = text
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  const turns: DialogueTurn[] = [];
  for (const line of lines) {
    const match = line.match(/^(Alex|Sam):\s*(.+)$/i);
    if (match) {
      turns.push({
        speaker: match[1].toLowerCase() === "sam" ? "Sam" : "Alex",
        text: match[2].trim(),
      });
    }
  }
  return turns.length >= 2 ? turns : undefined;
}

export default function App() {
  const initialPrefs = useMemo(() => loadInitialPrefs(), []);
  const [briefings, setBriefings] = useState<Briefing[]>(loadInitialBriefings);
  const [activeView, setActiveView] = useState<ActiveView>("playlist");
  const [activeBriefingId, setActiveBriefingId] = useState<string | null>(
    initialPrefs.activeBriefingId
  );
  const [activeChapterIndex, setActiveChapterIndex] = useState<number>(
    initialPrefs.activeChapterIndex
  );
  const [playbackSpeed, setPlaybackSpeed] = useState<PlaybackSpeed>(
    initialPrefs.playbackSpeed
  );
  const [autoAdvance, setAutoAdvance] = useState<boolean>(
    initialPrefs.autoAdvance
  );
  const [volume, setVolume] = useState<number>(initialPrefs.volume);
  const [isMuted, setIsMuted] = useState<boolean>(false);

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [visualizerLevels, setVisualizerLevels] = useState<number[]>(IDLE_BARS);

  const [synthesizingChapterId, setSynthesizingChapterId] = useState<
    string | null
  >(null);
  const [isBatchSynthesizing, setIsBatchSynthesizing] =
    useState<boolean>(false);
  const [isComposing, setIsComposing] = useState<boolean>(false);
  const [composeStatus, setComposeStatus] = useState<string | null>(null);
  const [playerError, setPlayerError] = useState<string | null>(null);
  const [composeError, setComposeError] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const activeObjectUrlRef = useRef<string | null>(null);
  const loadedChapterIdRef = useRef<string | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);

  // Sync briefings to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_BRIEFINGS, JSON.stringify(briefings));
    } catch {
      // Ignore quota errors on metadata persistence
    }
  }, [briefings]);

  // Sync user preferences to localStorage
  useEffect(() => {
    try {
      const prefs: StoredPrefs = {
        playbackSpeed,
        autoAdvance,
        volume,
        activeBriefingId,
        activeChapterIndex,
      };
      localStorage.setItem(STORAGE_KEY_PREFS, JSON.stringify(prefs));
    } catch {
      // Ignore storage errors
    }
  }, [playbackSpeed, autoAdvance, volume, activeBriefingId, activeChapterIndex]);

  // Reconcile cached WAV chapter IDs from IndexedDB on initial mount
  useEffect(() => {
    let cancelled = false;
    listCachedChapterIds()
      .then((cachedIds) => {
        if (cancelled) return;
        setBriefings((prev) =>
          prev.map((b) => ({
            ...b,
            chapters: b.chapters.map((ch) => ({
              ...ch,
              audioReady: cachedIds.has(ch.id),
            })),
          }))
        );
      })
      .catch(() => {
        // IndexedDB unavailable; keep in-memory state
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Derive active briefing and chapter cleanly
  const activeBriefing = useMemo(() => {
    if (briefings.length === 0) return null;
    const found = briefings.find((b) => b.id === activeBriefingId);
    if (found) return found;
    return briefings.find((b) => !b.archived) || briefings[0];
  }, [briefings, activeBriefingId]);

  const safeChapterIndex = useMemo(() => {
    if (!activeBriefing || activeBriefing.chapters.length === 0) return 0;
    return Math.min(activeChapterIndex, activeBriefing.chapters.length - 1);
  }, [activeBriefing, activeChapterIndex]);

  const activeChapter: Chapter | null =
    activeBriefing?.chapters[safeChapterIndex] || null;

  // Keep activeBriefingId aligned if selected item was removed
  useEffect(() => {
    if (activeBriefing && activeBriefing.id !== activeBriefingId) {
      setActiveBriefingId(activeBriefing.id);
      setActiveChapterIndex(0);
    }
  }, [activeBriefing, activeBriefingId]);

  // Clean up object URL and animation frame on unmount
  useEffect(() => {
    return () => {
      if (activeObjectUrlRef.current) {
        URL.revokeObjectURL(activeObjectUrlRef.current);
      }
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  // Sync audio element playback speed and volume
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.playbackRate = playbackSpeed;
    // Preserve natural vocal pitch when speeding up commute narration
    const pitchAudio = audio as HTMLAudioElement & {
      preservesPitch?: boolean;
      webkitPreservesPitch?: boolean;
    };
    if (typeof pitchAudio.preservesPitch === "boolean") {
      pitchAudio.preservesPitch = true;
    }
    if (typeof pitchAudio.webkitPreservesPitch === "boolean") {
      pitchAudio.webkitPreservesPitch = true;
    }
  }, [playbackSpeed]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = isMuted ? 0 : volume;
  }, [volume, isMuted]);

  // Real Web Audio API analyser loop when playing
  const ensureAnalyser = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || analyserRef.current) return;
    try {
      const AudioContextCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioContextCtor) return;
      const ctx = new AudioContextCtor();
      const source = ctx.createMediaElementSource(audio);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.78;
      source.connect(analyser);
      analyser.connect(ctx.destination);
      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
    } catch {
      // Fallback gracefully if AudioContext cannot connect
    }
  }, []);

  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      setVisualizerLevels(IDLE_BARS);
      return;
    }

    const tick = () => {
      const analyser = analyserRef.current;
      if (analyser) {
        const data = new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteFrequencyData(data);
        const levels: number[] = [];
        const step = Math.max(1, Math.floor(data.length / BAR_COUNT));
        for (let i = 0; i < BAR_COUNT; i++) {
          const val = data[Math.min(data.length - 1, i * step)] / 255;
          levels.push(Math.max(0.14, val));
        }
        setVisualizerLevels(levels);
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [isPlaying]);

  // Synthesize a single chapter via Gemini 3.8 TTS and store WAV blob in IndexedDB
  const synthesizeAndCacheChapter = useCallback(
    async (briefing: Briefing, chapter: Chapter): Promise<Blob> => {
      setSynthesizingChapterId(chapter.id);
      setPlayerError(null);
      try {
        const isDialogue =
          briefing.format === "dialogue" &&
          Array.isArray(chapter.dialogueTurns) &&
          chapter.dialogueTurns.length > 0;

        const { audioBase64, mimeType } = await synthesizeChapterRequest({
          mode: isDialogue ? "dialogue" : "single",
          text: chapter.narrationText,
          dialogueTurns: isDialogue ? chapter.dialogueTurns : undefined,
          voice: briefing.voice,
          secondVoice: briefing.secondVoice,
          style: briefing.narratorStyle,
        });

        // Unary Gemini 3.8 TTS returns a complete RIFF WAV file
        const wavBlob = base64ToWavBlob(audioBase64, mimeType);
        await saveChapterAudio(chapter.id, wavBlob);

        setBriefings((prev) =>
          prev.map((b) =>
            b.id !== briefing.id
              ? b
              : {
                  ...b,
                  chapters: b.chapters.map((ch) =>
                    ch.id === chapter.id ? { ...ch, audioReady: true } : ch
                  ),
                }
          )
        );
        return wavBlob;
      } finally {
        setSynthesizingChapterId((curr) => (curr === chapter.id ? null : curr));
      }
    },
    []
  );

  // Load chapter audio blob into the <audio> element and optionally play it
  const loadAndPlayChapter = useCallback(
    async (briefing: Briefing, chapterIndex: number, autoPlay: boolean) => {
      const chapter = briefing.chapters[chapterIndex];
      const audio = audioRef.current;
      if (!chapter || !audio) return;

      setPlayerError(null);
      setActiveBriefingId(briefing.id);
      setActiveChapterIndex(chapterIndex);

      try {
        let blob = await getChapterAudio(chapter.id);
        if (!blob) {
          if (!autoPlay) {
            // Just switch selection without forcing TTS yet
            audio.pause();
            setIsPlaying(false);
            setCurrentTime(0);
            setDuration(chapter.actualDurationSeconds || chapter.estimatedSeconds);
            loadedChapterIdRef.current = null;
            return;
          }
          blob = await synthesizeAndCacheChapter(briefing, chapter);
        }

        if (activeObjectUrlRef.current) {
          URL.revokeObjectURL(activeObjectUrlRef.current);
        }
        const url = URL.createObjectURL(blob);
        activeObjectUrlRef.current = url;
        loadedChapterIdRef.current = chapter.id;

        audio.src = url;
        audio.load();
        audio.playbackRate = playbackSpeed;
        audio.volume = isMuted ? 0 : volume;
        setCurrentTime(0);

        if (autoPlay) {
          ensureAnalyser();
          if (audioCtxRef.current?.state === "suspended") {
            await audioCtxRef.current.resume().catch(() => {});
          }
          await audio.play();
          setIsPlaying(true);
        } else {
          setIsPlaying(false);
        }
      } catch (err) {
        setIsPlaying(false);
        setPlayerError(
          err instanceof Error
            ? err.message
            : "Could not synthesize or play chapter narration."
        );
      }
    },
    [ensureAnalyser, isMuted, playbackSpeed, synthesizeAndCacheChapter, volume]
  );

  // Toggle Play / Pause on active chapter
  const handleTogglePlay = useCallback(async () => {
    if (!activeBriefing || !activeChapter || !audioRef.current) return;
    const audio = audioRef.current;

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
      return;
    }

    if (loadedChapterIdRef.current === activeChapter.id && audio.src) {
      try {
        ensureAnalyser();
        if (audioCtxRef.current?.state === "suspended") {
          await audioCtxRef.current.resume().catch(() => {});
        }
        audio.playbackRate = playbackSpeed;
        await audio.play();
        setIsPlaying(true);
      } catch (err) {
        setPlayerError(
          err instanceof Error ? err.message : "Unable to resume playback."
        );
      }
      return;
    }

    await loadAndPlayChapter(activeBriefing, safeChapterIndex, true);
  }, [
    activeBriefing,
    activeChapter,
    ensureAnalyser,
    isPlaying,
    loadAndPlayChapter,
    playbackSpeed,
    safeChapterIndex,
  ]);

  // Advance to next chapter or next queued briefing
  const handleNextTrack = useCallback(
    async (forcePlay = false) => {
      if (!activeBriefing) return;
      const shouldPlay = forcePlay || isPlaying;

      if (safeChapterIndex + 1 < activeBriefing.chapters.length) {
        await loadAndPlayChapter(activeBriefing, safeChapterIndex + 1, shouldPlay);
        return;
      }

      const activeQueue = briefings.filter((b) => !b.archived);
      const currentQueuePos = activeQueue.findIndex(
        (b) => b.id === activeBriefing.id
      );
      if (currentQueuePos >= 0 && currentQueuePos + 1 < activeQueue.length) {
        const nextBriefing = activeQueue[currentQueuePos + 1];
        await loadAndPlayChapter(nextBriefing, 0, shouldPlay);
      } else {
        setIsPlaying(false);
      }
    },
    [activeBriefing, briefings, isPlaying, loadAndPlayChapter, safeChapterIndex]
  );

  const handlePrevTrack = useCallback(async () => {
    if (!activeBriefing || !audioRef.current) return;
    // If more than 3 seconds into chapter, restart current chapter
    if (audioRef.current.currentTime > 3) {
      audioRef.current.currentTime = 0;
      setCurrentTime(0);
      return;
    }
    if (safeChapterIndex > 0) {
      await loadAndPlayChapter(activeBriefing, safeChapterIndex - 1, isPlaying);
      return;
    }
    const activeQueue = briefings.filter((b) => !b.archived);
    const currentQueuePos = activeQueue.findIndex(
      (b) => b.id === activeBriefing.id
    );
    if (currentQueuePos > 0) {
      const prevBriefing = activeQueue[currentQueuePos - 1];
      await loadAndPlayChapter(
        prevBriefing,
        prevBriefing.chapters.length - 1,
        isPlaying
      );
    }
  }, [
    activeBriefing,
    briefings,
    isPlaying,
    loadAndPlayChapter,
    safeChapterIndex,
  ]);

  // Handle chapter completion and auto-advance
  const handleAudioEnded = useCallback(() => {
    setIsPlaying(false);
    if (!activeBriefing || !activeChapter) return;

    setBriefings((prev) =>
      prev.map((b) =>
        b.id !== activeBriefing.id
          ? b
          : {
              ...b,
              chapters: b.chapters.map((ch) =>
                ch.id === activeChapter.id ? { ...ch, completed: true } : ch
              ),
            }
      )
    );

    if (autoAdvance) {
      void handleNextTrack(true);
    }
  }, [activeBriefing, activeChapter, autoAdvance, handleNextTrack]);

  // Seek and relative skip
  const handleSeek = useCallback((timeSeconds: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration)) return;
    const clamped = Math.max(0, Math.min(audio.duration, timeSeconds));
    audio.currentTime = clamped;
    setCurrentTime(clamped);
  }, []);

  const handleSkipRelative = useCallback((deltaSeconds: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration)) return;
    const target = Math.max(
      0,
      Math.min(audio.duration, audio.currentTime + deltaSeconds)
    );
    audio.currentTime = target;
    setCurrentTime(target);
  }, []);

  // Keyboard shortcuts for listening
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.code === "Space") {
        e.preventDefault();
        void handleTogglePlay();
      } else if (e.code === "ArrowLeft") {
        e.preventDefault();
        handleSkipRelative(-15);
      } else if (e.code === "ArrowRight") {
        e.preventDefault();
        handleSkipRelative(30);
      } else if (e.key === "[" || e.key === "]") {
        const idx = PLAYBACK_SPEEDS.indexOf(playbackSpeed);
        if (e.key === "[" && idx > 0) {
          setPlaybackSpeed(PLAYBACK_SPEEDS[idx - 1]);
        } else if (e.key === "]" && idx < PLAYBACK_SPEEDS.length - 1) {
          setPlaybackSpeed(PLAYBACK_SPEEDS[idx + 1]);
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleSkipRelative, handleTogglePlay, playbackSpeed]);

  // Batch render all unrendered chapters in a briefing
  const handleSynthesizeAllChapters = useCallback(
    async (briefingId: string) => {
      const target = briefings.find((b) => b.id === briefingId);
      if (!target || isBatchSynthesizing) return;

      setIsBatchSynthesizing(true);
      setPlayerError(null);
      try {
        for (const chapter of target.chapters) {
          const cached = await getChapterAudio(chapter.id);
          if (!cached) {
            await synthesizeAndCacheChapter(target, chapter);
          }
        }
      } catch (err) {
        setPlayerError(
          err instanceof Error
            ? err.message
            : "Stopped while synthesizing chapters."
        );
      } finally {
        setIsBatchSynthesizing(false);
      }
    },
    [briefings, isBatchSynthesizing, synthesizeAndCacheChapter]
  );

  // Download active chapter WAV
  const handleDownloadChapter = useCallback(async () => {
    if (!activeBriefing || !activeChapter) return;
    const blob = await getChapterAudio(activeChapter.id);
    if (!blob) return;
    triggerAudioDownload(
      blob,
      `${activeBriefing.title}-ch${safeChapterIndex + 1}-${activeChapter.title}`
    );
  }, [activeBriefing, activeChapter, safeChapterIndex]);

  // Edit chapter transcript & re-synthesize
  const handleUpdateAndResynthesize = useCallback(
    async (briefingId: string, chapterId: string, newNarrationText: string) => {
      const targetBriefing = briefings.find((b) => b.id === briefingId);
      const targetChapter = targetBriefing?.chapters.find(
        (c) => c.id === chapterId
      );
      if (!targetBriefing || !targetChapter) return;

      const updatedTurns =
        targetBriefing.format === "dialogue"
          ? parseDialogueFromText(newNarrationText)
          : undefined;
      const wordCount = newNarrationText.split(/\s+/).filter(Boolean).length;
      const updatedChapter: Chapter = {
        ...targetChapter,
        narrationText: newNarrationText,
        dialogueTurns: updatedTurns,
        estimatedSeconds: Math.max(12, Math.round(wordCount / 2.5)),
        actualDurationSeconds: undefined,
        audioReady: false,
      };

      setBriefings((prev) =>
        prev.map((b) =>
          b.id !== briefingId
            ? b
            : {
                ...b,
                chapters: b.chapters.map((c) =>
                  c.id === chapterId ? updatedChapter : c
                ),
              }
        )
      );

      await deleteChapterAudio(chapterId).catch(() => {});
      const updatedBriefing: Briefing = {
        ...targetBriefing,
        chapters: targetBriefing.chapters.map((c) =>
          c.id === chapterId ? updatedChapter : c
        ),
      };

      try {
        await synthesizeAndCacheChapter(updatedBriefing, updatedChapter);
        if (loadedChapterIdRef.current === chapterId) {
          loadedChapterIdRef.current = null;
        }
      } catch (err) {
        setPlayerError(
          err instanceof Error
            ? err.message
            : "Saved script, but audio re-synthesis failed."
        );
      }
    },
    [briefings, synthesizeAndCacheChapter]
  );

  // Compose a brand new briefing from pasted article/research notes
  const handleComposeBriefing = useCallback(
    async (payload: ComposePayload) => {
      setIsComposing(true);
      setComposeError(null);
      setComposeStatus("Structuring spoken chapters...");

      try {
        const prepared = await prepareBriefingRequest({
          rawText: payload.rawText,
          customTitle: payload.customTitle || undefined,
          format: payload.format,
          narratorStyle: payload.narratorStyle,
        });

        const briefingId = `briefing-${Date.now()}`;
        const wordCount = payload.rawText.split(/\s+/).filter(Boolean).length;
        const chapters: Chapter[] = prepared.chapters.map((ch, idx) => ({
          id: `${briefingId}-ch-${idx + 1}`,
          title: ch.title,
          narrationText: ch.narrationText,
          dialogueTurns: ch.dialogueTurns,
          estimatedSeconds: ch.estimatedSeconds,
          audioReady: false,
          completed: false,
        }));

        const newBriefing: Briefing = {
          id: briefingId,
          title: prepared.title,
          category: prepared.category,
          summary: prepared.summary,
          takeaways: prepared.takeaways,
          format: payload.format,
          voice: payload.voice,
          secondVoice:
            payload.format === "dialogue" ? payload.secondVoice : undefined,
          narratorStyle: payload.narratorStyle,
          coverImage: pickCoverForCategory(prepared.category, briefings.length),
          createdAt: new Date().toISOString(),
          archived: false,
          sourceWordCount: wordCount,
          chapters,
        };

        // Synthesize chapter audio immediately if checked
        if (payload.synthesizeImmediately) {
          for (let i = 0; i < newBriefing.chapters.length; i++) {
            const chapter = newBriefing.chapters[i];
            setComposeStatus(
              `Narrating chapter ${i + 1} of ${newBriefing.chapters.length}...`
            );
            const isDialogue =
              newBriefing.format === "dialogue" &&
              Array.isArray(chapter.dialogueTurns) &&
              chapter.dialogueTurns.length > 0;

            const { audioBase64, mimeType } = await synthesizeChapterRequest({
              mode: isDialogue ? "dialogue" : "single",
              text: chapter.narrationText,
              dialogueTurns: isDialogue ? chapter.dialogueTurns : undefined,
              voice: newBriefing.voice,
              secondVoice: newBriefing.secondVoice,
              style: newBriefing.narratorStyle,
            });
            const blob = base64ToWavBlob(audioBase64, mimeType);
            await saveChapterAudio(chapter.id, blob);
            chapter.audioReady = true;
          }
        }

        setBriefings((prev) => [newBriefing, ...prev]);
        setActiveBriefingId(newBriefing.id);
        setActiveChapterIndex(0);
        setActiveView("playlist");

        // Preload chapter 1 cleanly into player (auto-playing if user clicked synthesize)
        await loadAndPlayChapter(newBriefing, 0, payload.synthesizeImmediately);
      } catch (err) {
        setComposeError(
          err instanceof Error
            ? err.message
            : "Could not create audio briefing from this text."
        );
      } finally {
        setIsComposing(false);
        setComposeStatus(null);
      }
    },
    [briefings.length, loadAndPlayChapter]
  );

  // Queue management actions
  const handleSelectBriefing = useCallback(
    (briefingId: string) => {
      const target = briefings.find((b) => b.id === briefingId);
      if (!target) return;
      if (target.id === activeBriefing?.id) {
        setActiveView("playlist");
        return;
      }
      audioRef.current?.pause();
      setIsPlaying(false);
      loadedChapterIdRef.current = null;
      setCurrentTime(0);
      setDuration(
        target.chapters[0]?.actualDurationSeconds ||
          target.chapters[0]?.estimatedSeconds ||
          0
      );
      setActiveBriefingId(target.id);
      setActiveChapterIndex(0);
      setActiveView("playlist");
    },
    [activeBriefing?.id, briefings]
  );

  const handleMoveBriefing = useCallback(
    (briefingId: string, direction: "up" | "down") => {
      setBriefings((prev) => {
        const activeList = prev.filter((b) => !b.archived);
        const archivedList = prev.filter((b) => b.archived);
        const idx = activeList.findIndex((b) => b.id === briefingId);
        if (idx === -1) return prev;
        const swapIdx = direction === "up" ? idx - 1 : idx + 1;
        if (swapIdx < 0 || swapIdx >= activeList.length) return prev;
        const nextActive = [...activeList];
        const [moved] = nextActive.splice(idx, 1);
        nextActive.splice(swapIdx, 0, moved);
        return [...nextActive, ...archivedList];
      });
    },
    []
  );

  const handleToggleArchive = useCallback((briefingId: string) => {
    setBriefings((prev) =>
      prev.map((b) =>
        b.id === briefingId ? { ...b, archived: !b.archived } : b
      )
    );
  }, []);

  const handleDeleteBriefing = useCallback(
    (briefingId: string) => {
      const target = briefings.find((b) => b.id === briefingId);
      if (target) {
        for (const ch of target.chapters) {
          void deleteChapterAudio(ch.id).catch(() => {});
        }
      }
      if (activeBriefingId === briefingId) {
        audioRef.current?.pause();
        setIsPlaying(false);
        loadedChapterIdRef.current = null;
      }
      setBriefings((prev) => prev.filter((b) => b.id !== briefingId));
    },
    [activeBriefingId, briefings]
  );

  const showMiniBar =
    activeView !== "playlist" && activeBriefing !== null && activeChapter !== null;

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA] text-[#0F172A]">
      {/* Hidden persistent HTML5 Audio Engine */}
      <audio
        ref={audioRef}
        preload="metadata"
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          const actual = e.currentTarget.duration;
          if (Number.isFinite(actual) && actual > 0) {
            setDuration(actual);
            if (activeBriefing && activeChapter) {
              const rounded = Math.round(actual);
              if (activeChapter.actualDurationSeconds !== rounded) {
                setBriefings((prev) =>
                  prev.map((b) =>
                    b.id !== activeBriefing.id
                      ? b
                      : {
                          ...b,
                          chapters: b.chapters.map((ch) =>
                            ch.id === activeChapter.id
                              ? { ...ch, actualDurationSeconds: rounded }
                              : ch
                          ),
                        }
                  )
                );
              }
            }
          }
        }}
        onEnded={handleAudioEnded}
        onPause={() => setIsPlaying(false)}
        onPlay={() => setIsPlaying(true)}
      />

      <Header
        activeView={activeView}
        onSelectView={(view) => setActiveView(view)}
        onNewBriefing={() => setActiveView("compose")}
      />

      <main className="flex-1 max-w-[1360px] w-full mx-auto px-4 sm:px-8 py-6 sm:py-8">
        {activeView === "playlist" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            <div className="lg:col-span-8 space-y-6 min-w-0">
              <PlayerStage
                briefing={activeBriefing}
                activeChapter={activeChapter}
                activeChapterIndex={safeChapterIndex}
                isPlaying={isPlaying}
                isSynthesizingChapterId={synthesizingChapterId}
                currentTime={currentTime}
                duration={duration}
                playbackSpeed={playbackSpeed}
                volume={volume}
                isMuted={isMuted}
                autoAdvance={autoAdvance}
                visualizerLevels={visualizerLevels}
                errorMessage={playerError}
                onTogglePlay={() => void handleTogglePlay()}
                onSelectChapter={(idx, autoPlay) => {
                  if (activeBriefing) {
                    void loadAndPlayChapter(activeBriefing, idx, Boolean(autoPlay));
                  }
                }}
                onSeek={handleSeek}
                onSkipRelative={handleSkipRelative}
                onPrevTrack={() => void handlePrevTrack()}
                onNextTrack={() => void handleNextTrack(false)}
                onChangeSpeed={setPlaybackSpeed}
                onChangeVolume={(val) => {
                  setVolume(val);
                  if (val > 0 && isMuted) setIsMuted(false);
                }}
                onToggleMute={() => setIsMuted((m) => !m)}
                onToggleAutoAdvance={() => setAutoAdvance((a) => !a)}
                onDownloadChapter={() => void handleDownloadChapter()}
                onSynthesizeAllChapters={(id) =>
                  void handleSynthesizeAllChapters(id)
                }
                isBatchSynthesizing={isBatchSynthesizing}
                onOpenComposer={() => setActiveView("compose")}
                onDismissError={() => setPlayerError(null)}
              />

              <TranscriptView
                briefing={activeBriefing}
                activeChapter={activeChapter}
                activeChapterIndex={safeChapterIndex}
                isSynthesizing={
                  synthesizingChapterId === activeChapter?.id
                }
                onUpdateAndResynthesize={handleUpdateAndResynthesize}
              />
            </div>

            <div className="lg:col-span-4 min-w-0 lg:sticky lg:top-24">
              <QueuePanel
                briefings={briefings}
                activeBriefingId={activeBriefing?.id || null}
                playbackSpeed={playbackSpeed}
                showArchived={false}
                onSelectBriefing={handleSelectBriefing}
                onMoveBriefing={handleMoveBriefing}
                onToggleArchive={handleToggleArchive}
                onDeleteBriefing={handleDeleteBriefing}
                onOpenComposer={() => setActiveView("compose")}
              />
            </div>
          </div>
        )}

        {activeView === "compose" && (
          <div className="max-w-3xl mx-auto">
            <ComposerPanel
              playbackSpeed={playbackSpeed}
              isGenerating={isComposing}
              generationStatus={composeStatus}
              errorMessage={composeError}
              onSubmit={handleComposeBriefing}
              onCancel={() => setActiveView("playlist")}
            />
          </div>
        )}

        {activeView === "transcript" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            <div className="lg:col-span-8 min-w-0">
              <TranscriptView
                briefing={activeBriefing}
                activeChapter={activeChapter}
                activeChapterIndex={safeChapterIndex}
                isSynthesizing={
                  synthesizingChapterId === activeChapter?.id
                }
                onUpdateAndResynthesize={handleUpdateAndResynthesize}
              />
            </div>
            <div className="lg:col-span-4 min-w-0">
              <QueuePanel
                briefings={briefings}
                activeBriefingId={activeBriefing?.id || null}
                playbackSpeed={playbackSpeed}
                showArchived={false}
                onSelectBriefing={(id) => {
                  handleSelectBriefing(id);
                  setActiveView("transcript");
                }}
                onMoveBriefing={handleMoveBriefing}
                onToggleArchive={handleToggleArchive}
                onDeleteBriefing={handleDeleteBriefing}
                onOpenComposer={() => setActiveView("compose")}
              />
            </div>
          </div>
        )}

        {activeView === "archive" && (
          <div className="max-w-3xl mx-auto">
            <QueuePanel
              briefings={briefings}
              activeBriefingId={activeBriefing?.id || null}
              playbackSpeed={playbackSpeed}
              showArchived={true}
              onSelectBriefing={handleSelectBriefing}
              onMoveBriefing={handleMoveBriefing}
              onToggleArchive={handleToggleArchive}
              onDeleteBriefing={handleDeleteBriefing}
              onOpenComposer={() => setActiveView("compose")}
            />
          </div>
        )}
      </main>

      {/* Compact Persistent Listening Bar when navigating off Playlist */}
      {showMiniBar && (
        <div className="sticky bottom-0 z-20 bg-white/95 backdrop-blur-sm border-t border-slate-200">
          <div className="max-w-[1360px] mx-auto px-4 sm:px-8 h-14 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => setActiveView("playlist")}
              className="min-w-0 text-left flex items-center gap-3 hover:opacity-85 transition-opacity"
            >
              <span className="text-xs font-mono tabular-nums text-[#1D4ED8] font-medium shrink-0">
                {String(safeChapterIndex + 1).padStart(2, "0")}/
                {String(activeBriefing.chapters.length).padStart(2, "0")}
              </span>
              <span className="text-sm font-medium text-slate-900 truncate">
                {activeChapter.title}
              </span>
              <span className="hidden md:inline text-xs text-slate-400 truncate">
                — {activeBriefing.title}
              </span>
            </button>

            <div className="flex items-center gap-3 shrink-0">
              <span className="hidden sm:inline text-xs font-mono tabular-nums text-slate-500">
                {formatDuration(currentTime)} /{" "}
                {formatDuration(
                  duration ||
                    activeChapter.actualDurationSeconds ||
                    activeChapter.estimatedSeconds
                )}
              </span>

              <button
                type="button"
                onClick={() => {
                  const idx = PLAYBACK_SPEEDS.indexOf(playbackSpeed);
                  const nextSpeed =
                    PLAYBACK_SPEEDS[(idx + 1) % PLAYBACK_SPEEDS.length];
                  setPlaybackSpeed(nextSpeed);
                }}
                aria-label="Cycle playback speed"
                className="px-2 py-1 text-xs font-mono tabular-nums font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap"
              >
                {playbackSpeed === 1 ? "1.0×" : `${playbackSpeed}×`}
              </button>

              <button
                type="button"
                onClick={() => void handleTogglePlay()}
                disabled={synthesizingChapterId === activeChapter.id}
                aria-label={isPlaying ? "Pause" : "Play"}
                className="w-9 h-9 rounded-full bg-[#1D4ED8] hover:bg-[#1E40AF] text-white flex items-center justify-center transition-colors"
              >
                {synthesizingChapterId === activeChapter.id ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : isPlaying ? (
                  <Pause className="w-4 h-4 fill-current" />
                ) : (
                  <Play className="w-4 h-4 fill-current translate-x-[0.5px]" />
                )}
              </button>

              <button
                type="button"
                onClick={() => void handleNextTrack(false)}
                aria-label="Next chapter"
                className="w-8 h-8 rounded-md flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
              >
                <SkipForward className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      <footer className="border-t border-slate-200/80 py-5 px-4 sm:px-8 text-xs text-slate-500">
        <div className="max-w-[1360px] mx-auto flex flex-wrap items-center justify-between gap-4">
          <span>Wayfare Commute Audio Studio</span>
          <span className="font-mono tabular-nums text-slate-400">
            Shortcuts: Space play/pause · ← −15s · → +30s · [ / ] speed
          </span>
        </div>
      </footer>
    </div>
  );
}
