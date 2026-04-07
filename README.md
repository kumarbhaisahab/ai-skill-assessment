# AI Skill Assessment

A web platform for **evaluating how developers solve real coding tasks while using AI assistance**—the same way many teams work today. It is built for hiring and technical screening: candidates work in a browser-based IDE with an integrated AI pair-programmer, a terminal, and isolated execution environments. Reviewers get a **full, time-ordered record** of prompts, code saves, and shell commands so decisions are based on behavior, not only final code.

---

## Why this exists (business intent)

Traditional take-home tests often ignore **AI-assisted workflows**. This product treats “coding with an LLM” as a first-class scenario: you measure *how* someone debugs, designs, and validates work—not whether they can avoid using tools.

**What organizations get**

- **Realistic assessment**: Challenges mirror day-to-day work (fix APIs, extend features, analyze data) in JavaScript/Node and Python.
- **Transparency**: Every AI chat turn, periodic code snapshot, and terminal command is stored for later review—useful for fairness, coaching, and compliance with your hiring process.
- **Safe execution**: Each assessment session can run user commands inside a **Docker sandbox** with resource limits, keeping the host and other sessions isolated.
- **Operational flexibility**: Users are modeled with roles (e.g. candidate vs. recruiter in the API) so you can extend toward dashboards for hiring teams.

The product name reflects **skills under AI-augmented conditions**, not “AI grading the human”; the value is observable work in a controlled, recorded environment.

---

## What candidates experience

1. **Sign in** with Firebase Authentication.
2. **Dashboard**: Browse seeded challenges (e.g. repair a broken Express API, add endpoints and validation, complete Python data-processing tasks).
3. **Start a challenge** → a **session** opens with the challenge brief, starter code, editor, integrated **terminal**, and a **streaming AI assistant** (via OpenRouter).
4. **Work**: Run commands in the sandbox, iterate on code; the assistant sees current code context when answering.
5. **End session** or **resume** later; open **Replay** to walk through the timeline of prompts, code snapshots, and commands.

---

## What reviewers / the business see

The **Session Replay** view merges **PromptLog**, **CodeSnapshot**, and **CommandLog** into one timeline with detail panels—so you see collaboration with the AI, edits over time, and verification steps (e.g. `curl`, `node`, `python`) in order.

---

## Architecture (high level)

| Layer | Role |
|--------|------|
| **Web (`apps/web`)** | Next.js UI: auth, dashboard, workspace (editor + terminal + chat), replay. |
| **API (`apps/server`)** | Express: sessions, challenge listing, SSE streaming for LLM responses, snapshot and command logging. |
| **Database (`packages/db`)** | Prisma + PostgreSQL: users, challenges, sessions, prompts, snapshots, commands. |
| **Sandboxes** | Docker image builds from `docker/`; per-session containers mount challenge templates from `challenges/`. |
| **LLM** | OpenRouter (`apps/server/src/services/llm.ts`) streams tokens to the client; completions are persisted after the stream finishes. |

Firebase secures the API: the server verifies ID tokens and syncs users in the database.

---

## Tech stack

- **Monorepo**: pnpm workspaces  
- **Frontend**: Next.js (App Router), Tailwind-style UI  
- **Backend**: Node.js, Express  
- **Data**: Prisma, PostgreSQL  
- **Auth**: Firebase (client + Admin SDK on the server)  
- **Isolation**: Docker (socket `docker.sock` on the machine running the API)  
- **AI**: OpenRouter API (model configurable via env)

---

## Repository layout

```
apps/web/          # Next.js frontend
apps/server/       # Express API
packages/db/       # Prisma schema, client, seed
packages/types/    # Shared types
challenges/        # Challenge templates mounted into sandboxes
docker/            # Sandbox image Dockerfile
docker-compose.yml # Using the Local PostgreSQL
```

---

## Prerequisites

- Node.js compatible with the repo (pnpm 9) 
- Docker (for Postgres via Compose; **and** for candidate sandboxes if you want a full terminal experience)
- Firebase project (web app + service account for the server)
- OpenRouter API key (for the in-app assistant)

---

## Local setup

1. **Install dependencies** (from the repo root):

   ```bash
   pnpm install
   ```

2. **Start PostgreSQL**:

   ```bash
   docker compose up -d
   ```

3. **Configure environment**

   - Copy `.env.example` to `.env` at the repo root (and/or merge into server usage as documented in `apps/server/.env.example`).
   - Copy `apps/web/.env.example` to `apps/web/.env.local` and fill Firebase client variables.
   - Copy `apps/server/.env.example` to `apps/server/.env` and set `DATABASE_URL`, Firebase Admin credentials, and `OPENROUTER_API_KEY`.

4. **Database**

   ```bash
   pnpm db:push
   pnpm db:seed
   ```

5. **Run**

   ```bash
   pnpm dev:server   # API (default http://localhost:4000)
   pnpm dev:web      # Web (default http://localhost:3000)
   ```

   Or `pnpm dev` to run both (see root `package.json`).

Ensure the Docker daemon is running if you use sandbox features. If the API cannot start a container, sessions still persist but the terminal will report that the container is unavailable.

---

## Scripts (root)

| Script | Purpose |
|--------|---------|
| `pnpm dev` | Run server and web together |
| `pnpm build` | Generate Prisma client, build server and web |
| `pnpm db:generate` | Prisma client |
| `pnpm db:push` | Apply schema to the database |
| `pnpm db:seed` | Seed challenges |
| `pnpm db:migrate` | Migrations (when used) |

---

## Contributors

- [@kumarbhaisahab](https://github.com/kumarbhaisahab)
- [@GaureshMantri](https://github.com/GaureshMantri)

---

## License

This project is marked **private** in `package.json`. Add or change a license file if you intend to distribute it.
