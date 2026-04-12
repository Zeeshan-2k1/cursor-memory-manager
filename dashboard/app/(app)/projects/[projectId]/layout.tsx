import Link from "next/link";
import { notFound } from "next/navigation";
import { AppSidebar } from "@/components/app-sidebar";
import { auth } from "@/auth";
import { fetchProjectContext } from "@/lib/server-api";
import { isManagerOrAbove } from "@/lib/roles";
import { SignOutButton } from "@/components/sign-out-button";

export default async function ProjectLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  const ctx = await fetchProjectContext(projectId);
  if (!ctx) {
    notFound();
  }
  const session = await auth();
  const manager = isManagerOrAbove(ctx.membershipRole, session?.user?.isSuperAdmin ?? false);

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <AppSidebar
        projectId={projectId}
        orgId={ctx.project.organizationId}
        membershipRole={ctx.membershipRole}
      />
      <div className="flex min-h-screen flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <div>
            <Link href="/projects" className="text-sm text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200">
              Projects
            </Link>
            <span className="mx-2 text-zinc-400">/</span>
            <span className="font-medium text-zinc-900 dark:text-zinc-100">{ctx.project.name}</span>
            {!manager ? (
              <span className="ml-2 rounded bg-zinc-200 px-2 py-0.5 text-xs dark:bg-zinc-800">
                {ctx.membershipRole ?? "—"}
              </span>
            ) : null}
          </div>
          <SignOutButton />
        </header>
        <main className="flex-1 p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
