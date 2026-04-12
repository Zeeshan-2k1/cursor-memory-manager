import { codeToHtml } from "shiki";

export async function highlightDiff(diff: string): Promise<string> {
  const trimmed = diff.trim() || "(empty diff)";
  return codeToHtml(trimmed, {
    lang: "diff",
    theme: "github-dark",
  });
}
