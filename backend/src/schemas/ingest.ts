import { z } from "zod";

export const ingestBodySchema = z.object({
  projectId: z.string().uuid(),
  diff: z.string().max(64_000).optional(),
  commitMessage: z.string().max(16_000).optional(),
  changedFiles: z.array(z.string()).default([]),
  classification: z
    .object({
      priority: z.enum(["standard", "high"]).optional(),
      breakingChangeFlags: z.array(z.string()).optional(),
    })
    .optional(),
  metadata: z.record(z.unknown()).optional(),
  localContextSnapshot: z.string().max(128_000).optional(),
});
