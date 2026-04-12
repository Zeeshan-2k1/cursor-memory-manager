import { Queue, Worker, type JobsOptions } from "bullmq";
import type { Env } from "../../config/env.js";
import { getRedis } from "../../lib/redis.js";
import { processIngestJob } from "./processor.js";

export const INGEST_QUEUE_NAME = "cmm-ingest";

export type IngestJobData = {
  projectId: string;
  submittedByUserId: string;
  diff?: string;
  commitMessage?: string;
  changedFiles: string[];
  classification?: {
    priority?: "standard" | "high";
    breakingChangeFlags?: string[];
  };
  metadata?: Record<string, unknown>;
  localContextSnapshot?: string;
};

export function createIngestQueue(env: Env): Queue<IngestJobData> {
  const connection = getRedis(env);
  return new Queue<IngestJobData>(INGEST_QUEUE_NAME, { connection });
}

export function createIngestWorker(env: Env): Worker<IngestJobData> {
  const connection = getRedis(env);
  return new Worker<IngestJobData>(
    INGEST_QUEUE_NAME,
    async (job) => {
      await processIngestJob(env, job.data);
    },
    { connection },
  );
}

export async function enqueueIngest(
  queue: Queue<IngestJobData>,
  data: IngestJobData,
  opts?: JobsOptions,
): Promise<void> {
  await queue.add("ingest", data, {
    attempts: 3,
    backoff: { type: "exponential", delay: 2000 },
    removeOnComplete: true,
    removeOnFail: false,
    ...opts,
  });
}
