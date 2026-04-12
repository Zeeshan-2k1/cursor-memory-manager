"use client";

import { useSession } from "next-auth/react";
import { useEffect, useRef } from "react";

export type ApprovalWsPayload =
  | { type: "subscribed"; projectId: string }
  | { type: "pending_item_created"; projectId: string; itemId: string }
  | { type: "queue_changed"; projectId: string; itemId: string; status: "approved" | "rejected" };

export function useApprovalWebSocket(
  projectId: string,
  onEvent: (msg: ApprovalWsPayload) => void,
): void {
  const { data: session, status } = useSession();
  const token = session?.accessToken;
  const cb = useRef(onEvent);
  cb.current = onEvent;

  useEffect(() => {
    if (status !== "authenticated" || !token) {
      return;
    }
    const base = process.env.NEXT_PUBLIC_WS_BASE ?? "ws://127.0.0.1:3000";
    const url = `${base.replace(/\/$/, "")}/api/v1/ws/approvals?projectId=${encodeURIComponent(projectId)}&token=${encodeURIComponent(token)}`;
    const ws = new WebSocket(url);
    ws.onmessage = (ev: MessageEvent<string>) => {
      try {
        const msg = JSON.parse(ev.data) as ApprovalWsPayload;
        cb.current(msg);
      } catch {
        /* ignore */
      }
    };
    return () => {
      ws.close();
    };
  }, [projectId, token, status]);
}
