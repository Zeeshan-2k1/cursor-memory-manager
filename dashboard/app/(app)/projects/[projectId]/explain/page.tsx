import { ExplainRepoView } from "@/features/explain/explain-repo-view";

export default async function ExplainPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  return (
    <div>
      <h2 className="text-xl font-semibold text-zinc-900 dark:text-zinc-50">Explain this repo</h2>
      <p className="mt-1 text-sm text-zinc-500">Onboarding doc from approved memory (POST /api/v1/projects/:id/explain).</p>
      <div className="mt-6">
        <ExplainRepoView projectId={projectId} />
      </div>
    </div>
  );
}
