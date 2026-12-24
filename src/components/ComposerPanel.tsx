import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { FileText, Loader2, Upload } from "lucide-react";
import { formatDuration, SAMPLE_ARTICLES } from "../data/samples";
import {
  STYLE_OPTIONS,
  VOICE_OPTIONS,
  type BriefingFormat,
  type PlaybackSpeed,
  type VoiceId,
} from "../types/briefing";

export interface ComposePayload {
  rawText: string;
  customTitle: string;
  format: BriefingFormat;
  voice: VoiceId;
  secondVoice: VoiceId;
  narratorStyle: string;
  synthesizeImmediately: boolean;
}

interface ComposerPanelProps {
  playbackSpeed: PlaybackSpeed;
  isGenerating: boolean;
  generationStatus: string | null;
  errorMessage: string | null;
  onSubmit: (payload: ComposePayload) => Promise<void>;
  onCancel?: () => void;
}

const FORMAT_OPTIONS: {
  id: BriefingFormat;
  label: string;
  description: string;
}[] = [
  {
    id: "concise",
    label: "Executive Brief",
    description: "Distilled 2–3 chapter synthesis of core arguments and takeaways",
  },
  {
    id: "full",
    label: "Full Narration",
    description: "Faithful spoken-word adaptation preserving detail and flow",
  },
  {
    id: "dialogue",
    label: "Two-Host Dialogue",
    description: "Expressive Alex & Sam studio conversation using dual voices",
  },
];

export function ComposerPanel({
  playbackSpeed,
  isGenerating,
  generationStatus,
  errorMessage,
  onSubmit,
  onCancel,
}: ComposerPanelProps) {
  const [customTitle, setCustomTitle] = useState("");
  const [rawText, setRawText] = useState("");
  const [format, setFormat] = useState<BriefingFormat>("concise");
  const [voice, setVoice] = useState<VoiceId>("Kore");
  const [secondVoice, setSecondVoice] = useState<VoiceId>("Charon");
  const [styleId, setStyleId] = useState<string>(STYLE_OPTIONS[0].id);
  const [synthesizeImmediately, setSynthesizeImmediately] = useState(true);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const wordCount = rawText.trim()
    ? rawText.trim().split(/\s+/).filter(Boolean).length
    : 0;

  // Estimate target narration length based on chosen format and current speed
  const estimatedRawSeconds =
    wordCount === 0
      ? 0
      : format === "concise"
        ? Math.max(35, Math.min(240, Math.round((wordCount * 0.6) / 2.5)))
        : Math.max(40, Math.round(wordCount / 2.5));

  const selectedStyle =
    STYLE_OPTIONS.find((s) => s.id === styleId) || STYLE_OPTIONS[0];

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setRawText(text);
    if (!customTitle.trim()) {
      const cleanedName = file.name
        .replace(/\.(txt|md|markdown)$/i, "")
        .replace(/[-_]+/g, " ");
      setCustomTitle(cleanedName);
    }
    e.target.value = "";
  };

  const handleLoadSample = (sampleId: string) => {
    const sample = SAMPLE_ARTICLES.find((s) => s.id === sampleId);
    if (!sample) return;
    setCustomTitle(sample.title);
    setRawText(sample.text);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (rawText.trim().length < 40 || isGenerating) return;
    await onSubmit({
      rawText: rawText.trim(),
      customTitle: customTitle.trim(),
      format,
      voice,
      secondVoice: secondVoice === voice ? (voice === "Puck" ? "Kore" : "Puck") : secondVoice,
      narratorStyle: selectedStyle.directive,
      synthesizeImmediately,
    });
  };

  return (
    <section
      aria-label="Create audio briefing"
      className="bg-white border border-slate-200/90 rounded-xl overflow-hidden"
    >
      <div className="p-6 sm:p-8 border-b border-slate-200/80 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-[28px] font-semibold text-slate-900 tracking-tight mb-1.5">
            Turn reading into a commute briefing
          </h1>
          <p className="text-sm text-slate-600 max-w-xl leading-relaxed">
            Paste a long-form article, memo, or research notes. Wayfare structures clean spoken chapters and narrates them with Gemini TTS.
          </p>
        </div>

        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.md,.markdown,text/plain,text/markdown"
            onChange={handleFileUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isGenerating}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 hover:text-slate-900 border border-slate-200 hover:border-slate-300 rounded-lg transition-colors whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import .txt / .md</span>
          </button>
        </div>
      </div>

      {/* Quick Sample Loaders */}
      <div className="px-6 sm:px-8 py-3.5 bg-[#F8F9FA] border-b border-slate-200/80 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
        <span className="font-medium text-slate-500 whitespace-nowrap">
          Load sample notes:
        </span>
        {SAMPLE_ARTICLES.map((sample) => (
          <button
            key={sample.id}
            type="button"
            disabled={isGenerating}
            onClick={() => handleLoadSample(sample.id)}
            className="inline-flex items-center gap-1.5 text-slate-700 hover:text-[#1D4ED8] font-medium transition-colors whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5 text-slate-400" />
            <span>{sample.category}</span>
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-6">
        {errorMessage && (
          <div
            role="alert"
            className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800"
          >
            {errorMessage}
          </div>
        )}

        {/* Title Field */}
        <div>
          <label
            htmlFor="briefing-title"
            className="block text-xs font-semibold text-slate-700 mb-2"
          >
            Briefing title{" "}
            <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <input
            id="briefing-title"
            type="text"
            value={customTitle}
            onChange={(e) => setCustomTitle(e.target.value)}
            disabled={isGenerating}
            placeholder="Leave blank to generate an editorial headline automatically"
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 disabled:bg-slate-50"
          />
        </div>

        {/* Source Textarea */}
        <div>
          <div className="flex items-baseline justify-between gap-4 mb-2">
            <label
              htmlFor="briefing-source"
              className="text-xs font-semibold text-slate-700"
            >
              Article text or research notes
            </label>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {wordCount.toLocaleString()} words
              {estimatedRawSeconds > 0 &&
                ` · Est. ${formatDuration(estimatedRawSeconds / playbackSpeed)} at ${playbackSpeed}×`}
            </span>
          </div>
          <textarea
            id="briefing-source"
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            disabled={isGenerating}
            rows={10}
            required
            placeholder="Paste a long-form essay, newsletter, technical report, or bulleted research notes..."
            className="w-full px-4 py-3 text-sm leading-relaxed bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 disabled:bg-slate-50 resize-y"
          />
        </div>

        {/* Format Selection */}
        <div>
          <p className="text-xs font-semibold text-slate-700 mb-2.5">
            Briefing format
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {FORMAT_OPTIONS.map((opt) => {
              const active = format === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={isGenerating}
                  onClick={() => setFormat(opt.id)}
                  className={`p-3.5 text-left rounded-lg border transition-colors ${
                    active
                      ? "border-[#1D4ED8] bg-[#1D4ED8]/[0.04]"
                      : "border-slate-200 hover:border-slate-300 bg-white"
                  }`}
                >
                  <p
                    className={`text-sm font-semibold mb-1 ${
                      active ? "text-[#1D4ED8]" : "text-slate-900"
                    }`}
                  >
                    {opt.label}
                  </p>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    {opt.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Voice & Delivery Controls */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-slate-100">
          <div>
            <label
              htmlFor="primary-voice"
              className="block text-xs font-semibold text-slate-700 mb-2"
            >
              {format === "dialogue" ? "Host 1 voice (Alex)" : "Narrator voice"}
            </label>
            <select
              id="primary-voice"
              value={voice}
              disabled={isGenerating}
              onChange={(e) => setVoice(e.target.value as VoiceId)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15"
            >
              {VOICE_OPTIONS.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label} — {v.character}
                </option>
              ))}
            </select>

            {format === "dialogue" && (
              <div className="mt-4">
                <label
                  htmlFor="secondary-voice"
                  className="block text-xs font-semibold text-slate-700 mb-2"
                >
                  Host 2 voice (Sam)
                </label>
                <select
                  id="secondary-voice"
                  value={secondVoice}
                  disabled={isGenerating}
                  onChange={(e) => setSecondVoice(e.target.value as VoiceId)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15"
                >
                  {VOICE_OPTIONS.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label} — {v.character}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-700 mb-2">
              Delivery style
            </p>
            <div className="flex flex-col gap-1.5">
              {STYLE_OPTIONS.map((style) => {
                const active = styleId === style.id;
                return (
                  <button
                    key={style.id}
                    type="button"
                    disabled={isGenerating}
                    onClick={() => setStyleId(style.id)}
                    className={`px-3.5 py-2 text-left text-xs font-medium rounded-lg border transition-colors ${
                      active
                        ? "border-[#1D4ED8] bg-[#1D4ED8]/[0.04] text-[#1D4ED8]"
                        : "border-slate-200 text-slate-700 hover:border-slate-300"
                    }`}
                  >
                    {style.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Immediate Synthesis Toggle & Submit */}
        <div className="pt-5 border-t border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <label className="inline-flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={synthesizeImmediately}
              disabled={isGenerating}
              onChange={(e) => setSynthesizeImmediately(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
            />
            <span>Synthesize chapter audio immediately</span>
          </label>

          <div className="flex items-center gap-3">
            {onCancel && !isGenerating && (
              <button
                type="button"
                onClick={onCancel}
                className="px-4 py-2.5 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              disabled={isGenerating || rawText.trim().length < 40}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] active:scale-[0.99] rounded-lg disabled:opacity-50 transition-all whitespace-nowrap"
            >
              {isGenerating && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>
                {isGenerating
                  ? generationStatus || "Generating briefing..."
                  : "Build Audio Briefing"}
              </span>
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}
