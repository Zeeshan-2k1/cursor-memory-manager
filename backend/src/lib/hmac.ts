import { createHmac, timingSafeEqual } from "crypto";

export function verifyWebhookHmacSha256Hex(
  secret: string,
  payloadUtf8: string,
  headerValue: string | undefined,
): boolean {
  if (!headerValue) return false;
  const expectedHex = createHmac("sha256", secret).update(payloadUtf8, "utf8").digest("hex");
  try {
    const a = Buffer.from(expectedHex, "hex");
    const b = Buffer.from(headerValue.trim(), "hex");
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}
