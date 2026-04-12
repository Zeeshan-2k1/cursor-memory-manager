import { SourcesView } from "@/features/sources/sources-view";

export default async function SourcesPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  return (
    <div>
      <h2 className="text-xl font-semibold text-zinc-900 dark:text-zinc-50">Sources</h2>
      <p className="mt-1 text-sm text-zinc-500">Submitted sources enter the approval queue before becoming active.</p>
      <div className="mt-6">
        <SourcesView projectId={projectId} />
      </div>
    </div>
  );
}
