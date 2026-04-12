import type { QueuePriority } from "../../lib/prisma-types.js";

export type ServerBreakClassification = {
  queuePriority: QueuePriority;
  mandatoryApproval: boolean;
  crossServiceAlert: boolean;
  categories: string[];
};

const migrationRe = /prisma\/migrations\/|\.migration\.sql|ALTER\s+TABLE|DROP\s+COLUMN|ADD\s+COLUMN\s+NOT\s+NULL|CREATE\s+INDEX|DROP\s+TABLE/i;
const prismaModelRe = /^\s*model\s+\w+/m;
const routeRe = /router\.(get|post|put|delete|patch)|@app\.(get|post|put|delete|patch)|http\.HandleFunc|\.(get|post|put|delete|patch)\(\s*['"`]/i;
const openapiRe = /openapi\.ya?ml|swagger\.json/i;
const protoRe = /\.proto$/i;
const envRe = /\.env\.example$/i;
const dockerRe = /docker-compose|kubernetes|k8s/i;
const semverMajorRe = /"[^"]+":\s*"\^?(\d+)\./;

export function classifyBreakingChangeServerSide(input: {
  diff: string;
  changedFiles: string[];
  agentFlags?: string[];
}): ServerBreakClassification {
  const categories: string[] = [];
  const text = `${input.diff}\n${input.changedFiles.join("\n")}`;
  let queuePriority: QueuePriority = "standard";
  let mandatoryApproval = false;
  let crossServiceAlert = false;

  if (input.agentFlags?.length) {
    categories.push("agent_flags");
  }

  for (const f of input.changedFiles) {
    if (migrationRe.test(f) || f.includes("prisma/schema")) categories.push("db_path");
    if (openapiRe.test(f) || protoRe.test(f)) categories.push("api_spec_path");
    if (envRe.test(f)) categories.push("config_env");
    if (dockerRe.test(f)) categories.push("docker_k8s");
    if (f.endsWith("package.json") || f.endsWith("go.mod") || f.includes("requirements.txt")) {
      categories.push("deps_file");
    }
  }

  if (migrationRe.test(input.diff) || prismaModelRe.test(input.diff)) {
    categories.push("database_schema_change");
    queuePriority = "breaking_change";
    mandatoryApproval = true;
    crossServiceAlert = true;
  }

  if (routeRe.test(input.diff) || openapiRe.test(text) || protoRe.test(text)) {
    categories.push("api_contract_change");
    if (queuePriority !== "breaking_change") {
      queuePriority = "high";
      mandatoryApproval = true;
      crossServiceAlert = true;
    }
  }

  if (/export\s+(type|interface|class)\s+\w+/i.test(input.diff) && /\.(ts|tsx|js|jsx)$/.test(input.changedFiles.join(" "))) {
    categories.push("breaking_type_change");
    queuePriority = "breaking_change";
    mandatoryApproval = true;
  }

  if (input.changedFiles.some((f) => envRe.test(f)) || /NEW_REQUIRED_ENV|required env/i.test(input.diff)) {
    categories.push("config_change");
    if (!mandatoryApproval) {
      queuePriority = "high";
      mandatoryApproval = true;
    }
  }

  const majorBump = input.diff.match(semverMajorRe);
  if (majorBump && input.changedFiles.some((f) => f.includes("package.json"))) {
    categories.push("dependency_major");
  }

  if (categories.length === 0) {
    categories.push("internal_refactor");
  }

  return {
    queuePriority,
    mandatoryApproval,
    crossServiceAlert,
    categories: [...new Set(categories)],
  };
}
