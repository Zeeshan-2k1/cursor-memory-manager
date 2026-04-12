/**
 * In-memory pub/sub for dashboard WebSocket subscribers per project.
 */

export type ApprovalWsMessage =
  | { type: "pending_item_created"; projectId: string; itemId: string }
  | { type: "queue_changed"; projectId: string; itemId: string; status: "approved" | "rejected" };

const byProject = new Map<string, Set<(msg: ApprovalWsMessage) => void>>();

export function subscribeApprovals(
  projectId: string,
  fn: (msg: ApprovalWsMessage) => void,
): () => void {
  let set = byProject.get(projectId);
  if (!set) {
    set = new Set();
    byProject.set(projectId, set);
  }
  set.add(fn);
  return () => {
    set!.delete(fn);
    if (set!.size === 0) {
      byProject.delete(projectId);
    }
  };
}

export function broadcastApproval(projectId: string, message: ApprovalWsMessage): void {
  const set = byProject.get(projectId);
  if (!set) {
    return;
  }
  for (const fn of set) {
    fn(message);
  }
}
