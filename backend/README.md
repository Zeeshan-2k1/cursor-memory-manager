# CMM Backend

## Requirements

- **Node.js** ≥ 20  
- **PostgreSQL** 15 with **pgvector**  
- **Redis** (BullMQ)  
- **Environment** — copy `.env.example` to `.env` and set at least: `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `WEBHOOK_SECRET`, `REDIS_URL`. Optional: `OPENAI_API_KEY` (embeddings), `GEMINI_API_KEY` (memory generation from diffs).

## How to use

Run commands from **`backend/`** so `.env` and `prisma.config.ts` resolve correctly.

```bash
cp .env.example .env
# Edit .env with the variables above

docker compose up -d          # PostgreSQL + Redis
npm install
npm run prisma:deploy         # or: npm run prisma:migrate
npm run build
npm run dev                   # HTTP API (default PORT 3000)
```

In a second terminal (same directory):

```bash
npm run worker                # ingestion worker
```

- **Health:** `GET /health`  
- **API:** REST under `/api/v1/*`; MCP at `/mcp` (Streamable HTTP), authenticate with a `cmm_*_sk_` API key (`Authorization: Bearer …`). Optional: `X-CMM-Git-Remote` when a tool omits `project_id`.  
- **Tests:** `npm test`

Cursor MCP (`~/.cursor/mcp.json` example — replace host and key):

```json
{
  "mcpServers": {
    "cmm": {
      "url": "https://YOUR_CMM_BACKEND_HOST/mcp",
      "headers": {
        "Authorization": "Bearer YOUR_cmm_dev_sk_KEY",
        "X-CMM-Git-Remote": "https://github.com/your-org/your-repo.git"
      }
    }
  }
}
```

Prefer injecting the API key via env vars instead of committing it.
