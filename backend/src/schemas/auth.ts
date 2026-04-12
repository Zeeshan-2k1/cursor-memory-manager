import { z } from "zod";

export const loginBodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const registerBodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export const createApiKeyBodySchema = z.object({
  label: z.string().max(200).optional(),
  scopes: z.array(z.string()).optional(),
  keyType: z.enum(["dev", "svc"]).default("dev"),
});

export const apiKeyIdParamSchema = z.object({
  id: z.string().uuid(),
});

export const deviceAuthStartBodySchema = z.object({
  client_id: z.string().max(64).optional(),
});

export const deviceAuthTokenBodySchema = z.object({
  device_code: z.string().min(32),
});

export const deviceAuthApproveBodySchema = z.object({
  user_code: z.string().min(4).max(32),
});
