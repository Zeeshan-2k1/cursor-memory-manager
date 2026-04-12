# CMM Agent (`cmm`)

Local CLI for Cursor Memory Manager: talks to the **backend** API, optional **dashboard** for login and API keys, Git hooks, and `~/.cmm` config.

## Requirements

- **Go** 1.22+ (to build this repo)
- **`git`** on `PATH`
- **Backend** running (e.g. repo `backend/`, default `http://127.0.0.1:3000`) — ingest and API calls need it
- **Dashboard (frontend)** running when you need to log in, create projects, or create API keys (repo `dashboard/`), pointed at the same backend

## How to use

1. Start the **backend** and **dashboard** from the main project (see those folders’ READMEs / `npm` scripts).
2. Build the agent: `make build` → binary at `dist/cmm` (or `make install` to `/usr/local/bin`).
3. In a Git repo you want to link: run `cmm init`, set backend URL, paste API key and project id from the dashboard, and the ingest signing secret that matches the backend.
4. Use `cmm status`, `cmm sync`, `cmm --help` for other commands.

Secrets live in `~/.cmm/config.yaml`, not in the repo.
