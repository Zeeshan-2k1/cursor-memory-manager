import { NextResponse } from "next/server";

/**
 * JSON response when the dashboard cannot connect to the Fastify API (ECONNREFUSED, etc.).
 */
export function jsonBackendUnreachable(backendUrl: string): NextResponse {
  return NextResponse.json(
    {
      error: "Backend unreachable",
      details: `Cannot reach the CMM API at ${backendUrl}. Start the backend from the repo (e.g. \`cd backend && npm run dev\`) and ensure BACKEND_URL in dashboard/.env.local matches the server host and port (default http://127.0.0.1:3000).`,
    },
    { status: 503 },
  );
}
