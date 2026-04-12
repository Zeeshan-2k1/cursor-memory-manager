import { z } from "zod";

export const approveBodySchema = z.object({
  comment: z.string().max(4000).optional(),
});

export const rejectBodySchema = z.object({
  reason: z.string().min(1).max(8000),
});
