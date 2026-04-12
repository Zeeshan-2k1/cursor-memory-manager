import { describe, expect, it } from "vitest";
import { createHmac } from "crypto";
import { verifyWebhookHmacSha256Hex } from "../src/lib/hmac.js";

describe("webhook HMAC", () => {
  it("accepts valid hex signature", () => {
    const secret = "a".repeat(32);
    const payload = '{"a":1}';
    const hex = createHmac("sha256", secret).update(payload, "utf8").digest("hex");
    expect(verifyWebhookHmacSha256Hex(secret, payload, hex)).toBe(true);
    expect(verifyWebhookHmacSha256Hex(secret, payload, "deadbeef")).toBe(false);
  });
});
