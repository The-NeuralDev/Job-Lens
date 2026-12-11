# Contributing to JobLens

Thank you for contributing to **JobLens** (`The-NeuralDev/Job-Lens`)!
JobLens is an open-source project licensed under the **Apache License 2.0** ([LICENSE](./LICENSE)). This guide explains how to set up your local environment, follow our branching and commit conventions, run all verification checks, and submit Pull Requests to `main`.

> **Before making architectural changes**, please review [ARCHITECTURE.md](./ARCHITECTURE.md) to understand the system design, data flows, LangGraph agent pipelines, and security boundaries.

---

## Table of Contents

1. [Code of Conduct & Ground Rules](#code-of-conduct--ground-rules)
2. [Branching Strategy](#branching-strategy)
3. [Forking & Local Setup](#forking--local-setup)
4. [Testing the Chrome Extension Locally](#testing-the-chrome-extension-locally)
5. [Commit Message Conventions](#commit-message-conventions)
6. [Local Testing & Quality Gate](#local-testing--quality-gate)
7. [Pull Request & Owner Approval Workflow](#pull-request--owner-approval-workflow)
8. [Coding, Security & UI Guidelines](#coding-security--ui-guidelines)
9. [Reporting Bugs & Proposing Features](#reporting-bugs--proposing-features)
10. [License & Contribution Agreement](#license--contribution-agreement)

---

## Code of Conduct & Ground Rules

- Be respectful, constructive, and concise in issues, PR comments, and code reviews.
- Keep Pull Requests focused on a **single logical change** (easier to review and safer to deploy).
- **Never commit secrets**, API keys, `.env` files, personal resumes, or local database dumps.
- Respect existing security controls (SSRF guards, AES-256-GCM encryption, auth checks, and rate limits).

---

## Branching Strategy

JobLens uses a **protected trunk-based Pull Request workflow**:

- **`main` (Protected Production Branch)**
  - Direct pushes to `main` are blocked by GitHub Repository Rulesets (`GH013`).
  - Every change **must** arrive via a Pull Request that passes required CI status checks and receives **owner approval**.
  - Merging into `main` automatically triggers the production CD pipeline (`CD — Production Deployment`) to `https://joblens.neuraldev.in`.

- **Working Branches (always branched off `main`)**
  Use a descriptive prefix so CI triggers properly (`.github/workflows/ci.yml` runs on `main`, `feat/**`, `fix/**`, and `chore/**` pushes, plus all PRs targeting `main`):

  | Prefix | Purpose | Example |
  | --- | --- | --- |
  | `feat/<name>` | New features or user-facing capabilities | `feat/cover-letter-export` |
  | `fix/<name>` | Bug fixes and regressions | `fix/extension-linkedin-parser` |
  | `chore/<name>` | Dependencies, tooling, CI/CD, config | `chore/bump-next-patch` |
  | `refactor/<name>` | Internal restructuring without behavior change | `refactor/resume-token-scale` |
  | `docs/<name>` | Documentation, README, diagrams | `docs/update-architecture` |
  | `test/<name>` | Unit, integration, or regression tests | `test/ssrf-edge-cases` |

---

## Forking & Local Setup

### Prerequisites

- **Node.js 22+** and `npm`
- **Docker & Docker Compose** (recommended for PostgreSQL 16 + full-stack parity)
- **Google AI Studio API key** (optional fallback in `.env`, or added via **Account → API Key** in the UI)
- **Google Chrome** (for testing `extension-local/`)

### 1. Fork & Clone

1. Fork [The-NeuralDev/Job-Lens](https://github.com/The-NeuralDev/Job-Lens) on GitHub.
2. Clone your fork and add `upstream`:

```bash
git clone https://github.com/<your-username>/Job-Lens.git
cd Job-Lens
git remote add upstream https://github.com/The-NeuralDev/Job-Lens.git
git fetch upstream
git checkout -b feat/your-feature-name upstream/main
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and fill in your local values:

```bash
cp .env.example .env
```

Key variables:

- `DATABASE_URL` — PostgreSQL connection string (e.g., `postgresql://postgres:postgres@localhost:5432/joblens`)
- `NEXTAUTH_SECRET` — Random secret for NextAuth v5 JWT sessions
- `NEXTAUTH_URL` — `http://localhost:3000`
- `ENCRYPTION_KEY` — 32-byte key used for AES-256-GCM encryption of user-supplied Google AI Studio API keys
- `GOOGLE_AI_API_KEY` — Optional default server-side Gemini API key (users can also enter their own encrypted key in **Account → API Key**)
- `REDIS_URL` — Optional Redis connection string for distributed rate limiting (falls back to in-memory limiter if absent)

### 3. Install & Run

**Option A — Docker Compose (recommended for parity with production):**

```bash
docker compose up --build -d
```

The app runs at `http://localhost:3000` with PostgreSQL 16 automatically provisioned and migrated.

**Option B — Local Node.js dev server:**

```bash
npm ci --legacy-peer-deps
npx prisma generate
npx prisma db push
npm run dev
```

Open `http://localhost:3000`, register a local account, upload a sample PDF/TXT resume under **Account → Resumes**, and verify core flows.

---

## Testing the Chrome Extension Locally

This repository ships two Manifest V3 builds:

- `extension/` — Production build targeting `https://joblens.neuraldev.in`
- `extension-local/` — Local development build targeting `http://localhost:3000`

To load `extension-local/` in Chrome:

1. Open `chrome://extensions/` and enable **Developer mode** (top-right).
2. Click **Load unpacked** and select the `extension-local/` folder.
3. Sign in to `http://localhost:3000` in a Chrome tab.
4. Visit a supported job posting (LinkedIn, Indeed, Naukri, Greenhouse, Lever, Workday, or a company career page) and click **Add to JobLens**.
5. After editing any extension file, click the **reload icon** on the extension card in `chrome://extensions/` before re-testing.

> **Important:** When modifying shared extension logic, keep `extension/` and `extension-local/` in sync (except `manifest.json` host permissions and target base URL).

---

## Commit Message Conventions

Follow [Conventional Commits](https://www.conventionalcommits.org/):

```text
<type>(<optional-scope>): <short imperative summary>
```

Examples:

- `feat(resume): add drag-and-drop section reordering`
- `fix(extension): handle LinkedIn semantic job top-card parsing`
- `docs(architecture): add level-1 DFD and SSE sequence diagram`
- `test(security): cover private IPv6 SSRF edge cases`
- `chore(ci): cache npm dependencies in workflow`

---

## Local Testing & Quality Gate

Run **every** command below before pushing your branch — these mirror the exact CI checks in `.github/workflows/ci.yml`:

```bash
# 1. Regenerate Prisma Client (required after prisma/schema.prisma edits)
npx prisma generate

# 2. TypeScript type-checking
npm run typecheck

# 3. ESLint checks (must have zero errors and zero warnings)
npm run lint

# 4. Unit & regression test suite (Vitest)
npm test

# 5. Production Next.js build
npm run build
```

Optional checks for specific changes:

```bash
# Verify Docker image builds cleanly
docker compose build

# Zero-dependency P95 load test (against a running local server)
npm run test:p95
```

### Writing Tests

- Unit tests live in `tests/unit/*.test.ts`.
- API guard and security regression tests live in `tests/regression/*.test.ts`.
- Any bug fix should include a focused test reproducing the issue whenever practical.

---

## Pull Request & Owner Approval Workflow

1. **Keep your branch up to date with `upstream/main`:**

   ```bash
   git fetch upstream
   git rebase upstream/main
   ```

2. **Push your branch to your fork (never directly to `main`):**

   ```bash
   git push -u origin feat/your-feature-name
   ```

3. **Open a Pull Request** targeting `The-NeuralDev/Job-Lens` → `main` with:
   - Clear summary of **what** changed and **why**
   - Linked issue (e.g., `Closes #42`) if applicable
   - **Verification notes** showing the local checks you ran (`typecheck`, `lint`, `test`, `build`, manual UI/extension testing)
   - **Screenshots or screen recordings** for any UI or Chrome extension change (include mobile + desktop views for layout changes)

4. **Required CI Status Checks** (must be green):
   - `Typecheck, Lint & Unit/Regression Tests`
   - `Production Next.js & Docker Build`

5. **Owner Review & Merge Approval:**
   - All PRs targeting `main` require **explicit approval from the repository owner (`@kaustav1999paul` / `The-NeuralDev` maintainers)** before merging.
   - Address review feedback with additional commits (or clean fixups) and re-request review.
   - Once approved and all required checks pass, the owner merges into `main`, triggering `CD — Production Deployment`.

---

## Coding, Security & UI Guidelines

- **Security:**
  - Validate every external URL through `src/lib/url-validator.ts` and `src/lib/ssrf-guard.ts`.
  - Encrypt user-provided API keys with `src/lib/crypto.ts` (AES-256-GCM) — never log or return plaintext keys.
  - Keep auth checks (`auth()`) on every mutating or user-scoped API route.
  - Apply rate limiting via `src/lib/rate-limit.ts` for AI and scraping endpoints.
- **Database Changes:**
  - Modify `prisma/schema.prisma`, keep migrations backward-compatible where possible, and run `npx prisma generate` before typechecking.
- **AI / Resume Tailoring:**
  - Follow the **90/10 tailoring rule** (90% original resume fidelity, 10% truthful job-keyword alignment) and ATS-friendly single-column PDF export standards (`src/lib/resume-layout-tokens.ts` keeps preview and `@react-pdf/renderer` 1:1).
- **UI & Mobile Design:**
  - Preserve consistent JobLens styling (`#8bf442` / `#7ce832` `.btn-green-3d` primary buttons, frosted glass sticky header, single-layer scrolling on mobile with iOS-style bottom sheets).
  - Verify both desktop (`>= 1024px`) and mobile (`< 640px`) viewports.

---

## Reporting Bugs & Proposing Features

- **Bugs:** Open a GitHub Issue with reproduction steps, expected vs. actual behavior, browser/OS (plus Chrome extension version if relevant), and console/server logs (with secrets redacted).
- **Features:** Open an Issue describing the user problem, proposed UX/API approach, and whether it touches the database schema or LangGraph agent pipeline.
- **Security Vulnerabilities:** Do **not** open a public issue with exploit details. Contact the repository owner (`@kaustav1999paul` / `The-NeuralDev`) privately first.

---

## License & Contribution Agreement

By submitting a Pull Request to `The-NeuralDev/Job-Lens`, you agree that your contributions will be licensed under the **Apache License, Version 2.0** (see [LICENSE](./LICENSE), Section 5 — Submission of Contributions).
