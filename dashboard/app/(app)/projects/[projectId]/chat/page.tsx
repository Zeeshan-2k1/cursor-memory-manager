import { ProjectChat } from "@/features/chat/project-chat";

export default async function ChatPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  return (
    <div>
      <h2 className="text-xl font-semibold text-zinc-900 dark:text-zinc-50">Project chat</h2>
      <p className="mt-1 text-sm text-zinc-500">Retrieval + Google Gemini (server-side key).</p>
      <div className="mt-6">
        <ProjectChat projectId={projectId} />
      </div>
    </div>
  );
}
