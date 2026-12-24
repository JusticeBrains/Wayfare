import { useMemo, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowUp,
  Play,
  Search,
  Trash2,
} from "lucide-react";
import { formatDuration } from "../data/samples";
import type { Briefing, PlaybackSpeed } from "../types/briefing";

type QueueFilter = "all" | "ready" | "unplayed";

interface QueuePanelProps {
  briefings: Briefing[];
  activeBriefingId: string | null;
  playbackSpeed: PlaybackSpeed;
  showArchived: boolean;
  onSelectBriefing: (briefingId: string) => void;
  onMoveBriefing: (briefingId: string, direction: "up" | "down") => void;
  onToggleArchive: (briefingId: string) => void;
  onDeleteBriefing: (briefingId: string) => void;
  onOpenComposer: () => void;
}

export function QueuePanel({
  briefings,
  activeBriefingId,
  playbackSpeed,
  showArchived,
  onSelectBriefing,
  onMoveBriefing,
  onToggleArchive,
  onDeleteBriefing,
  onOpenComposer,
}: QueuePanelProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState<QueueFilter>("all");

  const scopedBriefings = useMemo(
    () => briefings.filter((b) => Boolean(b.archived) === showArchived),
    [briefings, showArchived]
  );

  const filteredBriefings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedBriefings.filter((b) => {
      if (filter === "ready" && !b.chapters.every((c) => c.audioReady)) {
        return false;
      }
      if (filter === "unplayed" && b.chapters.every((c) => c.completed)) {
        return false;
      }
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q) ||
        b.summary.toLowerCase().includes(q)
      );
    });
  }, [scopedBriefings, filter, searchQuery]);

  const totalQueueSeconds = useMemo(() => {
    return scopedBriefings.reduce((acc, b) => {
      const bDur = b.chapters.reduce(
        (sum, ch) => sum + (ch.actualDurationSeconds || ch.estimatedSeconds),
        0
      );
      return acc + bDur;
    }, 0);
  }, [scopedBriefings]);

  return (
    <aside
      aria-label={showArchived ? "Archived briefings" : "Commute playlist queue"}
      className="bg-white border border-slate-200/90 rounded-xl overflow-hidden flex flex-col"
    >
      {/* Header */}
      <div className="p-5 border-b border-slate-200/80">
        <div className="flex items-baseline justify-between gap-3 mb-3">
          <h2 className="font-serif text-lg font-semibold text-slate-900">
            {showArchived ? "Archived Briefings" : "Commute Queue"}
          </h2>
          <span className="text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
            {formatDuration(totalQueueSeconds / playbackSpeed)} at {playbackSpeed}×
          </span>
        </div>

        {/* Search Input */}
        <div className="relative mb-3">
          <Search
            aria-hidden="true"
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter by topic or title..."
            aria-label="Filter briefings"
            className="w-full pl-9 pr-3 py-2 text-sm bg-[#F8F9FA] border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15"
          />
        </div>

        {/* Segmented Filter Control */}
        {!showArchived && (
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: "all", label: "All" },
                { id: "ready", label: "Cached" },
                { id: "unplayed", label: "Unplayed" },
              ] as const
            ).map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    active
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Queue List */}
      {filteredBriefings.length === 0 ? (
        <div className="p-8 text-center">
          <p className="text-sm text-slate-600 mb-4">
            {scopedBriefings.length === 0
              ? showArchived
                ? "No archived briefings yet."
                : "Your commute playlist is empty."
              : "No briefings match that filter."}
          </p>
          {!showArchived && scopedBriefings.length === 0 && (
            <button
              type="button"
              onClick={onOpenComposer}
              className="px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap"
            >
              Add Article or Notes
            </button>
          )}
        </div>
      ) : (
        <ul className="divide-y divide-slate-100">
          {filteredBriefings.map((item, idx) => {
            const isSelected = item.id === activeBriefingId;
            const totalSec = item.chapters.reduce(
              (sum, ch) =>
                sum + (ch.actualDurationSeconds || ch.estimatedSeconds),
              0
            );
            const completedChapters = item.chapters.filter(
              (c) => c.completed
            ).length;
            const readyChapters = item.chapters.filter(
              (c) => c.audioReady
            ).length;
            const completionRatio =
              item.chapters.length > 0
                ? completedChapters / item.chapters.length
                : 0;

            return (
              <li
                key={item.id}
                className={`p-5 transition-colors ${
                  isSelected ? "bg-[#1D4ED8]/[0.04]" : "hover:bg-slate-50/80"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onSelectBriefing(item.id)}
                    className="text-left min-w-0 flex-1 group focus-visible:outline-2 focus-visible:outline-[#1D4ED8] rounded-sm"
                  >
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-1">
                      <span className="font-medium text-slate-700">
                        {item.category}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatDuration(totalSec / playbackSpeed)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {readyChapters === item.chapters.length
                          ? "Cached"
                          : `${readyChapters}/${item.chapters.length} rendered`}
                      </span>
                    </div>

                    <h3
                      className={`text-sm leading-snug mb-1.5 transition-colors ${
                        isSelected
                          ? "font-semibold text-[#1D4ED8]"
                          : "font-semibold text-slate-900 group-hover:text-[#1D4ED8]"
                      }`}
                    >
                      {item.title}
                    </h3>

                    <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                      {item.summary}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => onSelectBriefing(item.id)}
                    aria-label={`Select ${item.title}`}
                    className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                      isSelected
                        ? "bg-[#1D4ED8] text-white"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    <Play className="w-3.5 h-3.5 fill-current translate-x-[0.5px]" />
                  </button>
                </div>

                {/* Progress hairline + Reorder / Archive / Delete Actions */}
                <div className="mt-3.5 flex items-center justify-between gap-3">
                  <div className="flex-1 max-w-[140px] h-1 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#1D4ED8] rounded-full transition-all"
                      style={{ width: `${Math.round(completionRatio * 100)}%` }}
                    />
                  </div>

                  <div className="flex items-center gap-1">
                    {!showArchived && (
                      <>
                        <button
                          type="button"
                          onClick={() => onMoveBriefing(item.id, "up")}
                          disabled={idx === 0}
                          aria-label="Move up in queue"
                          title="Move up"
                          className="w-7 h-7 rounded flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 disabled:opacity-30 transition-colors"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onMoveBriefing(item.id, "down")}
                          disabled={idx === filteredBriefings.length - 1}
                          aria-label="Move down in queue"
                          title="Move down"
                          className="w-7 h-7 rounded flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 disabled:opacity-30 transition-colors"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => onToggleArchive(item.id)}
                      aria-label={
                        showArchived
                          ? "Restore to commute queue"
                          : "Archive briefing"
                      }
                      title={showArchived ? "Restore" : "Archive"}
                      className="w-7 h-7 rounded flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                    >
                      {showArchived ? (
                        <ArchiveRestore className="w-3.5 h-3.5" />
                      ) : (
                        <Archive className="w-3.5 h-3.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteBriefing(item.id)}
                      aria-label="Delete briefing"
                      title="Delete"
                      className="w-7 h-7 rounded flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
}
