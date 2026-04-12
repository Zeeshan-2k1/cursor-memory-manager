import { randomBytes } from "crypto";
import type { ApiKeyType } from "../lib/prisma-types.js";
import { API_KEY_PREFIX_LENGTH } from "../constants.js";
import type { Env } from "../config/env.js";
import { hashApiKey } from "../lib/bcrypt.js";
import { prisma } from "../lib/prisma.js";

export function generateApiKeyString(type: ApiKeyType): string {
  const hex = randomBytes(32).toString("hex");
  return `cmm_${type}_sk_${hex}`;
}

export function keyPrefixFromFull(fullKey: string): string {
  return fullKey.slice(0, API_KEY_PREFIX_LENGTH);
}

export async function createApiKeyForUser(
  env: Env,
  userId: string,
  input: { label?: string | null; scopes: string[]; keyType: ApiKeyType },
): Promise<{ id: string; key: string; label: string | null }> {
  const fullKey = generateApiKeyString(input.keyType);
  const keyPrefix = keyPrefixFromFull(fullKey);
  const keyHash = await hashApiKey(fullKey, env);

  const row = await prisma.apiKey.create({
    data: {
      userId,
      keyHash,
      keyPrefix,
      keyType: input.keyType,
      label: input.label ?? null,
      scopes: input.scopes,
      isActive: true,
    },
    select: { id: true, label: true },
  });

  return { id: row.id, key: fullKey, label: row.label };
}
