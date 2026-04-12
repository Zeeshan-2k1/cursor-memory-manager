import { z } from "zod";

export const createDependencyBodySchema = z.object({
  fromProjectId: z.string().uuid(),
  toProjectId: z.string().uuid(),
  dependencyType: z.enum([
    "api_call",
    "event",
    "shared_schema",
    "shared_db",
    "config_dependency",
  ]),
  contractRef: z.string().max(2000).optional(),
  notes: z.string().max(8000).optional(),
});
