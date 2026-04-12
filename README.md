# Cursor Memory Manager (CMM)

**Persistent, team-managed AI context** for software projects. CMM captures decisions, patterns, and constraints from your workflow and serves them back through **semantic retrieval** in Cursor (and other MCP clients)—so every chat does not start from zero.

---

## What this project is

CMM sits between your codebase and AI assistants:


| Piece                               | Role                                                                                                                       |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| **CMM Agent** (Go)                  | Local CLI: git hooks, diff summaries, breaking-change hints, ingest to the backend—**non-blocking**; never blocks commits. |
| **CMM Backend** (Node.js / Fastify) | API, PostgreSQL + **pgvector**, Redis/BullMQ, ingestion pipeline, approval workflow, **MCP** at `/mcp`.                    |
| **CMM Dashboard** (Next.js)         | Memory bank, approval queue, project chat, onboarding (“Explain This Repo”), API keys, team settings.                      |


**Two-tier context:**

- `**.cursor/rules`** — stable baseline (stack, hard constraints, conventions), maintained by the agent.
- **MCP tools** — dynamic, **per-query** Top-K retrieval (decisions, gotchas, recent change memory).

Unapproved memory is **not** shown to AI queries; managers gate quality.

---

## Problems it addresses

- **Context loss** across AI chat sessions and machines  
- **Inconsistent AI answers** when each developer brings different mental context  
- **Undocumented decisions** and **breaking changes** (schemas, APIs, contracts) slipping through

---

## Requirements

**Runtime & infrastructure**

- **Node.js ≥ 20** (backend + dashboard)
- **PostgreSQL 15** with **pgvector**
- **Redis** (queues, rate limits)
- **Git** on developer machines
- Optional: **Go 1.22+** to build the `agent/` CLI from source

**Services / keys (backend)**

- OpenAI-compatible **embeddings** (`OPENAI_API_KEY`, optional `EMBEDDING_`* overrides)
- **Google Gemini** for structured memory from diffs (`GEMINI_API_KEY`, `GEMINI_MODEL`)
- JWT secrets and webhook/HMAC settings as in `backend/.env.example`

**Org assumptions**

- Teams use **git**; at least one **approver** per project for memory.
- Designed to be **self-hostable**; sensitive content stays under your controls.

---

## Setup (local development)

1. **Clone** this repository.
2. **Start Postgres + Redis** (example: from `backend/`):
  ```bash
   cd backend && docker compose up -d
  ```
3. **Configure the backend**
  ```bash
   cd backend
   cp .env.example .env
   # Edit .env: DATABASE_URL, REDIS_URL, JWT secrets, WEBHOOK_SECRET, OPENAI_API_KEY, GEMINI_API_KEY, etc.
   npm install
   npm run prisma:migrate
   npm run dev
  ```
   Default API dev server runs per `PORT` in `.env` (often `3000`). Align `CORS_ORIGIN` and `PUBLIC_APP_URL` with where the dashboard runs.
4. **Run the dashboard**
  ```bash
   cd dashboard
   npm install
   npm run dev
  ```
   (Next.js defaults to port **3000**; if the backend also uses 3000, set one app’s port—e.g. `PORT=3001` for the backend in `.env` and point `CORS_ORIGIN` / dashboard env at the correct URLs.)
5. **Build the agent** (optional)
  ```bash
   cd agent
   go build -o cmm .
  ```

The planned `**cmm init**` flow uses browser-based device login and project pick/create (instead of manually copying JWTs or HMAC secrets); implementation may vary by release.

---

## Use cases

- **Day-to-day coding** — Ask Cursor domain-specific questions; MCP returns Top-K memory for the active project.  
- **Team alignment** — Same **approved** memory drives answers for everyone on the project.  
- **Breaking changes** — Schema/API/config edits are flagged for **mandatory review** and can cascade to dependent services (cross-service graph).  
- **Onboarding** — “Explain This Repo” / structured summaries from approved memory.  
- **Governance** — Approval queue, aging, audit trail, RBAC (viewer → manager → org admin).

---

## How to use

### 1. Run the stack

Backend + DB/Redis + dashboard (ports consistent with your `.env`).

### 2. Accounts and API keys

- Sign up / log in via the **dashboard** (registration rules depend on `ALLOW_OPEN_REGISTRATION` / `NODE_ENV`; see `backend/.env.example`).
- Under **Settings → API Keys**, generate a **personal key** (`cmm_dev_sk_...`). The full key is shown **once**; store it in `~/.cmm/config.yaml` for the agent and in Cursor’s MCP config.

### 3. Connect Cursor (MCP)

Add the backend MCP URL and Bearer token, for example:

```json
{
  "mcpServers": {
    "cmm": {
      "url": "https://your-cmm-host/mcp",
      "headers": {
        "Authorization": "Bearer cmm_dev_sk_..."
      }
    }
  }
}
```

Tools include `get_context`, `get_decisions`, `get_pitfalls`, `explain_repo`, `get_cross_service_context`, `list_projects`.

### 4. Install and run the agent on a repo

After the binary is available (`cmm` from releases or local build), use `**cmm init**` to link the project, install hooks, and scaffold `.cursor/rules` / `.cmm/`. Typical CLI commands: `cmm status`, `cmm add`, `cmm sync`, `cmm pending`, `cmm logs`, `cmm diff --dry-run`.

Commits trigger **async** ingest; managers **approve** candidates in the dashboard before they become active retrieval content.

