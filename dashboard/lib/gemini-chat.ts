/**
 * Server-side Google Gemini calls for dashboard chat routes (Generative Language API).
 */

export function getGeminiConfig(): { apiKey: string | undefined; model: string } {
  return {
    apiKey: process.env.GEMINI_API_KEY,
    model: process.env.GEMINI_MODEL ?? "gemini-2.0-flash",
  };
}

export function extractGeminiResponseText(json: unknown): string {
  const j = json as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    error?: { message?: string };
  };
  if (j.error?.message) {
    return "";
  }
  const parts = j.candidates?.[0]?.content?.parts;
  return parts?.map((p) => p.text ?? "").join("") ?? "";
}

export type GeminiResult =
  | { ok: true; text: string }
  | { ok: false; status: number; message: string };

export async function geminiGenerateContent(params: {
  apiKey: string;
  model: string;
  systemInstruction?: string;
  userText: string;
  maxOutputTokens?: number;
}): Promise<GeminiResult> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(params.model)}:generateContent?key=${encodeURIComponent(params.apiKey)}`;

  const body: Record<string, unknown> = {
    contents: [
      {
        role: "user",
        parts: [{ text: params.userText }],
      },
    ],
    generationConfig: {
      maxOutputTokens: params.maxOutputTokens ?? 4096,
    },
  };

  if (params.systemInstruction) {
    body.systemInstruction = { parts: [{ text: params.systemInstruction }] };
  }

  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

  const rawJson: unknown = await res.json();

  if (!res.ok) {
    const err = rawJson as { error?: { message?: string } };
    return {
      ok: false,
      status: res.status,
      message: err.error?.message ?? JSON.stringify(rawJson),
    };
  }

  const text = extractGeminiResponseText(rawJson);
  if (!text) {
    const err = rawJson as { error?: { message?: string } };
    return {
      ok: false,
      status: 502,
      message: err.error?.message ?? "Empty response from Gemini",
    };
  }

  return { ok: true, text };
}
