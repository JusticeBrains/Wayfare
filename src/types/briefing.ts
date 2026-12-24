export type BriefingFormat = "concise" | "full" | "dialogue";
export type VoiceId = "Kore" | "Charon" | "Puck" | "Fenrir" | "Zephyr";

export interface DialogueTurn {
  speaker: "Alex" | "Sam";
  text: string;
}

export interface Chapter {
  id: string;
  title: string;
  narrationText: string;
  dialogueTurns?: DialogueTurn[];
  estimatedSeconds: number;
  actualDurationSeconds?: number;
  audioReady: boolean;
  completed: boolean;
}

export interface Briefing {
  id: string;
  title: string;
  category: string;
  summary: string;
  takeaways: string[];
  format: BriefingFormat;
  voice: VoiceId;
  secondVoice?: VoiceId;
  narratorStyle: string;
  coverImage: string;
  createdAt: string;
  archived: boolean;
  chapters: Chapter[];
  sourceWordCount: number;
}

export interface VoiceOption {
  id: VoiceId;
  label: string;
  character: string;
}

export interface StyleOption {
  id: string;
  label: string;
  directive: string;
}

export const VOICE_OPTIONS: VoiceOption[] = [
  { id: "Kore", label: "Kore", character: "Warm, articulate editorial" },
  { id: "Charon", label: "Charon", character: "Measured, deep documentary" },
  { id: "Puck", label: "Puck", character: "Bright, conversational pace" },
  { id: "Fenrir", label: "Fenrir", character: "Crisp, authoritative anchor" },
  { id: "Zephyr", label: "Zephyr", character: "Calm, clear morning read" },
];

export const STYLE_OPTIONS: StyleOption[] = [
  {
    id: "editorial",
    label: "Editorial Anchor",
    directive: "Clear, measured editorial anchor with natural cadence and crisp diction",
  },
  {
    id: "documentary",
    label: "Calm Documentary",
    directive: "Thoughtful, unhurried documentary narrator with subtle warmth",
  },
  {
    id: "conversational",
    label: "Conversational Brief",
    directive: "Engaging, direct briefing voice as if explaining research to a colleague",
  },
];

export const PLAYBACK_SPEEDS = [0.75, 1, 1.25, 1.5, 1.75, 2] as const;
export type PlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number];
