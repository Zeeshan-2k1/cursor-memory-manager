import Link from "next/link";
import { SignOutButton } from "@/components/sign-out-button";
import { AddProjectForm } from "@/features/projects/add-project-form";
import { fetchMe, fetchProjectsList } from "@/lib/server-api";

export default async function ProjectsPage() {
  const projects = await fetchProjectsList();
  const me = await fetchMe();
  const creatable = me?.creatableOrganizations ?? [];

  return (
    <div className="mx-auto max-w-3xl p-6">
      <div className="mb-6 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-50">Projects</h1>
          <p className="mt-1 text-sm text-zinc-500">Select a project to open the dashboard.</p>
        </div>
        <SignOutButton />
      </div>
      {creatable.length > 0 ? (
        <div className="mb-8">
          <AddProjectForm organizations={creatable} />
        </div>
      ) : null}
      <ul className="mt-6 space-y-2">
        {projects.length === 0 ? (
          <li className="rounded-lg border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-500 dark:border-zinc-700">
            No projects yet.
            {creatable.length > 0
              ? " Use Add project above."
              : " Ask an org admin to grant access or create a project via the API / seed."}
          </li>
        ) : (
          projects.map((p) => (
            <li key={p.id}>
              <Link
                href={`/projects/${p.id}/memory`}
                className="block rounded-lg border border-zinc-200 bg-white p-4 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-zinc-800"
              >
                <span className="font-medium text-zinc-900 dark:text-zinc-100">{p.name}</span>
                <span className="ml-2 text-sm text-zinc-500">{p.slug}</span>
              </Link>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}
