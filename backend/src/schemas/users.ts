import { z } from "zod";

export const inviteUserBodySchema = z.object({
  email: z.string().email(),
  projectId: z.string().uuid(),
  role: z.enum(["VIEWER", "DEVELOPER", "MANAGER"]),
});

export const updateUserRoleBodySchema = z.object({
  projectId: z.string().uuid(),
  role: z.enum(["VIEWER", "DEVELOPER", "MANAGER"]),
});
