/**
 * Absolute backend URL for server-side fetch (Auth.js callbacks, Route Handlers).
 */
export function getBackendUrl(): string {
  return process.env.BACKEND_URL ?? "http://127.0.0.1:3000";
}
