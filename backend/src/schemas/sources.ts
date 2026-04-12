import { z } from "zod";

export const createSourceBodySchema = z.object({
  url: z.string().url().optional(),
  name: z.string().min(1).max(500),
  type: z.enum(["document", "link", "note"]).optional(),
});
