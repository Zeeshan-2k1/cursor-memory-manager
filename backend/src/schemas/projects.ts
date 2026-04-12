import { z } from "zod";

/** CLI may omit organizationId when user has exactly one creatable org; slug can be derived from name. */
export const createProjectBodySchema = z.object({
  name: z.string().min(1).max(200),
  slug: z.string().min(1).max(200).optional(),
  description: z.string().max(8000).optional(),
  organizationId: z.string().uuid().optional(),
  stack: z.array(z.string()).optional(),
  language: z.string().optional(),
  framework: z.string().optional(),
  codeStyle: z.string().optional(),
  constraints: z.string().optional(),
  remoteUrl: z.string().max(2048).optional(),
});

export const updateProjectBodySchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().max(8000).optional(),
  stack: z.array(z.string()).optional(),
  language: z.string().optional(),
  framework: z.string().optional(),
  codeStyle: z.string().optional(),
  constraints: z.string().optional(),
  agentVersion: z.string().optional(),
  gitRemoteUrl: z.string().max(2048).nullable().optional(),
});
