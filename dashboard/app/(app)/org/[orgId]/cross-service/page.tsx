import Link from "next/link";
import { CrossServiceView } from "@/features/cross-service/cross-service-view";
import { SignOutButton } from "@/components/sign-out-button";

export default async function CrossServicePage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return (
    <div className="min-h-screen">
      <header className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
        <Link href="/projects" className="text-sm text-zinc-500 hover:underline">
          ← Projects
        </Link>
        <SignOutButton />
      </header>
      <div className="p-6">
        <h1 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-50">Cross-service view</h1>
        <p className="mt-1 text-sm text-zinc-500">Organization dependency graph (org admin).</p>
        <div className="mt-6">
          <CrossServiceView orgId={orgId} />
        </div>
      </div>
    </div>
  );
}
