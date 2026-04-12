import { broadcastApproval } from "./approval-events.js";

export async function notifyManagersStub(input: {
  projectId: string;
  approvalId: string;
  priority: string;
}): Promise<void> {
  broadcastApproval(input.projectId, {
    type: "pending_item_created",
    projectId: input.projectId,
    itemId: input.approvalId,
  });
}
