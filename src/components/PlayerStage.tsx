import { useState } from "react";
import {
  Check,
  Download,
  Headphones,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from "lucide-react";
import { formatDuration } from "../data/samples";
import {
  PLAYBACK_SPEEDS,
  type Briefing,
  type Chapter,
  type PlaybackSpeed,
} from "../types/briefing";

interface PlayerStageProps {
  briefing: Briefing | null;
  activeChapter: Chapter | null;
  activeChapterIndex: number;
  isPlaying: boolean;
  isSynthesizingChapterId: string | null;
  currentTime: number;
  duration: number;
  playbackSpeed: PlaybackSpeed;
  volume: number;
  isMuted: boolean;
  autoAdvance: boolean;
  visualizerLevels: number[];
  errorMessage: string | null;
  onTogglePlay: () => void;
  onSelectChapter: (chapterIndex: number, autoPlay?: boolean) => void;
  onSeek: (timeSeconds: number) => void;
  onSkipRelative: (deltaSeconds: number) => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
  onChangeSpeed: (speed: PlaybackSpeed) => void;
  onChangeVolume: (volume: number) => void;
  onToggleMute: () => void;
  onToggleAutoAdvance: () => void;
  onDownloadChapter: () => void;
  onSynthesizeAllChapters: (briefingId: string) => void;
  isBatchSynthesizing: boolean;
  onOpenComposer: () => void;
  onDismissError: () => void;
}

const FORMAT_LABELS: Record<Briefing["format"], string> = {
  concise: "Executive Brief",
  full: "Full Narration",
  dialogue: "Two-Host Dialogue",
};

export function PlayerStage({
  briefing,
  activeChapter,
  activeChapterIndex,
  isPlaying,
  isSynthesizingChapterId,
  currentTime,
  duration,
  playbackSpeed,
  volume,
  isMuted,
  autoAdvance,
  visualizerLevels,
  errorMessage,
  onTogglePlay,
  onSelectChapter,
  onSeek,
  onSkipRelative,
  onPrevTrack,
  onNextTrack,
  onChangeSpeed,
  onChangeVolume,
  onToggleMute,
  onToggleAutoAdvance,
  onDownloadChapter,
  onSynthesizeAllChapters,
  isBatchSynthesizing,
  onOpenComposer,
  onDismissError,
}: PlayerStageProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (!briefing || !activeChapter) {
    return (
      <section className="bg-white border border-slate-200/90 rounded-xl p-8 sm:p-10 text-center">
        <div className="mx-auto w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center text-slate-600 mb-4">
          <Headphones className="w-6 h-6" />
        </div>
        <h1 className="font-serif text-2xl font-semibold text-slate-900 mb-2">
          Your commute desk is clear
        </h1>
        <p className="text-slate-600 text-sm max-w-md mx-auto mb-6 leading-relaxed">
          Paste a long-form article, policy memo, or set of research notes to turn it into a narrated chapter playlist.
        </p>
        <button
          type="button"
          onClick={onOpenComposer}
          className="px-5 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap"
        >
          Create First Briefing
        </button>
      </section>
    );
  }

  const effectiveDuration =
    duration > 0
      ? duration
      : activeChapter.actualDurationSeconds || activeChapter.estimatedSeconds;
  const clampedTime = Math.min(currentTime, effectiveDuration);
  const progressPct =
    effectiveDuration > 0 ? (clampedTime / effectiveDuration) * 100 : 0;
  const remainingAdjusted = Math.max(
    0,
    (effectiveDuration - clampedTime) / playbackSpeed
  );

  const isCurrentSynthesizing = isSynthesizingChapterId === activeChapter.id;
  const unrenderedCount = briefing.chapters.filter((ch) => !ch.audioReady).length;
  const voiceSummary =
    briefing.format === "dialogue" && briefing.secondVoice
      ? `${briefing.voice} & ${briefing.secondVoice}`
      : briefing.voice;

  return (
    <section
      aria-label="Audio Briefing Player"
      className="bg-white border border-slate-200/90 rounded-xl overflow-hidden"
    >
      {/* Top Editorial Header + Cover */}
      <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-[200px_1fr] gap-6 items-start">
        <div className="relative aspect-[4/3] md:aspect-square w-full overflow-hidden rounded-lg bg-slate-100 border border-slate-200/70">
          {!imgFailed && briefing.coverImage ? (
            <img
              src={briefing.coverImage}
              alt={briefing.title}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-slate-800 to-slate-950 flex flex-col items-center justify-center p-4 text-center text-slate-200">
              <Headphones className="w-7 h-7 mb-2 text-slate-300" />
              <span className="font-serif text-xs leading-snug line-clamp-2">
                {briefing.category}
              </span>
            </div>
          )}
        </div>

        <div className="min-w-0 flex flex-col justify-between h-full">
          <div>
            {/* Unboxed metadata line — zero pills */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 mb-2">
              <span className="font-medium text-slate-700">
                {briefing.category}
              </span>
              <span aria-hidden="true">·</span>
              <span>{FORMAT_LABELS[briefing.format]}</span>
              <span aria-hidden="true">·</span>
              <span>{voiceSummary}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {briefing.chapters.length}{" "}
                {briefing.chapters.length === 1 ? "chapter" : "chapters"}
              </span>
            </div>

            <h1 className="font-serif text-2xl sm:text-[28px] font-semibold text-slate-900 leading-tight tracking-tight mb-2.5">
              {briefing.title}
            </h1>

            <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
              {briefing.summary}
            </p>
          </div>

          {/* Live Audio Level Bars + Current Chapter Indicator */}
          <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs text-slate-500 mb-0.5 font-mono tabular-nums">
                Chapter {activeChapterIndex + 1} of {briefing.chapters.length}
              </p>
              <p className="text-sm font-semibold text-slate-900 truncate">
                {activeChapter.title}
              </p>
            </div>

            {/* Real amplitude bars tied to Web Audio AnalyserNode */}
            <div
              aria-hidden="true"
              className="flex items-end gap-[3px] h-7 px-1 shrink-0"
            >
              {visualizerLevels.map((level, idx) => {
                const heightPct = isPlaying
                  ? Math.max(14, Math.min(100, Math.round(level * 100)))
                  : 14;
                return (
                  <span
                    key={idx}
                    className={`w-[3px] rounded-full transition-transform duration-75 origin-bottom ${
                      isPlaying ? "bg-[#1D4ED8]" : "bg-slate-200"
                    }`}
                    style={{
                      height: "100%",
                      transform: `scaleY(${heightPct / 100})`,
                    }}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Error banner if TTS or audio fails */}
      {errorMessage && (
        <div
          role="alert"
          className="mx-6 sm:mx-8 mb-4 px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800 flex items-center justify-between gap-4"
        >
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={onDismissError}
            className="text-xs font-medium text-red-700 hover:text-red-900 underline whitespace-nowrap shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Playback Scrubber & Transport */}
      <div className="px-6 sm:px-8 py-6 bg-[#F8F9FA]/70 border-t border-slate-200/80">
        {/* Scrubber */}
        <div className="mb-5">
          <input
            type="range"
            aria-label="Audio playback timeline"
            min={0}
            max={Math.max(1, effectiveDuration)}
            step={0.25}
            value={clampedTime}
            disabled={!activeChapter.audioReady || isCurrentSynthesizing}
            onChange={(e) => onSeek(Number(e.target.value))}
            className="wayfare-scrubber w-full disabled:opacity-50"
            style={{
              background: `linear-gradient(to right, #1D4ED8 0%, #1D4ED8 ${progressPct}%, #E2E8F0 ${progressPct}%, #E2E8F0 100%)`,
              height: "4px",
              borderRadius: "9999px",
            }}
          />
          <div className="mt-2 flex items-center justify-between text-xs font-mono tabular-nums text-slate-500">
            <span>{formatDuration(clampedTime)}</span>
            <span className="text-slate-600">
              {isCurrentSynthesizing
                ? "Synthesizing narration with Gemini TTS..."
                : activeChapter.audioReady
                  ? `${formatDuration(remainingAdjusted)} left at ${playbackSpeed}×`
                  : `Est. ${formatDuration(effectiveDuration / playbackSpeed)} at ${playbackSpeed}× — press Play to narrate`}
            </span>
            <span>{formatDuration(effectiveDuration)}</span>
          </div>
        </div>

        {/* Main Transport + Speed Control Row */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          {/* Transport Buttons */}
          <div className="flex items-center justify-center lg:justify-start gap-2">
            <button
              type="button"
              onClick={onPrevTrack}
              aria-label="Previous chapter"
              title="Previous chapter"
              className="w-10 h-10 rounded-lg flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 transition-colors focus-visible:outline-2 focus-visible:outline-[#1D4ED8]"
            >
              <SkipBack className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onSkipRelative(-15)}
              disabled={!activeChapter.audioReady}
              aria-label="Rewind 15 seconds"
              title="Rewind 15 seconds (Left Arrow)"
              className="px-2.5 h-10 rounded-lg flex items-center gap-1 text-xs font-mono tabular-nums font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-200/70 disabled:opacity-40 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#1D4ED8]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>15</span>
            </button>

            <button
              type="button"
              onClick={onTogglePlay}
              disabled={isCurrentSynthesizing}
              aria-label={isPlaying ? "Pause narration" : "Play narration"}
              title={isPlaying ? "Pause (Space)" : "Play (Space)"}
              className="w-12 h-12 mx-1 rounded-full bg-[#1D4ED8] hover:bg-[#1E40AF] active:scale-[0.97] text-white flex items-center justify-center shadow-sm transition-all disabled:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
            >
              {isCurrentSynthesizing ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : isPlaying ? (
                <Pause className="w-5 h-5 fill-current" />
              ) : (
                <Play className="w-5 h-5 fill-current translate-x-[1px]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onSkipRelative(30)}
              disabled={!activeChapter.audioReady}
              aria-label="Forward 30 seconds"
              title="Forward 30 seconds (Right Arrow)"
              className="px-2.5 h-10 rounded-lg flex items-center gap-1 text-xs font-mono tabular-nums font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-200/70 disabled:opacity-40 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#1D4ED8]"
            >
              <span>30</span>
              <RotateCw className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onNextTrack}
              aria-label="Next chapter"
              title="Next chapter"
              className="w-10 h-10 rounded-lg flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 transition-colors focus-visible:outline-2 focus-visible:outline-[#1D4ED8]"
            >
              <SkipForward className="w-4 h-4" />
            </button>
          </div>

          {/* Dedicated Playback Speed Segmented Selector */}
          <div className="flex flex-wrap items-center justify-center lg:justify-end gap-3">
            <div
              role="group"
              aria-label="Playback speed"
              className="inline-flex items-center p-1 bg-slate-200/70 rounded-lg"
            >
              {PLAYBACK_SPEEDS.map((speed) => {
                const active = playbackSpeed === speed;
                return (
                  <button
                    key={speed}
                    type="button"
                    onClick={() => onChangeSpeed(speed)}
                    aria-pressed={active}
                    className={`px-2.5 py-1.5 text-xs font-mono tabular-nums font-medium rounded-md transition-all whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#1D4ED8] ${
                      active
                        ? "bg-white text-[#1D4ED8] shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {speed === 1 ? "1.0×" : `${speed}×`}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Secondary Audio Controls Row: Volume, Auto-advance, Download */}
        <div className="mt-5 pt-4 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={isMuted ? "Unmute" : "Mute"}
              className="w-8 h-8 rounded-md flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 transition-colors"
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
            <input
              type="range"
              aria-label="Volume"
              min={0}
              max={1}
              step={0.05}
              value={isMuted ? 0 : volume}
              onChange={(e) => onChangeVolume(Number(e.target.value))}
              className="wayfare-scrubber w-24"
              style={{
                background: `linear-gradient(to right, #334155 0%, #334155 ${(isMuted ? 0 : volume) * 100}%, #CBD5E1 ${(isMuted ? 0 : volume) * 100}%, #CBD5E1 100%)`,
                height: "4px",
                borderRadius: "9999px",
              }}
            />
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 cursor-pointer select-none whitespace-nowrap">
              <input
                type="checkbox"
                checked={autoAdvance}
                onChange={onToggleAutoAdvance}
                className="w-3.5 h-3.5 rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
              />
              <span>Auto-advance queue</span>
            </label>

            {unrenderedCount > 0 && (
              <button
                type="button"
                onClick={() => onSynthesizeAllChapters(briefing.id)}
                disabled={isBatchSynthesizing || Boolean(isSynthesizingChapterId)}
                className="text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF] disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                {isBatchSynthesizing
                  ? "Synthesizing chapters..."
                  : `Render all ${unrenderedCount} ${unrenderedCount === 1 ? "chapter" : "chapters"}`}
              </button>
            )}

            <button
              type="button"
              onClick={onDownloadChapter}
              disabled={!activeChapter.audioReady}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 disabled:opacity-40 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Save WAV</span>
            </button>
          </div>
        </div>
      </div>

      {/* Chapters Tracklist (Hairline separated, no nested cards) */}
      <div className="border-t border-slate-200/90">
        <div className="px-6 sm:px-8 py-3.5 flex items-center justify-between border-b border-slate-100">
          <h2 className="text-xs font-semibold text-slate-500">
            Chapters in this briefing
          </h2>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            Total{" "}
            {formatDuration(
              briefing.chapters.reduce(
                (sum, ch) =>
                  sum + (ch.actualDurationSeconds || ch.estimatedSeconds),
                0
              ) / playbackSpeed
            )}{" "}
            at {playbackSpeed}×
          </span>
        </div>

        <ol className="divide-y divide-slate-100">
          {briefing.chapters.map((chapter, idx) => {
            const isSelected = idx === activeChapterIndex;
            const isSynth = isSynthesizingChapterId === chapter.id;
            const chapDur =
              (chapter.actualDurationSeconds || chapter.estimatedSeconds) /
              playbackSpeed;

            return (
              <li key={chapter.id}>
                <button
                  type="button"
                  onClick={() => onSelectChapter(idx, true)}
                  className={`w-full px-6 sm:px-8 py-3.5 text-left flex items-center justify-between gap-4 transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#1D4ED8] ${
                    isSelected
                      ? "bg-[#1D4ED8]/[0.05]"
                      : "hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span
                      className={`w-6 text-xs font-mono tabular-nums shrink-0 ${
                        isSelected
                          ? "text-[#1D4ED8] font-semibold"
                          : "text-slate-400"
                      }`}
                    >
                      {isSynth ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1D4ED8]" />
                      ) : chapter.completed ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        String(idx + 1).padStart(2, "0")
                      )}
                    </span>

                    <div className="min-w-0">
                      <p
                        className={`text-sm truncate ${
                          isSelected
                            ? "font-semibold text-slate-900"
                            : "font-medium text-slate-700"
                        }`}
                      >
                        {chapter.title}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {isSynth
                          ? "Generating speech..."
                          : chapter.audioReady
                            ? chapter.completed
                              ? "Listened · Audio cached"
                              : "Audio ready"
                            : "Tap to narrate with Gemini TTS"}
                      </p>
                    </div>
                  </div>

                  <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
                    {formatDuration(chapDur)}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
