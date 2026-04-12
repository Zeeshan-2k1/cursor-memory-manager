import type { Env } from "../../config/env.js";

export type GeneratedMemory = {
  title: string;
  body: string;
  type:
    | "architecture"
    | "decision"
    | "pattern"
    | "gotcha"
    | "constraint"
    | "progress"
    | "breaking_change";
  tags: string[];
  relatedEntryIds: string[];
};

const SYSTEM_TEXT =
  "You output a single JSON object only, with keys: title (string), body (string), type (one of architecture|decision|pattern|gotcha|constraint|progress|breaking_change), tags (string array), relatedEntryIds (uuid array, may be empty).";

function parseJsonFromModelText(text: string): unknown {
  const t = text.trim();
  const unfenced = t.startsWith("```")
    ? t.replace(/^```(?:json)?\n?/i, "").replace(/\n?```\s*$/i, "")
    : t;
  return JSON.parse(unfenced) as unknown;
}

function extractGeminiText(json: unknown): string {
  const j = json as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
    error?: { message?: string; code?: number };
  };
  if (j.error?.message) {
    throw new Error(`Gemini API error: ${j.error.message}`);
  }
  const parts = j.candidates?.[0]?.content?.parts;
  const text = parts?.map((p) => p.text ?? "").join("") ?? "";
  if (!text) {
    throw new Error("Empty response from Gemini");
  }
  return text;
}

export async function generateMemoryFromDiff(
  env: Env,
  input: {
    diff: string;
    commitMessage: string;
    changedFiles: string[];
    contextSnippets: string;
  },
): Promise<GeneratedMemory> {
  const key = env.GEMINI_API_KEY;
  if (!key) {
    return {
      title: `Commit: ${input.commitMessage.slice(0, 80)}`,
      body: input.diff.slice(0, 4000),
      type: "progress",
      tags: [],
      relatedEntryIds: [],
    };
  }

  const model = env.GEMINI_MODEL;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;

  const userText = `Summarize this change for a team memory bank.\n\nCommit message:\n${input.commitMessage}\n\nChanged files:\n${input.changedFiles.join("\n")}\n\nDiff excerpt:\n${input.diff}\n\nApproved memory context (may be empty):\n${input.contextSnippets}`;

  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: SYSTEM_TEXT }],
      },
      contents: [
        {
          role: "user",
          parts: [{ text: userText }],
        },
      ],
      generationConfig: {
        maxOutputTokens: 2048,
        responseMimeType: "application/json",
      },
    }),
  });

  const rawJson: unknown = await res.json();
  if (!res.ok) {
    const err = rawJson as { error?: { message?: string } };
    throw new Error(
      `Gemini API error ${res.status}: ${err.error?.message ?? JSON.stringify(rawJson)}`,
    );
  }

  const text = extractGeminiText(rawJson);
  const parsed = parseJsonFromModelText(text) as GeneratedMemory;
  if (!parsed.title || !parsed.body || !parsed.type) {
    throw new Error("Invalid structured output from model");
  }
  return parsed;
}
