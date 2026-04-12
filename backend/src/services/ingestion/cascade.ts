import type { Env } from "../../config/env.js";
import { prisma } from "../../lib/prisma.js";

/**
 * PRD §4.6 — When a breaking change is detected, create HIGH priority pending items for dependent projects.
 */
export async function cascadeBreakingChangeToDependents(
  env: Env,
  input: { projectId: string; summary: string; diffExcerpt: string },
): Promise<void> {
  void env;
  const deps = await prisma.serviceDependency.findMany({
    where: { toProjectId: input.projectId, isActive: true },
    include: { fromProject: true },
  });

  const upstream = await prisma.project.findUnique({
    where: { id: input.projectId },
    select: { name: true, slug: true },
  });
  const upstreamLabel = upstream?.name ?? upstream?.slug ?? input.projectId;

  for (const d of deps) {
    const placeholderUser = await prisma.projectMembership.findFirst({
      where: { projectId: d.fromProjectId, role: "MANAGER" },
      select: { userId: true },
    });
    const submitter = placeholderUser?.userId ?? (await prisma.user.findFirst({ select: { id: true } }))?.id;
    if (!submitter) continue;

    const body = `Upstream breaking change in ${upstreamLabel}: ${input.summary}\n\n${input.diffExcerpt.slice(0, 1500)}`;

    const entry = await prisma.memoryEntry.create({
      data: {
        projectId: d.fromProjectId,
        type: "breaking_change",
        title: `Upstream breaking change: ${upstreamLabel}`,
        body,
        source: "auto_git",
        priority: "high",
        status: "pending",
        submittedById: submitter,
        agingScore: 1.0,
      },
    });

    await prisma.approvalQueueItem.create({
      data: {
        projectId: d.fromProjectId,
        memoryEntryId: entry.id,
        submittedBy: "system:cascade",
        priority: "breaking_change",
        diff: input.diffExcerpt || null,
        aiGeneratedSummary: body,
        mandatoryApproval: true,
        status: "pending",
      },
    });
  }
}
