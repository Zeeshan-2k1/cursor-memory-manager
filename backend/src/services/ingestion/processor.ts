import type {
  MemorySource,
  MemoryStatus,
  MemoryType,
  Priority,
  QueuePriority,
} from "../../lib/prisma-types.js";
import type { Env } from "../../config/env.js";
import { prisma } from "../../lib/prisma.js";
import { generateMemoryFromDiff } from "./gemini.js";
import { classifyBreakingChangeServerSide } from "./breaking-change-server.js";
import { embedText, vectorLiteral } from "./embeddings.js";
import type { IngestJobData } from "./queue.js";
import { notifyManagersStub } from "../notifications.js";
import { cascadeBreakingChangeToDependents } from "./cascade.js";

function mapGeneratedType(t: string): MemoryType {
  const allowed: MemoryType[] = [
    "architecture",
    "decision",
    "pattern",
    "gotcha",
    "constraint",
    "progress",
    "breaking_change",
  ];
  return (allowed.includes(t as MemoryType) ? t : "progress") as MemoryType;
}

export async function processIngestJob(
  env: Env,
  data: IngestJobData,
): Promise<void> {
  const diff = data.diff ?? "";
  const commitMessage = data.commitMessage ?? "";
  const changedFiles = data.changedFiles ?? [];

  const serverClass = classifyBreakingChangeServerSide({
    diff,
    changedFiles,
    agentFlags: data.classification?.breakingChangeFlags,
  });

  let queuePriority: QueuePriority = serverClass.queuePriority;
  if (
    data.classification?.priority === "high" &&
    queuePriority === "standard"
  ) {
    queuePriority = "high";
  }

  const topContext = await prisma.memoryEntry.findMany({
    where: { projectId: data.projectId, status: "approved" },
    orderBy: { updatedAt: "desc" },
    take: 5,
    select: { title: true, body: true, type: true },
  });

  const contextSnippets = topContext
    .map((m) => `- (${m.type}) ${m.title}: ${m.body.slice(0, 500)}`)
    .join("\n");

  const generated = await generateMemoryFromDiff(env, {
    diff,
    commitMessage,
    changedFiles,
    contextSnippets,
  });

  const embedInput = `${generated.title}\n${generated.body}`;
  const embedding = await embedText(env, embedInput);
  const vec = vectorLiteral(embedding);

  const memoryType = mapGeneratedType(generated.type);
  const priority: Priority =
    queuePriority === "breaking_change" || queuePriority === "high"
      ? "high"
      : "standard";

  const entry = await prisma.memoryEntry.create({
    data: {
      projectId: data.projectId,
      type: memoryType,
      title: generated.title,
      body: generated.body,
      source: "auto_git" as MemorySource,
      sourceRef: (data.metadata?.commitSha as string | undefined) ?? null,
      priority,
      status: "pending" as MemoryStatus,
      submittedById: data.submittedByUserId,
      tags: generated.tags,
      lastAccessedAt: new Date(),
      agingScore: 1.0,
    },
  });

  await prisma.$executeRawUnsafe(
    `UPDATE "MemoryEntry" SET embedding = $1::vector WHERE id = $2::uuid`,
    vec,
    entry.id,
  );

  const superseded = await prisma.$queryRawUnsafe<
    { id: string; sim: number }[]
  >(
    `SELECT id, 1 - (embedding <=> $1::vector) AS sim
     FROM "MemoryEntry"
     WHERE "projectId" = $2::uuid
       AND status = 'approved'
       AND id <> $3::uuid
       AND embedding IS NOT NULL
       AND 1 - (embedding <=> $1::vector) > 0.92
     ORDER BY sim DESC
     LIMIT 5`,
    vec,
    data.projectId,
    entry.id,
  );

  const aiSummaryParts = [
    generated.body.slice(0, 1500),
    superseded.length
      ? `Possible supersession candidates: ${superseded.map((s) => s.id).join(", ")}`
      : "",
  ];

  const approval = await prisma.approvalQueueItem.create({
    data: {
      projectId: data.projectId,
      memoryEntryId: entry.id,
      submittedBy: data.submittedByUserId,
      priority: queuePriority,
      diff: diff || null,
      commitMessage: commitMessage || null,
      changedFiles,
      aiGeneratedSummary: aiSummaryParts.filter(Boolean).join("\n\n"),
      mandatoryApproval:
        serverClass.mandatoryApproval || queuePriority === "breaking_change",
      status: "pending",
    },
  });

  if (serverClass.crossServiceAlert && serverClass.mandatoryApproval) {
    await cascadeBreakingChangeToDependents(env, {
      projectId: data.projectId,
      summary: generated.title,
      diffExcerpt: diff.slice(0, 2000),
    });
  }

  await notifyManagersStub({
    projectId: data.projectId,
    approvalId: approval.id,
    priority: queuePriority,
  });
}
