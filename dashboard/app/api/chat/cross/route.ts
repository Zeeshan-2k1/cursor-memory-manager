import { auth } from "@/auth";
import { geminiGenerateContent, getGeminiConfig } from "@/lib/gemini-chat";
import { getBackendUrl } from "@/lib/server-backend";
import { z } from "zod";

const bodySchema = z.object({
  projectIds: z.array(z.string().uuid()).min(1).max(20),
  query: z.string().min(1).max(16_000),
});

const retrieveEntrySchema = z.object({
  id: z.string().uuid(),
  type: z.string(),
  title: z.string(),
  body: z.string(),
  tags: z.array(z.string()),
  score: z.number(),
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
  const merged: z.infer<typeof retrieveEntrySchema>[] = [];
  for (const projectId of parsed.data.projectIds) {
    const retrieveRes = await fetch(`${backend}/api/v1/retrieve`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.accessToken}`,
      },
      body: JSON.stringify({
        projectId,
        query: parsed.data.query,
        topK: 8,
        includeCrossService: true,
      }),
    });
    if (!retrieveRes.ok) {
      continue;
    }
    const rj: unknown = await retrieveRes.json();
    const list = z.object({ entries: z.array(retrieveEntrySchema) }).safeParse(rj);
    if (list.success) {
      for (const e of list.data.entries) {
        const prev = merged.find((x) => x.id === e.id);
        if (!prev || e.score > prev.score) {
          merged.push(e);
        }
      }
    }
  }
  merged.sort((a, b) => b.score - a.score);

  const { apiKey: geminiKey, model } = getGeminiConfig();
  if (!geminiKey) {
    return Response.json({
      answer:
        "Set GEMINI_API_KEY for Google Gemini. Merged retrieval across selected services is prepared server-side.",
      stub: true,
    });
  }

  const contextBlock = merged
    .slice(0, 24)
    .map((e, i) => `[${i + 1}] ${e.type}: ${e.title}\n${e.body.slice(0, 1500)}`)
    .join("\n\n---\n\n");

  const systemInstruction =
    "You assist with multi-service context from approved memory banks. Answer from the retrieved entries; if insufficient, say so.";

  const userText = `Multi-service context:\n${contextBlock}\n\nQuestion:\n${parsed.data.query}`;

  const result = await geminiGenerateContent({
    apiKey: geminiKey,
    model,
    systemInstruction,
    userText,
    maxOutputTokens: 4096,
  });

  if (!result.ok) {
    return Response.json({ answer: `Gemini error: ${result.message}`, stub: true }, { status: 502 });
  }

  return Response.json({ answer: result.text, stub: false });
}
