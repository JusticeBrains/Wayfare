import { useEffect, useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import type { Briefing, Chapter } from "../types/briefing";

interface TranscriptViewProps {
  briefing: Briefing | null;
  activeChapter: Chapter | null;
  activeChapterIndex: number;
  isSynthesizing: boolean;
  onUpdateAndResynthesize: (
    briefingId: string,
    chapterId: string,
    newNarrationText: string
  ) => Promise<void>;
}

export function TranscriptView({
  briefing,
  activeChapter,
  activeChapterIndex,
  isSynthesizing,
  onUpdateAndResynthesize,
}: TranscriptViewProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftText, setDraftText] = useState("");

  useEffect(() => {
    setIsEditing(false);
    setDraftText(activeChapter?.narrationText || "");
  }, [activeChapter?.id, activeChapter?.narrationText]);

  if (!briefing || !activeChapter) {
    return (
      <section className="bg-white border border-slate-200/90 rounded-xl p-8 text-center">
        <p className="text-sm text-slate-500">
          Select a briefing chapter to inspect its spoken script and key takeaways.
        </p>
      </section>
    );
  }

  const handleSave = async () => {
    if (!draftText.trim()) return;
    await onUpdateAndResynthesize(briefing.id, activeChapter.id, draftText.trim());
    setIsEditing(false);
  };

  return (
    <section
      aria-label="Chapter Script and Key Takeaways"
      className="bg-white border border-slate-200/90 rounded-xl overflow-hidden"
    >
      {/* Key Takeaways */}
      {briefing.takeaways.length > 0 && (
        <div className="p-6 sm:p-8 border-b border-slate-200/80">
          <h2 className="text-xs font-semibold text-slate-500 mb-4">
            Key takeaways from this briefing
          </h2>
          <ul className="space-y-3">
            {briefing.takeaways.map((point, idx) => (
              <li
                key={idx}
                className="flex items-start gap-3 text-sm text-slate-700 leading-relaxed"
              >
                <span className="font-mono tabular-nums text-xs text-slate-400 pt-0.5 shrink-0">
                  {String(idx + 1).padStart(2, "0")}.
                </span>
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Active Chapter Narration Script */}
      <div className="p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <p className="text-xs font-mono tabular-nums text-slate-500 mb-1">
              Chapter {activeChapterIndex + 1} Transcript
            </p>
            <h2 className="font-serif text-xl font-semibold text-slate-900">
              {activeChapter.title}
            </h2>
          </div>

          {!isEditing ? (
            <button
              type="button"
              onClick={() => {
                setDraftText(activeChapter.narrationText);
                setIsEditing(true);
              }}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 border border-slate-200 hover:border-slate-300 rounded-lg transition-colors whitespace-nowrap"
            >
              Edit script
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                disabled={isSynthesizing}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={isSynthesizing || !draftText.trim()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                {isSynthesizing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                <span>Save & Re-narrate</span>
              </button>
            </div>
          )}
        </div>

        {isEditing ? (
          <div>
            <textarea
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              rows={8}
              className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm text-slate-900 leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 focus:border-[#1D4ED8]"
              placeholder="Refine the spoken script for this chapter..."
            />
            <p className="mt-2 text-xs text-slate-500">
              Saving re-synthesizes this chapter immediately using Gemini TTS.
              {briefing.format === "dialogue" &&
                " Prefix dialogue lines with Alex: or Sam: to keep dual voices."}
            </p>
          </div>
        ) : activeChapter.dialogueTurns && activeChapter.dialogueTurns.length > 0 ? (
          <div className="space-y-4 max-w-[68ch]">
            {activeChapter.dialogueTurns.map((turn, idx) => (
              <div key={idx} className="space-y-1">
                <p className="text-xs font-semibold text-slate-500">
                  {turn.speaker}
                </p>
                <p className="text-[15px] text-slate-800 leading-[1.7]">
                  {turn.text}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-4 max-w-[68ch]">
            {activeChapter.narrationText
              .split(/\n+/)
              .filter(Boolean)
              .map((paragraph, idx) => (
                <p
                  key={idx}
                  className="text-[15px] text-slate-800 leading-[1.7]"
                >
                  {paragraph}
                </p>
              ))}
          </div>
        )}
      </div>
    </section>
  );
}
