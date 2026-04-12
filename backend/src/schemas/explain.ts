import { z } from "zod";

export const explainProjectBodySchema = z.object({
  regenerate: z.boolean().optional(),
});
