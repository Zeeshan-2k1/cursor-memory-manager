"use client";

import { useMutation } from "@tanstack/react-query";
import { useId, useState } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const chatResponseSchema = z.object({
  answer: z.string(),
  contextEntries: z.array(
    z.object({
      type: z.string(),
      title: z.string(),
      agingScore: z.number(),
    }),
  ),
  stub: z.boolean().optional(),
});

type Msg = {
  id: string;
  role: "user" | "assistant";
  text: string;
  contextEntries?: z.infer<typeof chatResponseSchema>["contextEntries"];
  stub?: boolean;
};

export function ProjectChat({ projectId }: { projectId: string }) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [cross, setCross] = useState(false);
  const idPrefix = useId();

  const send = useMutation({
    mutationFn: async (query: string) => {
      const r = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, query, includeCrossService: cross }),
      });
      const json: unknown = await r.json();
      if (!r.ok) {
        throw new Error(typeof json === "object" && json && "error" in json ? String((json as { error: unknown }).error) : "Chat failed");
      }
      return chatResponseSchema.parse(json);
    },
    onMutate: async (query) => {
      setMessages((m) => [...m, { id: crypto.randomUUID(), role: "user", text: query }]);
      setInput("");
    },
    onSuccess: (data) => {
      setMessages((m) => [
        ...m,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          text: data.answer,
          contextEntries: data.contextEntries,
          stub: data.stub,
        },
      ]);
    },
  });

  async function vote(responseId: string, delta: 1 | -1) {
    await fetch("/api/chat/vote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ responseId, vote: delta }),
    });
  }

  return (
    <div className="flex min-h-[420px] flex-col gap-4">
      <div className="flex flex-wrap items-center gap-4 border-b border-zinc-200 pb-4 dark:border-zinc-800">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={cross} onChange={(e) => setCross(e.target.checked)} />
          Include cross-service context
        </label>
      </div>
      <div className="flex-1 space-y-4 overflow-y-auto rounded-lg border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-950">
        {messages.length === 0 ? (
          <p className="text-sm text-zinc-500">Ask a question about this project. Context is retrieved via POST /api/v1/retrieve, then Google Gemini (when configured).</p>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`rounded-lg p-3 ${msg.role === "user" ? "ml-8 bg-white dark:bg-zinc-900" : "mr-8 bg-zinc-200 dark:bg-zinc-800"}`}
            >
              <p className="whitespace-pre-wrap text-sm text-zinc-900 dark:text-zinc-100">{msg.text}</p>
              {msg.role === "assistant" && msg.contextEntries && msg.contextEntries.length > 0 ? (
                <details className="mt-2 text-xs">
                  <summary className="cursor-pointer text-zinc-600 dark:text-zinc-400">Context used</summary>
                  <ul className="mt-2 list-inside list-disc space-y-1 text-zinc-600 dark:text-zinc-400">
                    {msg.contextEntries.map((e, i) => (
                      <li key={`${idPrefix}-${i}`}>
                        {e.type} · {e.title} · score {e.agingScore.toFixed(2)}
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}
              {msg.role === "assistant" ? (
                <div className="mt-2 flex gap-2">
                  <Button type="button" variant="ghost" className="h-8 text-xs" onClick={() => vote(msg.id, 1)}>
                    Upvote
                  </Button>
                  <Button type="button" variant="ghost" className="h-8 text-xs" onClick={() => vote(msg.id, -1)}>
                    Downvote
                  </Button>
                </div>
              ) : null}
            </div>
          ))
        )}
        {send.isError ? (
          <p className="text-sm text-red-600">{(send.error as Error).message}</p>
        ) : null}
      </div>
      <form
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          const q = input.trim();
          if (!q || send.isPending) return;
          void send.mutateAsync(q);
        }}
      >
        <div className="flex-1">
          <Label htmlFor="chat-q" className="sr-only">
            Query
          </Label>
          <Input
            id="chat-q"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about architecture, decisions, pitfalls…"
          />
        </div>
        <Button type="submit" disabled={send.isPending}>
          {send.isPending ? "Sending…" : "Send"}
        </Button>
      </form>
    </div>
  );
}
