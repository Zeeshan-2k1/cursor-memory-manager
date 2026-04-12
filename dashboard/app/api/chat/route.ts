import { auth } from "@/auth";
import { geminiGenerateContent, getGeminiConfig } from "@/lib/gemini-chat";
import { getBackendUrl } from "@/lib/server-backend";
import { z } from "zod";

const bodySchema = z.object({
  projectId: z.string().uuid(),
  query: z.string().min(1).max(16_000),
  includeCrossService: z.boolean().optional(),
});

const retrieveEntrySchema = z.object({
  id: z.string().uuid(),
  type: z.string(),
  title: z.string(),
  body: z.string(),
  tags: z.array(z.string()),
  score: z.number(),
});

const retrieveResponseSchema = z.object({
  entries: z.array(retrieveEntrySchema),
  includeCrossService: z.boolean().optional(),
});

export async function POST(req: Request): Promise<Response> {
  const session = await auth();
  if (!session?.accessToken) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const json: unknown = await req.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return Response.json({ error: "Invalid body", details: parsed.error.flatten() }, { status: 400 });
  }

  const backend = getBackendUrl();
  const retrieveRes = await fetch(`${backend}/api/v1/retrieve`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session.accessToken}`,
    },
    body: JSON.stringify({
      projectId: parsed.data.projectId,
      query: parsed.data.query,
      topK: 12,
      includeCrossService: parsed.data.includeCrossService ?? false,
    }),
  });

  if (!retrieveRes.ok) {
    const errText = await retrieveRes.text();
    return Response.json({ error: errText || "Retrieve failed" }, { status: retrieveRes.status });
  }

  const retrieveJson: unknown = await retrieveRes.json();
  const retrieveParsed = retrieveResponseSchema.safeParse(retrieveJson);
  if (!retrieveParsed.success) {
    return Response.json({ error: "Unexpected retrieve shape" }, { status: 502 });
  }

  const entries = retrieveParsed.data.entries.map((e) => ({
    type: e.type,
    title: e.title,
    agingScore: e.score,
  }));

  const { apiKey: geminiKey, model } = getGeminiConfig();
  if (!geminiKey) {
    return Response.json({
      answer:
        "Configure GEMINI_API_KEY on the dashboard server to enable Google Gemini. Below is the retrieved context that would be sent to the model.",
      contextEntries: entries,
      stub: true,
    });
  }

  const contextBlock = retrieveParsed.data.entries
    .map((e, i) => `[${i + 1}] ${e.type}: ${e.title}\n${e.body.slice(0, 2000)}`)
    .join("\n\n---\n\n");

  const systemInstruction =
    "You assist developers using an approved team memory bank. Answer from the retrieved entries; if they are insufficient, say so clearly.";

  const userText = `Use the following retrieved memory entries.\n\n${contextBlock}\n\nQuestion:\n${parsed.data.query}`;

  const result = await geminiGenerateContent({
    apiKey: geminiKey,
    model,
    systemInstruction,
    userText,
    maxOutputTokens: 4096,
  });

  if (!result.ok) {
    return Response.json(
      { error: result.message, contextEntries: entries, stub: true },
      { status: result.status >= 400 && result.status < 600 ? result.status : 502 },
    );
  }

  return Response.json({
    answer: result.text,
    contextEntries: entries,
    stub: false,
  });
}
