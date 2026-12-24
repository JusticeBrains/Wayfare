import { GoogleGenAI } from "@google/genai";

// Shared standard client for text structuring via Gemini Helium
export const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

// Dedicated v1beta client for Gemini 3.8 TTS models
export const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

export type BriefingFormat = "concise" | "full" | "dialogue";
export type VoiceId = "Kore" | "Charon" | "Puck" | "Fenrir" | "Zephyr";

export interface DialogueTurn {
  speaker: "Alex" | "Sam";
  text: string;
}

export interface PreparedChapter {
  title: string;
  narrationText: string;
  dialogueTurns?: DialogueTurn[];
  estimatedSeconds: number;
}

export interface PreparedBriefing {
  title: string;
  category: string;
  summary: string;
  takeaways: string[];
  chapters: PreparedChapter[];
}

const VALID_VOICES: ReadonlySet<string> = new Set([
  "Kore",
  "Charon",
  "Puck",
  "Fenrir",
  "Zephyr",
]);

function normalizeVoice(voice: string | undefined, fallback: VoiceId): VoiceId {
  if (voice && VALID_VOICES.has(voice)) {
    return voice as VoiceId;
  }
  return fallback;
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const status =
        typeof err === "object" && err !== null && "status" in err
          ? Number((err as { status?: unknown }).status)
          : 0;
      const retryable = status === 429 || status >= 500 || status === 0;
      if (!retryable || attempt === maxRetries) {
        throw err;
      }
      const delayMs = 600 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

export async function prepareBriefingScript(params: {
  rawText: string;
  customTitle?: string;
  format: BriefingFormat;
  narratorStyle: string;
}): Promise<PreparedBriefing> {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error(
      "Gemini API key is not configured on the server. Please check Settings > Secrets."
    );
  }

  const trimmed = params.rawText.trim().slice(0, 45000);
  if (trimmed.length < 40) {
    throw new Error(
      "Please paste at least a short paragraph of an article or research notes (40+ characters)."
    );
  }

  const formatDirectives: Record<BriefingFormat, string> = {
    concise:
      "Create an executive commute audio briefing: synthesize the core argument, evidence, and implications into 2 to 3 crisp, engaging spoken chapters (about 110-170 words per chapter). Smoothly connect ideas for a listener without visual slides.",
    full:
      "Adapt the pasted article or research notes faithfully into 2 to 4 well-paced narrated chapters (about 140-230 words per chapter). Preserve nuanced data points, examples, and structure while rewriting markdown, bullet lists, footnotes, and URLs into natural spoken English.",
    dialogue:
      "Adapt the pasted material into 2 to 3 lively, intelligent two-host audio briefing chapters between Alex (lead anchor) and Sam (research analyst). Populate `dialogueTurns` with 4 to 7 alternating conversational turns per chapter (about 130-200 words total per chapter), keeping tone smart and natural without clichés or excessive filler. Also include the full readable transcript in `narrationText` formatted as 'Alex: ...\\nSam: ...'.",
  };

  const systemInstruction = [
    "You are an editorial audio producer creating high-craft spoken briefings for commuters.",
    "Write strictly for the ear: use clear rhythmic sentences, spell out ambiguous abbreviations on first mention, eliminate raw URLs, markdown symbols, asterisks, or bracketed citation numbers.",
    "Never invent facts or statistics not supported by the source material.",
    `Requested delivery tone: ${params.narratorStyle}.`,
    formatDirectives[params.format],
  ].join(" ");

  const userPrompt = [
    params.customTitle?.trim()
      ? `Preferred briefing title: ${params.customTitle.trim()}`
      : "Generate a concise, publication-grade editorial title (4 to 9 words).",
    "",
    "Source material to adapt into a narrated audio playlist:",
    "---",
    trimmed,
    "---",
  ].join("\n");

  const chapterProperties: Record<string, unknown> = {
    title: {
      type: "string",
      description: "Concise chapter title (3 to 7 words).",
    },
    narrationText: {
      type: "string",
      description:
        "Clean spoken-word narration script ready for text-to-speech. No markdown formatting.",
    },
    estimatedSeconds: {
      type: "integer",
      description:
        "Estimated spoken duration in seconds at normal 1.0x pace (~2.5 words per second).",
    },
  };

  if (params.format === "dialogue") {
    chapterProperties.dialogueTurns = {
      type: "array",
      description: "Alternating dialogue turns between Alex and Sam.",
      items: {
        type: "object",
        properties: {
          speaker: {
            type: "string",
            enum: ["Alex", "Sam"],
          },
          text: {
            type: "string",
            description:
              "Spoken line for this host, without repeating the speaker name prefix.",
          },
        },
        required: ["speaker", "text"],
      },
    };
  }

  const schema = {
    type: "object",
    properties: {
      title: {
        type: "string",
        description: "Editorial title of the briefing.",
      },
      category: {
        type: "string",
        description:
          "Single clean 1-2 word domain label, e.g., Technology, Energy, Urban Policy, Medicine, Economics, Research.",
      },
      summary: {
        type: "string",
        description: "Two-sentence editorial abstract of the briefing.",
      },
      takeaways: {
        type: "array",
        items: { type: "string" },
        description: "3 to 4 concrete key takeaways from the source.",
      },
      chapters: {
        type: "array",
        items: {
          type: "object",
          properties: chapterProperties,
          required:
            params.format === "dialogue"
              ? ["title", "narrationText", "dialogueTurns", "estimatedSeconds"]
              : ["title", "narrationText", "estimatedSeconds"],
        },
      },
    },
    required: ["title", "category", "summary", "takeaways", "chapters"],
  };

  const interaction = await withRetry(() =>
    ai.interactions.create({
      model: "gemini-helium",
      input: userPrompt,
      system_instruction: systemInstruction,
      generation_config: {
        thinking_level: "low",
      },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema,
      },
      store: false,
    })
  );

  const rawJson = interaction.output_text?.trim();
  if (!rawJson) {
    throw new Error("The briefing editor returned an empty response.");
  }

  const parsed = JSON.parse(rawJson) as PreparedBriefing;

  if (!Array.isArray(parsed.chapters) || parsed.chapters.length === 0) {
    throw new Error("Could not extract chapters from the provided text.");
  }

  // Ensure sensible word-based duration estimates if model omits or underestimates
  const normalizedChapters: PreparedChapter[] = parsed.chapters.map((ch) => {
    const wordCount = (ch.narrationText || "").split(/\s+/).filter(Boolean).length;
    const fallbackSeconds = Math.max(15, Math.round(wordCount / 2.5));
    return {
      title: ch.title?.trim() || "Untitled Chapter",
      narrationText: ch.narrationText?.trim() || "",
      dialogueTurns: Array.isArray(ch.dialogueTurns)
        ? ch.dialogueTurns
            .filter((t) => t && typeof t.text === "string" && t.text.trim())
            .map((t) => ({
              speaker: t.speaker === "Sam" ? "Sam" : "Alex",
              text: t.text.replace(/^(Alex|Sam):\s*/i, "").trim(),
            }))
        : undefined,
      estimatedSeconds:
        typeof ch.estimatedSeconds === "number" && ch.estimatedSeconds >= 10
          ? Math.round(ch.estimatedSeconds)
          : fallbackSeconds,
    };
  });

  return {
    title: params.customTitle?.trim() || parsed.title?.trim() || "Untitled Briefing",
    category: parsed.category?.trim() || "Briefing",
    summary: parsed.summary?.trim() || "",
    takeaways: Array.isArray(parsed.takeaways)
      ? parsed.takeaways.map((item) => String(item).trim()).filter(Boolean).slice(0, 5)
      : [],
    chapters: normalizedChapters,
  };
}

export async function synthesizeChapterAudio(params: {
  mode: "single" | "dialogue";
  text?: string;
  dialogueTurns?: DialogueTurn[];
  voice?: string;
  secondVoice?: string;
  style?: string;
}): Promise<{ audioBase64: string; mimeType: string }> {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error(
      "Gemini API key is not configured on the server. Please check Settings > Secrets."
    );
  }

  const primaryVoice = normalizeVoice(params.voice, "Kore");
  const secondaryVoice = normalizeVoice(
    params.secondVoice,
    primaryVoice === "Puck" ? "Kore" : "Puck"
  );
  const deliveryStyle =
    params.style?.trim() ||
    "Clear, natural editorial narrator with calm, articulate commute pacing";

  if (
    params.mode === "dialogue" &&
    Array.isArray(params.dialogueTurns) &&
    params.dialogueTurns.length > 0
  ) {
    const inputBlocks = params.dialogueTurns.map((turn) => ({
      type: "text" as const,
      text: `${turn.speaker}: ${turn.text}`,
      annotations: [
        {
          type: "speech_metadata",
          speaker: turn.speaker,
          style:
            turn.speaker === "Alex"
              ? `${deliveryStyle}; lead anchor voice`
              : `${deliveryStyle}; thoughtful analyst co-host`,
        },
      ],
    }));

    const interaction = await withRetry(() =>
      audioAi.interactions.create({
        model: "gemini-3.8-flash-tts",
        input: inputBlocks as never,
        response_format: { type: "audio" },
        generation_config: {
          speech_config: {
            speakers: [
              { speaker: "Alex", voice: primaryVoice },
              { speaker: "Sam", voice: secondaryVoice },
            ],
          },
        } as never,
        store: false,
      })
    );

    const audio = interaction.output_audio;
    if (!audio?.data) {
      throw new Error("Gemini TTS did not return audio data for this dialogue chapter.");
    }

    return {
      audioBase64: audio.data,
      mimeType: audio.mime_type || "audio/wav",
    };
  }

  const spokenText = (params.text || "").trim();
  if (!spokenText) {
    throw new Error("No narration script provided for audio synthesis.");
  }

  const interaction = await withRetry(() =>
    audioAi.interactions.create({
      model: "gemini-3.8-flash-lite-tts",
      input: [
        {
          type: "text",
          text: spokenText,
          annotations: [
            {
              type: "speech_metadata",
              style: deliveryStyle,
            },
          ],
        },
      ] as never,
      response_format: { type: "audio" },
      generation_config: {
        speech_config: [
          {
            language: "en-US",
            voice: primaryVoice,
          },
        ],
      } as never,
      store: false,
    })
  );

  const audio = interaction.output_audio;
  if (!audio?.data) {
    throw new Error("Gemini TTS did not return audio data for this chapter.");
  }

  return {
    audioBase64: audio.data,
    mimeType: audio.mime_type || "audio/wav",
  };
}
