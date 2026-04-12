"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import type { ProjectRole } from "@/lib/roles";

type NavProps = {
  projectId: string;
  orgId: string | null;
  membershipRole: ProjectRole | null;
};

export function AppSidebar({ projectId, orgId, membershipRole }: NavProps) {
  const pathname = usePathname();
  const manager = membershipRole === "MANAGER";

  const links = [
    { href: `/projects/${projectId}/memory`, label: "Memory bank" },
    { href: `/projects/${projectId}/approvals`, label: "Approvals" },
    { href: `/projects/${projectId}/chat`, label: "Chat" },
    { href: `/projects/${projectId}/sources`, label: "Sources" },
    { href: `/projects/${projectId}/explain`, label: "Explain repo" },
  ];

  const adminLinks = manager
    ? [
        { href: `/projects/${projectId}/users`, label: "Users" },
        { href: `/projects/${projectId}/audit`, label: "Audit log" },
      ]
    : [];

  const orgLinks =
    orgId && manager
      ? [{ href: `/org/${orgId}/cross-service`, label: "Cross-service" }]
      : [];

  return (
    <aside className="flex w-56 shrink-0 flex-col border-r border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="mb-6 text-sm font-semibold text-zinc-900 dark:text-zinc-100">CMM</div>
      <nav className="flex flex-col gap-1">
        {links.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className={cn(
              "rounded-md px-2 py-1.5 text-sm hover:bg-zinc-200 dark:hover:bg-zinc-800",
              pathname === l.href && "bg-zinc-200 font-medium dark:bg-zinc-800",
            )}
          >
            {l.label}
          </Link>
        ))}
        {adminLinks.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className={cn(
              "rounded-md px-2 py-1.5 text-sm hover:bg-zinc-200 dark:hover:bg-zinc-800",
              pathname === l.href && "bg-zinc-200 font-medium dark:bg-zinc-800",
            )}
          >
            {l.label}
          </Link>
        ))}
        {orgLinks.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className={cn(
              "rounded-md px-2 py-1.5 text-sm hover:bg-zinc-200 dark:hover:bg-zinc-800",
              pathname === l.href && "bg-zinc-200 font-medium dark:bg-zinc-800",
            )}
          >
            {l.label}
          </Link>
        ))}
        <Link
          href="/settings/api-keys"
          className={cn(
            "mt-4 rounded-md px-2 py-1.5 text-sm hover:bg-zinc-200 dark:hover:bg-zinc-800",
            pathname === "/settings/api-keys" && "bg-zinc-200 font-medium dark:bg-zinc-800",
          )}
        >
          API keys
        </Link>
        <Link
          href="/projects"
          className="mt-2 rounded-md px-2 py-1.5 text-sm text-zinc-600 hover:bg-zinc-200 dark:text-zinc-400 dark:hover:bg-zinc-800"
        >
          All projects
        </Link>
      </nav>
    </aside>
  );
}
