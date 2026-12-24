import type { BriefingFormat, DialogueTurn } from "../types/briefing";

export interface PreparedChapterResponse {
  title: string;
  narrationText: string;
  dialogueTurns?: DialogueTurn[];
  estimatedSeconds: number;
}

export interface PreparedBriefingResponse {
  title: string;
  category: string;
  summary: string;
  takeaways: string[];
  chapters: PreparedChapterResponse[];
}

export async function prepareBriefingRequest(payload: {
  rawText: string;
  customTitle?: string;
  format: BriefingFormat;
  narratorStyle: string;
}): Promise<PreparedBriefingResponse> {
  const response = await fetch("/api/briefing/prepare", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data = (await response.json()) as PreparedBriefingResponse & {
    error?: string;
  };
  if (!response.ok) {
    throw new Error(data.error || "Unable to prepare audio briefing script.");
  }
  return data;
}

export async function synthesizeChapterRequest(payload: {
  mode: "single" | "dialogue";
  text?: string;
  dialogueTurns?: DialogueTurn[];
  voice: string;
  secondVoice?: string;
  style: string;
}): Promise<{ audioBase64: string; mimeType: string }> {
  const response = await fetch("/api/briefing/synthesize", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data = (await response.json()) as {
    audioBase64?: string;
    mimeType?: string;
    error?: string;
  };
  if (!response.ok || !data.audioBase64) {
    throw new Error(data.error || "Unable to synthesize narration audio.");
  }
  return {
    audioBase64: data.audioBase64,
    mimeType: data.mimeType || "audio/wav",
  };
}
