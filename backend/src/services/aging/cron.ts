import cron from "node-cron";
import type { Env } from "../../config/env.js";
import { prisma } from "../../lib/prisma.js";
import { computeAgingScore } from "./decay.js";

export function startAgingCron(env: Env, logger: { info: (m: string) => void }): cron.ScheduledTask {
  void env;
  return cron.schedule("0 3 * * *", async () => {
    logger.info("aging: daily recompute start");
    const batchSize = 500;
    let offset = 0;
    for (;;) {
      const batch = await prisma.memoryEntry.findMany({
        skip: offset,
        take: batchSize,
        orderBy: { id: "asc" },
        select: {
          id: true,
          type: true,
          lastAccessedAt: true,
          accessCount: true,
        },
      });
      if (batch.length === 0) break;
      for (const row of batch) {
        const agingScore = computeAgingScore({
          type: row.type,
          lastAccessedAt: row.lastAccessedAt,
          accessCount: row.accessCount,
        });
        await prisma.memoryEntry.update({
          where: { id: row.id },
          data: { agingScore },
        });
      }
      offset += batch.length;
      if (batch.length < batchSize) break;
    }
    logger.info("aging: daily recompute done");
  });
}
