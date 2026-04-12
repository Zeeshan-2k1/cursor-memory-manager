import Link from "next/link";
import { ApiKeysPanel } from "@/features/api-keys/api-keys-panel";
import { SignOutButton } from "@/components/sign-out-button";

export default function ApiKeysPage() {
  return (
    <div className="mx-auto max-w-3xl p-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <Link href="/projects" className="text-sm text-zinc-500 hover:underline">
            ← Projects
          </Link>
          <h1 className="mt-2 text-2xl font-semibold text-zinc-900 dark:text-zinc-50">API keys</h1>
          <p className="mt-1 text-sm text-zinc-500">
            Personal keys for the CMM agent and Cursor MCP. Only you can see this page.
          </p>
        </div>
        <SignOutButton />
      </div>
      <ApiKeysPanel />
    </div>
  );
}
