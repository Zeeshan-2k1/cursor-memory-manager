import type { Env } from "../../config/env.js";

export type ExplainProjectResult = {
  projectId: string;
  stub: boolean;
  architecture: string;
  keyDecisions: string[];
  pitfalls: string[];
  serviceInteractions: string[];
  message: string;
};

/**
 * Structured onboarding summary. Replace stub content when LLM generation is wired.
 */
export async function explainProjectForUser(
  _env: Env,
  _userId: string,
  projectId: string,
  _body: { regenerate?: boolean },
): Promise<ExplainProjectResult> {
  void _env;
  void _userId;
  void _body;
  return {
    projectId,
    stub: true,
    architecture: "",
    keyDecisions: [],
    pitfalls: [],
    serviceInteractions: [],
    message: "Explain-repo generation uses Google Gemini in production; not wired in this stub.",
  };
}
