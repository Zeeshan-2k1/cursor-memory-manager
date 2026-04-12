import type { Env } from "../../config/env.js";

export async function embedText(env: Env, text: string): Promise<number[]> {
  const key = env.OPENAI_API_KEY;
  if (!key) {
    throw new Error("OPENAI_API_KEY is not configured");
  }
  const res = await fetch(`${env.EMBEDDING_BASE_URL.replace(/\/$/, "")}/embeddings`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: env.EMBEDDING_MODEL,
      input: text,
    }),
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`Embedding API error ${res.status}: ${t}`);
  }
  const json = (await res.json()) as {
    data?: { embedding?: number[] }[];
  };
  const emb = json.data?.[0]?.embedding;
  if (!emb || emb.length !== 1536) {
    throw new Error("Invalid embedding response");
  }
  return emb;
}

export function vectorLiteral(embedding: number[]): string {
  return `[${embedding.join(",")}]`;
}
