import { purgeExpiredDeviceSessions } from "./device-auth.js";

/** Run every 10 minutes; returns deleted row count. */
export function startDeviceAuthCleanup(log: { info: (m: string) => void }): NodeJS.Timeout {
  const intervalMs = 10 * 60 * 1000;
  return setInterval(() => {
    void purgeExpiredDeviceSessions()
      .then((n) => {
        if (n > 0) {
          log.info(`device_auth_cleanup: removed ${n} stale session(s)`);
        }
      })
      .catch((err: unknown) => {
        log.info(`device_auth_cleanup failed: ${String(err)}`);
      });
  }, intervalMs);
}
