import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import {
  prepareBriefingScript,
  synthesizeChapterAudio,
  type BriefingFormat,
  type DialogueTurn,
} from "./server/gemini.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";

function formatApiError(err: unknown): { status: number; message: string } {
  const status =
    typeof err === "object" && err !== null && "status" in err
      ? Number((err as { status?: unknown }).status)
      : 500;
  const rawMessage =
    err instanceof Error ? err.message : "An unexpected error occurred.";

  if (status === 403 || rawMessage.includes("API_KEY_INVALID")) {
    return {
      status: 403,
      message:
        "Gemini API key was rejected. Please verify your key in Settings > Secrets.",
    };
  }
  if (status === 429 || rawMessage.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      message:
        "Rate limit reached on the Gemini API. Please wait a moment and try again.",
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: rawMessage,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "2mb" }));

  // Health check
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  // Prepare structured audio chapters from pasted articles or research notes
  app.post("/api/briefing/prepare", async (req, res) => {
    try {
      const { rawText, customTitle, format, narratorStyle } = req.body as {
        rawText?: string;
        customTitle?: string;
        format?: BriefingFormat;
        narratorStyle?: string;
      };

      if (typeof rawText !== "string" || rawText.trim().length < 40) {
        res.status(400).json({
          error:
            "Please paste at least 40 characters of an article or research notes.",
        });
        return;
      }

      const safeFormat: BriefingFormat =
        format === "full" || format === "dialogue" ? format : "concise";

      const result = await prepareBriefingScript({
        rawText,
        customTitle: typeof customTitle === "string" ? customTitle : undefined,
        format: safeFormat,
        narratorStyle:
          typeof narratorStyle === "string" && narratorStyle.trim()
            ? narratorStyle.trim()
            : "Clear, measured editorial anchor",
      });

      res.json(result);
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Synthesize a chapter into unary WAV audio using Gemini 3.8 TTS
  app.post("/api/briefing/synthesize", async (req, res) => {
    try {
      const { mode, text, dialogueTurns, voice, secondVoice, style } =
        req.body as {
          mode?: "single" | "dialogue";
          text?: string;
          dialogueTurns?: DialogueTurn[];
          voice?: string;
          secondVoice?: string;
          style?: string;
        };

      const safeMode = mode === "dialogue" ? "dialogue" : "single";

      const audio = await synthesizeChapterAudio({
        mode: safeMode,
        text: typeof text === "string" ? text : undefined,
        dialogueTurns: Array.isArray(dialogueTurns) ? dialogueTurns : undefined,
        voice: typeof voice === "string" ? voice : undefined,
        secondVoice: typeof secondVoice === "string" ? secondVoice : undefined,
        style: typeof style === "string" ? style : undefined,
      });

      res.json(audio);
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      const indexPath = path.join(distDir, "index.html");
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send("Build artifacts not found.");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Wayfare server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
