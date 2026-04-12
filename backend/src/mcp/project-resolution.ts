import { z } from "zod";
import { normalizeGitRemote } from "../lib/git-remote.js";
import { listProjectsForUser } from "../services/projects/list-accessible.js";

/** Header Cursor / clients send so MCP can infer `project_id` when omitted. */
export const MCP_GIT_REMOTE_HEADER = "x-cmm-git-remote";

export async function resolveProjectIdOrError(
  userId: string,
  explicit: string | undefined,
  gitRemoteHeader: string | undefined,
): Promise<{ ok: true; projectId: string } | { ok: false; message: string }> {
  if (explicit?.length) {
    const uuid = z.string().uuid().safeParse(explicit);
    if (!uuid.success) {
      return { ok: false, message: "project_id must be a valid UUID." };
    }
    return { ok: true, projectId: uuid.data };
  }

  const raw = gitRemoteHeader?.trim();
  if (!raw) {
    return {
      ok: false,
      message: "Provide project_id or the X-CMM-Git-Remote header for this repository.",
    };
  }

  const projects = await listProjectsForUser(userId);
  const norm = normalizeGitRemote(raw);
  const hits = projects.filter(
    (p) => p.gitRemoteUrl != null && p.gitRemoteUrl !== "" && normalizeGitRemote(p.gitRemoteUrl) === norm,
  );
  if (hits.length === 0) {
    return { ok: false, message: "No accessible project matches the given git remote." };
  }
  if (hits.length > 1) {
    return {
      ok: false,
      message: "Multiple projects match this git remote; pass project_id explicitly.",
    };
  }
  return { ok: true, projectId: hits[0].id };
}
