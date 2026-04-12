import { z } from "zod";

export const retrieveBodySchema = z.object({
  projectId: z.string().uuid(),
  query: z.string().min(1).max(16_000),
  topK: z.number().int().min(1).max(50).optional(),
  includeCrossService: z.boolean().optional(),
});
