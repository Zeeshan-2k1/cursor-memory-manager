import { z } from "zod";

export const uuidParam = z.object({
  id: z.string().uuid(),
});

export const projectIdParam = z.object({
  id: z.string().uuid(),
});

export const orgIdParam = z.object({
  id: z.string().uuid(),
});
