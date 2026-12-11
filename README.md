# JobLens — AI Job Search, Fit Analytics & Tailored Resume Builder

[![License: Apache-2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](./LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](./CONTRIBUTING.md)
[![Architecture](https://img.shields.io/badge/Docs-System_Design-1d1d1f.svg)](./ARCHITECTURE.md)

JobLens is a Next.js 15 web application powered by **LangGraph.js**, **Google Gemini**, and **PostgreSQL** that helps you capture job postings directly from your browser, evaluate your fit and visa risk against your resume, chat with an AI advisor per role, and generate ATS-optimized 2-page PDF resumes.

---

## Features

- **One-Click Chrome Extension**: Capture full job descriptions directly from LinkedIn, Indeed, Naukri, Greenhouse, Lever, Workday, and company career pages—with JSON-LD + semantic DOM extraction and automatic detection of already-analyzed roles.
- **Fit Analytics & Visa Risk Dashboard**: Computes selection vs. rejection odds rings, Fit Grade (`A`–`D`), matched & missing skills, strengths, red flags, and immigration/work-authorization risk assessments, streamed live via SSE.
- **Smart Filter, Sort & Favorites**: Filter by fit grade, minimum fit score, visa risk, favorites, and search query; preferences persist per user account.
- **Tailored 2-Page ATS Resume Builder**:
  - Follows the **90/10 Tailoring Rule** (90% original resume fidelity + 10% job-specific ATS keyword alignment), metric-first F-pattern bullets, standard ATS headings, and automatic 2-page depth calibration.
  - **ATS & Fit Rank Comparison**: Compare your original analysis score/grade against the newly tailored resume and inspect integrated keywords.
  - **Principles Audit**: Inspect the exact ATS and recruiter best practices applied to each generated resume.
  - **Live Customization & 1:1 PDF Export**: Choose from 4 templates (`Modern`, `Classic`, `Minimal`, `Executive`), customize font family, text size, line spacing, page margins, skill display (`Chips`, `ATS Inline`, `Grid`), bullet styles, accent colors, drag-and-drop section ordering & visibility, edit summary and skill tags live, and export a 1:1 synchronized 2-page text-selectable A4 PDF via `@react-pdf/renderer`.
- **Job Deep-Dive AI Advisor**: Guardrailed LangGraph.js chat per analyzed job with a slide-in chat history drawer for switching or starting new threads.
- **Mobile-First iOS-Inspired UI**: Frosted glass navigation bar, native bottom-to-top sheets for Account/Resumes, Filter & Sort, and Resume Customizer, single-layer scrolling on mobile, and scroll-position restoration on back navigation.
- **Security & Infrastructure**: NextAuth.js v5 authentication, AES-256-GCM encrypted user API keys, SSRF URL validation, rate limiting, and full Docker Compose setup with PostgreSQL 16.

---

## Installing the Chrome Extension

JobLens ships two Manifest V3 extension builds in this repository:
- **`extension/`** — Configured for production (`https://joblens.neuraldev.in`).
- **`extension-local/`** — Configured for local development (`http://localhost:3000`).

### Steps to Install in Google Chrome

1. Open Google Chrome and go to `chrome://extensions/`.
2. Turn on **Developer mode** using the toggle in the top-right corner.
3. Click **Load unpacked**.
4. Select either:
   - The `extension` folder (for production), **or**
   - The `extension-local` folder (for local testing at `http://localhost:3000`).
5. Click the puzzle-piece Extensions icon in Chrome's toolbar and **pin JobLens** for quick access.
6. Sign in to JobLens in Chrome, open any job posting (e.g., LinkedIn or a company careers page), and click the **JobLens** extension icon → **Add to JobLens**.

---

## Adding Your Google AI Studio API Key

New JobLens accounts include **2 free job analyses** out of the box. To unlock unlimited analyses, AI Advisor chat, and tailored resume generation using your own quota:

1. Visit [Google AI Studio](https://aistudio.google.com/apikey) and generate an API key.
2. Open JobLens and click your **profile icon / greeting** in the top-right navigation bar.
3. Select the **API Key** tab inside the Account dialog.
4. Paste your Google AI Studio API key and click **Test Key** to verify it works.
5. Click **Save Changes** — your key is encrypted at rest with **AES-256-GCM** and used automatically for all your AI requests.

*(You can also set a default server-side `GOOGLE_AI_API_KEY` in `.env` for local/self-hosted deployments.)*

---

## Quick Start (Docker)

1. Configure `.env` with your database, auth secret, encryption key, and optional fallback `GOOGLE_AI_API_KEY`:
   ```env
   GOOGLE_AI_API_KEY=your-google-ai-studio-api-key
   ```
2. Start the application and PostgreSQL 16:
   ```bash
   docker compose up --build -d
   ```
3. Open [http://localhost:3000](http://localhost:3000), register an account, upload your PDF/TXT resume from the **Account → Resumes** tab, and start analyzing jobs.

---

## Development & Verification

```bash
npm install
npm run dev        # Start Next.js dev server
npm run typecheck  # TypeScript check
npm run lint       # ESLint check
npm test           # Run Vitest unit & regression tests
npm run build      # Production build
```

---

## Documentation & Contributing

- **[System Design & Architecture (`ARCHITECTURE.md`)](./ARCHITECTURE.md)** — End-to-end HLD, Level 0/1 DFDs, ERD, sequence diagrams, state diagrams, LLD module map, security architecture, and CI/CD deployment pipeline.
- **[Contributing Guide (`CONTRIBUTING.md`)](./CONTRIBUTING.md)** — Branching strategy, local setup, Chrome extension testing, commit conventions, local quality gates, and Pull Request owner approval workflow.

---

## License

JobLens is open-source software licensed under the **[Apache License, Version 2.0](./LICENSE)**.
Copyright © 2026 **The-NeuralDev (Kaustav Paul)**.
