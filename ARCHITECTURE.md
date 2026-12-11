# JobLens — End-to-End System Design & Architecture

This document describes the complete system architecture of **JobLens** (`The-NeuralDev/Job-Lens`) from high-level topology and data flows down to database entities, LangGraph.js agent workflows, security boundaries, low-level module design, and CI/CD deployment.

> For local setup, branching strategy, and Pull Request rules, see [CONTRIBUTING.md](./CONTRIBUTING.md).

---

## Table of Contents

1. [System Overview](#system-overview)
2. [High-Level Design (HLD)](#high-level-design-hld)
3. [Data Flow Diagrams (DFD)](#data-flow-diagrams-dfd)
   - [DFD Level 0 — Context Diagram](#dfd-level-0--context-diagram)
   - [DFD Level 1 — Core Subsystems](#dfd-level-1--core-subsystems)
4. [Entity-Relationship Diagram (ERD)](#entity-relationship-diagram-erd)
5. [Sequence Diagrams](#sequence-diagrams)
   - [1. Chrome Extension One-Click Job Capture](#1-chrome-extension-one-click-job-capture)
   - [2. SSE Streaming Job Fit Analysis](#2-sse-streaming-job-fit-analysis)
   - [3. 90/10 Tailored 2-Page ATS Resume & 1:1 PDF Export](#3-9010-tailored-2-page-ats-resume--11-pdf-export)
   - [4. Guardrailed Job Deep-Dive AI Advisor Chat](#4-guardrailed-job-deep-dive-ai-advisor-chat)
6. [State Diagrams](#state-diagrams)
   - [LangGraph Job Analysis Workflow](#langgraph-job-analysis-workflow)
   - [Chrome Extension Capture Lifecycle](#chrome-extension-capture-lifecycle)
7. [Low-Level Design (LLD)](#low-level-design-lld)
   - [Repository & Module Map](#repository--module-map)
   - [REST & SSE API Surface](#rest--sse-api-surface)
   - [Security Architecture](#security-architecture)
   - [1:1 Preview-to-PDF Pagination Engine](#11-preview-to-pdf-pagination-engine)
8. [CI/CD & Production Deployment Architecture](#cicd--production-deployment-architecture)

---

## System Overview

JobLens is a full-stack **Next.js 15 (App Router)** platform combining:

- **Manifest V3 Chrome Extensions** (`extension/` for production, `extension-local/` for local development) for one-click job capture across LinkedIn, Indeed, Naukri, Greenhouse, Lever, Workday, and company career portals.
- **LangGraph.js Orchestration** (`src/agent/graph.ts`, `src/agent/chat-graph.ts`) powered by **Google Gemini** for structured extraction, fit scoring, visa/work-authorization risk assessment, guardrailed career Q&A, and 90/10 ATS resume tailoring.
- **PostgreSQL 16 + Prisma ORM** for persistent user profiles, resumes, saved job postings, analyses, tailored resume snapshots, and multi-thread AI chat histories.
- **Redis (optional) + In-Memory Fallback** for API rate limiting.
- **React PDF (`@react-pdf/renderer`)** for generating text-selectable, 2-page A4 ATS-friendly PDFs synchronized 1:1 with the live browser preview.
- **NextAuth.js v5** for authenticated JWT sessions and encrypted per-user Google AI Studio API keys (**AES-256-GCM**).

---

## High-Level Design (HLD)

The HLD illustrates all runtime clients, the Next.js application tier, AI orchestration, security guards, data stores, and external services.

```mermaid
flowchart TB
    subgraph Clients["Client Layer"]
        WEB["Web App (Desktop & Mobile iOS-Style UI)"]
        EXT["Chrome Extension MV3 (extension / extension-local)"]
    end

    subgraph Edge["Next.js 15 App Router Server"]
        MW["Auth Middleware (src/middleware.ts)"]
        API["API Route Handlers (src/app/api/**)"]
        SSR["Server & Client Pages (src/app/dashboard/**)"]
    end

    subgraph Security["Security & Guardrail Layer"]
        AUTH["NextAuth.js v5 (JWT Sessions)"]
        CRYPTO["AES-256-GCM Crypto (src/lib/crypto.ts)"]
        SSRF["URL Validator & SSRF Guard"]
        RL["Rate Limiter (src/lib/rate-limit.ts)"]
    end

    subgraph AI["AI & Document Engine"]
        LG["LangGraph Analysis Graph (src/agent/graph.ts)"]
        CHAT["LangGraph Chat Graph (src/agent/chat-graph.ts)"]
        EXTPROC["Cheerio + JSON-LD Extractor"]
        TAILOR["90/10 ATS Resume Tailor"]
        PDF["React-PDF Renderer (@react-pdf/renderer)"]
    end

    subgraph Data["Data & State Layer"]
        PG["PostgreSQL 16 (Prisma ORM)"]
        REDIS["Redis (Optional Rate-Limit Store)"]
        FS["Uploads Volume (PDF Storage)"]
    end

    subgraph External["External Services"]
        GEMINI["Google Gemini API (Google AI Studio)"]
        SITES["Job Portals (LinkedIn, Greenhouse, Lever, etc.)"]
    end

    WEB --> MW
    EXT --> API
    MW --> SSR
    MW --> API
    API --> AUTH
    API --> RL
    RL --> REDIS
    API --> CRYPTO
    API --> SSRF
    SSRF --> SITES
    API --> EXTPROC
    API --> LG
    API --> CHAT
    API --> TAILOR
    API --> PDF
    EXTPROC --> GEMINI
    LG --> GEMINI
    CHAT --> GEMINI
    TAILOR --> GEMINI
    API --> PG
    API --> FS
```

### Key Architectural Decisions

- **Single Deployable Next.js Container:** Pages, API handlers, SSE streaming, LangGraph execution, and PDF generation run inside a single containerized Next.js 15 service managed by Coolify.
- **BYO Encrypted API Key Model:** Users get 2 free analyses out of the box and can store their own Google AI Studio key encrypted at rest via AES-256-GCM (`AccountProfile.encryptedGoogleApiKey`).
- **Dual-Mode Rate Limiting:** Uses Redis when `REDIS_URL` is configured, gracefully falling back to an in-memory sliding-window limiter for single-node/local setups.
- **Zero-Fabrication 90/10 Tailoring:** Every tailored resume enforces a 90% fidelity / 10% JD keyword alignment budget with automatic expansion/curation guards.

---

## Data Flow Diagrams (DFD)

### DFD Level 0 — Context Diagram

Shows JobLens as a single system boundary interacting with external entities.

```mermaid
flowchart LR
    USER["Job Seeker (Browser & Chrome Extension)"]
    PORTAL["External Job Portals"]
    GEMINI["Google Gemini API"]
    SYS(("JobLens Platform"))

    USER -->|"Auth, Resume PDF/TXT, Job Capture, Filters, Chat, PDF Request"| SYS
    SYS -->|"SSE Progress, Fit Analytics, Visa Risk, AI Replies, Tailored PDF"| USER
    SYS -->|"Validated HTTP Fetch (SSRF-Guarded)"| PORTAL
    PORTAL -->|"Job Posting HTML / JSON-LD"| SYS
    SYS -->|"Structured Prompts (Resume + JD Context)"| GEMINI
    GEMINI -->|"Structured JSON / Chat Replies"| SYS
```

### DFD Level 1 — Core Subsystems

Decomposes JobLens into its primary internal processes and data stores.

```mermaid
flowchart TD
    USER["Job Seeker"]
    EXT["Chrome Extension"]
    GEMINI["Google Gemini API"]

    P1(("1.0 Auth & Account Profile"))
    P2(("2.0 Resume Upload & Parsing"))
    P3(("3.0 Job Capture & Extraction"))
    P4(("4.0 LangGraph Fit Analysis"))
    P5(("5.0 Tailored Resume & PDF Export"))
    P6(("6.0 Guardrailed Job Chat Advisor"))

    D1[("User & AccountProfile")]
    D2[("Resume Store")]
    D3[("JobPosting & Analysis")]
    D4[("GeneratedResume")]
    D5[("JobChatThread & Messages")]

    USER --> P1
    P1 -->|"JWT Session + Encrypted Key"| D1
    USER -->|"PDF/TXT Resume"| P2
    P2 -->|"Parse Prompt"| GEMINI
    P2 --> D2
    EXT -->|"HTML + URL + Metadata"| P3
    P3 -->|"JSON-LD / Cheerio + Metadata Prompt"| GEMINI
    P3 --> D3
    USER -->|"Start Analysis (SSE)"| P4
    D1 -.->|"Decrypted API Key & Quota"| P4
    D2 -.->|"Baseline Resume Text"| P4
    D3 -.->|"Saved JobPosting"| P4
    P4 -->|"Analysis Prompt"| GEMINI
    P4 -->|"Fit Score, Grade, Visa Risk"| D3
    P4 -->|"Live SSE Events"| USER
    USER -->|"Generate & Customize"| P5
    D2 -.-> P5
    D3 -.-> P5
    P5 -->|"90/10 Tailor Prompt"| GEMINI
    P5 --> D4
    P5 -->|"2-Page A4 PDF Stream"| USER
    USER -->|"Follow-up Question"| P6
    D3 -.-> P6
    D2 -.-> P6
    P6 -->|"Guardrailed Reply"| GEMINI
    P6 --> D5
    P6 -->|"Markdown Response"| USER
```

---

## Entity-Relationship Diagram (ERD)

Grounded directly in `prisma/schema.prisma` (PostgreSQL 16).

```mermaid
erDiagram
    User ||--o{ Resume : owns
    User ||--o{ AnalysisSession : creates
    User ||--o{ JobPosting : saves
    User ||--o{ GeneratedResume : exports
    User ||--o| AccountProfile : configures
    User ||--o{ JobChatThread : starts

    Resume ||--o{ AnalysisSession : baseline_for
    Resume ||--o{ Analysis : evaluated_in

    AnalysisSession ||--o{ JobPosting : groups

    JobPosting ||--o| Analysis : produces

    Analysis ||--o{ GeneratedResume : tailors
    Analysis ||--o{ JobChatThread : discusses

    JobChatThread ||--o{ JobChatMessage : contains

    User {
        string id PK
        string email UK
        string name
        string passwordHash
        string image
        datetime createdAt
        datetime updatedAt
    }

    AccountProfile {
        string id PK
        string userId UK,FK
        string headline
        string phone
        string currentLocation
        float yearsExperience
        string linkedinUrl
        string githubUrl
        string portfolioUrl
        text bio
        json targetRoles
        boolean willingToRelocate
        boolean visaSponsorship
        text encryptedGoogleApiKey
        int freeAnalysesUsed
        boolean onboardingCompleted
        json analyzePreferences
    }

    Resume {
        string id PK
        string userId FK
        string fileName
        string filePath
        text rawText
        json parsedData
        datetime createdAt
    }

    AnalysisSession {
        string id PK
        string userId FK
        string resumeId FK
        string title
        datetime createdAt
    }

    JobPosting {
        string id PK
        string userId FK
        string sessionId FK
        string url
        string title
        string company
        string location
        text description
        json rawData
        datetime scrapedAt
    }

    Analysis {
        string id PK
        string jobPostingId UK,FK
        string resumeId FK
        float selectionProbability
        float rejectionProbability
        string fitGrade
        json matchedSkills
        json missingSkills
        json recommendations
        json fullAnalysis
        boolean isFavorite
        datetime createdAt
    }

    GeneratedResume {
        string id PK
        string analysisId FK
        string userId FK
        string layout
        json styleConfig
        json content
        string pdfPath
        datetime createdAt
    }

    JobChatThread {
        string id PK
        string analysisId FK
        string userId FK
        string title
        datetime createdAt
        datetime updatedAt
    }

    JobChatMessage {
        string id PK
        string threadId FK
        string role
        text content
        boolean blocked
        datetime createdAt
    }
```

### Indexing Strategy

- `Resume`: `@@index([userId, createdAt])` for fast newest-first resume selection.
- `JobPosting`: `@@index([userId, scrapedAt])` for saved extension queue retrieval.
- `Analysis`: `@@index([resumeId, createdAt])` and unique `jobPostingId` (1:1 per posting).
- `JobChatThread`: `@@index([analysisId, userId, updatedAt])` for ordered chat history drawer loading.

---

## Sequence Diagrams

### 1. Chrome Extension One-Click Job Capture

```mermaid
sequenceDiagram
    actor U as User
    participant EXT as Chrome Extension (MV3)
    participant DOM as Active Job Tab DOM
    participant API as POST /api/extension/jobs
    participant EX as extension-extractor.ts
    participant GEM as Google Gemini API
    participant DB as PostgreSQL

    U->>EXT: Click "Add to JobLens"
    EXT->>EXT: Run 3-layer eligibility check
    EXT->>DOM: Execute content script (capture semantic HTML, JSON-LD, URL)
    DOM-->>EXT: Cleaned payload
    EXT->>API: POST payload (with session cookie)
    API->>DB: Verify authenticated user & check duplicate URL/analysis
    alt Already analyzed
        DB-->>API: Existing Analysis found
        API-->>EXT: { status: "already_analyzed" }
        EXT-->>U: Animated "Already analyzed in the past" + History icon
    else New job posting
        API->>EX: Parse JSON-LD fast-path / Cheerio cleanup
        opt Missing structured metadata
            EX->>GEM: Extract title, company, location, skills JSON
            GEM-->>EX: Normalized metadata
        end
        API->>DB: Insert JobPosting (verbatim description + rawData)
        API-->>EXT: { status: "added", jobId }
        EXT-->>U: Smooth animation -> "Added to JobLens"
    end
```

### 2. SSE Streaming Job Fit Analysis

```mermaid
sequenceDiagram
    actor U as User
    participant UI as /dashboard/analyze
    participant API as POST /api/jobs/analyze
    participant RL as Rate Limiter
    participant CRY as AES-256-GCM Crypto
    participant LG as LangGraph (graph.ts)
    participant GEM as Google Gemini API
    participant DB as PostgreSQL

    U->>UI: Click "Start Analysis"
    UI->>API: POST { resumeId, savedJobIds / urls }
    API->>RL: Check request quota
    API->>DB: Load Resume + AccountProfile
    API->>CRY: Decrypt user Google API key (or check 2 free quota)
    API-->>UI: Open SSE stream (Cache-Control: no-store)
    loop Every 12s while running
        API-->>UI: SSE keepalive heartbeat comment
    end
    loop For each queued job
        API->>LG: Invoke analysis state graph
        LG->>GEM: Extract structured job requirements (if needed)
        GEM-->>LG: Structured ScrapedJob JSON
        LG->>GEM: Analyze fit, skills, red flags & visa risk
        GEM-->>LG: Sanitized JobAnalysisResult JSON
        LG-->>API: Progress & final result events
        API->>DB: Persist Analysis + increment freeAnalysesUsed
        API-->>UI: SSE progress & completed card event
    end
    API-->>UI: SSE done event
    UI-->>U: Update Processing Stack -> Past Job Searches list
```

### 3. 90/10 Tailored 2-Page ATS Resume & 1:1 PDF Export

```mermaid
sequenceDiagram
    actor U as User
    participant UI as /dashboard/resume-builder
    participant TAPI as POST /api/resume/tailor
    participant GEN as generate-resume.ts
    participant GEM as Google Gemini API
    participant PREV as ResumeHtmlPreview
    participant PAPI as POST /api/pdf/generate
    participant PDF as ResumePdfDocument

    U->>UI: Open "Create Tailored Resume"
    UI->>TAPI: POST { analysisId, tone, customKeywords, pageTarget: 2 }
    TAPI->>GEN: Invoke 90/10 ATS resume generator
    GEN->>GEM: Tailor resume (90% original + 10% JD keywords)
    GEM-->>GEN: { resume, comparison, principlesApplied }
    opt Word count < 820 (2-page depth guard)
        GEN->>GEM: Expansion pass (950-1,180 words, zero fabrication)
        GEM-->>GEN: Expanded ParsedResume JSON
    end
    GEN-->>TAPI: Result + comparison score lift + principles audit
    TAPI-->>UI: JSON response
    UI->>PREV: Render two A4 sheets & measure block heights
    PREV-->>UI: Emit exact splitIndex via onSplitIndexChange
    U->>UI: Customize style / drag sections / edit skills & click Export PDF
    UI->>PAPI: POST { analysisId, content, layout, styleConfig, pageSplitIndex }
    PAPI->>PDF: renderToBuffer (1:1 px-to-pt tokens + explicit 2-page split)
    PDF-->>PAPI: Text-selectable A4 PDF buffer
    PAPI-->>UI: application/pdf download stream
    UI-->>U: Save <Name>_Tailored.pdf
```

### 4. Guardrailed Job Deep-Dive AI Advisor Chat

```mermaid
sequenceDiagram
    actor U as User
    participant UI as /dashboard/job-chat
    participant API as POST /api/jobs/chat
    participant CG as LangGraph (chat-graph.ts)
    participant GEM as Google Gemini API
    participant DB as PostgreSQL

    U->>UI: Submit question in chat
    UI->>API: POST { analysisId, threadId, message, history }
    API->>DB: Load Analysis, JobPosting, Resume & decrypt API key
    API->>CG: Run guardrailed chat graph
    CG->>CG: Check topic relevance (job/career/visa/interview scope)
    alt Off-topic or unsafe prompt
        CG-->>API: { reply: polite refusal, blocked: true }
    else On-topic career question
        CG->>GEM: Generate grounded markdown response
        GEM-->>CG: Response text
        CG-->>API: { reply, blocked: false }
    end
    API->>DB: Upsert JobChatThread & insert user/assistant JobChatMessage rows
    API-->>UI: { threadId, threadTitle, reply, blocked }
    UI-->>U: Render formatted markdown reply & update Chat History drawer
```

---

## State Diagrams

### LangGraph Job Analysis Workflow

```mermaid
stateDiagram-v2
    [*] --> ParseInput
    ParseInput --> ScrapeOrExtract : Has URL or saved HTML
    ScrapeOrExtract --> AnalyzeFit : Structured job ready
    ScrapeOrExtract --> FallbackRecord : Fetch blocked or failed
    AnalyzeFit --> PersistResult : Valid JSON analysis
    FallbackRecord --> PersistResult : Low-confidence warning
    PersistResult --> [*]
```

### Chrome Extension Capture Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Idle : Eligible job page detected
    Idle --> Scraping : User clicks "Add to JobLens"
    Scraping --> Extracting : Semantic DOM & JSON-LD captured
    Extracting --> CheckingDuplicate : Posted to /api/extension/jobs
    CheckingDuplicate --> Added : New job persisted
    CheckingDuplicate --> AlreadyAnalyzed : Existing analysis found
    CheckingDuplicate --> ErrorState : Network or auth failure
    ErrorState --> Idle : User retries
    Added --> [*]
    AlreadyAnalyzed --> [*]
```

---

## Low-Level Design (LLD)

### Repository & Module Map

| Path | Responsibility |
| --- | --- |
| `extension/` & `extension-local/` | Manifest V3 Chrome extensions (production and `localhost:3000` builds) with 3-layer eligibility detection and semantic DOM capture |
| `src/agent/graph.ts` | LangGraph.js orchestration graph for job scraping, fit scoring, and visa risk evaluation |
| `src/agent/chat-graph.ts` | Guardrailed LangGraph.js advisor chat graph scoped to the analyzed role and resume |
| `src/agent/state.ts` | Shared LangGraph state type definitions |
| `src/agent/tools/parse-resume.ts` | Extracts structured `ParsedResume` JSON from uploaded PDF/TXT content |
| `src/agent/tools/scrape-job.ts` | SSRF-safe job page fetching and Cheerio HTML extraction |
| `src/agent/tools/analyze-fit.ts` | Computes selection/rejection probabilities, fit grade, skill matches/gaps, and visa analysis |
| `src/agent/tools/generate-resume.ts` | 90/10 ATS resume tailor with 2-page depth guard, comparison scoring, and principles audit |
| `src/lib/gemini.ts` | Gemini client wrapper (`maxRetries: 0`, 30s timeout, multi-part content unwrapping, `sanitizeJsonStringLiterals()`) |
| `src/lib/extension-extractor.ts` | JSON-LD 0ms fast-path + Cheerio cleanup + Gemini metadata fallback |
| `src/lib/resume-layout-tokens.ts` | Shared 1:1 `px`-to-`pt` (`0.75`) metrics keeping HTML preview and PDF export synchronized |
| `src/lib/crypto.ts` | AES-256-GCM encryption/decryption for per-user Google AI Studio API keys |
| `src/lib/url-validator.ts` & `src/lib/ssrf-guard.ts` | Protects server-side fetches from private IPs, localhost, metadata endpoints, and invalid schemes |
| `src/lib/rate-limit.ts` & `src/lib/redis.ts` | Sliding-window rate limiter using Redis with automatic in-memory fallback |
| `src/lib/auth.ts` & `src/lib/auth.config.ts` | NextAuth.js v5 configuration and session helpers |
| `src/components/resume-builder/` | `ResumeHtmlPreview` (block-level A4 measurement & pagination) and `ResumePdfDocument` (`@react-pdf/renderer`) |
| `src/components/account/` | Account dialog (About, Preferences, Resumes, API Key tabs) and API key prompt dialog |
| `src/stores/app-store.ts` | Zustand client store for analyzed jobs, active selection, and UI state |

### REST & SSE API Surface

| Endpoint | Method(s) | Auth | Purpose |
| --- | --- | --- | --- |
| `/api/auth/[...nextauth]` | `GET`, `POST` | Public | NextAuth.js v5 authentication routes |
| `/api/health` | `GET` | Public | Container & Coolify health check |
| `/api/account` | `GET`, `PUT` | Session | Fetch/update profile, preferences, encrypted API key, and filter settings |
| `/api/account/test-key` | `POST` | Session | Validate a Google AI Studio API key before saving |
| `/api/resume/upload` | `GET`, `POST` | Session | Upload/list PDF/TXT resumes and parse structured data |
| `/api/extension/session` | `GET` | Session | Extension auth check and user summary |
| `/api/extension/jobs` | `POST`, `DELETE` | Session | Save/remove job postings from the Chrome extension |
| `/api/jobs/analyze` | `GET`, `POST`, `DELETE` | Session | List analyses/saved jobs, run SSE streaming analysis, or delete an analysis |
| `/api/jobs/favorite` | `POST` | Session | Toggle favorite flag on an `Analysis` record |
| `/api/jobs/chat` | `GET`, `POST` | Session | Fetch threads/messages or send a guardrailed chat turn |
| `/api/resume/tailor` | `POST` | Session | Generate 90/10 tailored 2-page resume + comparison + principles audit |
| `/api/pdf/generate` | `POST` | Session | Render and stream text-selectable A4 PDF via `@react-pdf/renderer` |

### Security Architecture

1. **Authentication & Authorization:** `src/middleware.ts` protects `/dashboard/**` routes; every API route verifies `auth()` and scopes queries strictly by `userId`.
2. **Encryption at Rest:** User-provided Google AI Studio API keys are encrypted using **AES-256-GCM** (`src/lib/crypto.ts`) with random IVs and authentication tags; plaintext keys are never returned to the client.
3. **SSRF Protection:** All user-supplied job URLs pass `url-validator.ts` and DNS-resolving `ssrf-guard.ts` checks to block loopback, link-local, RFC 1918 private ranges, and cloud metadata IPs.
4. **Rate Limiting:** AI and scraping endpoints enforce per-user/IP rate limits via `src/lib/rate-limit.ts`.
5. **Prompt & Chat Guardrails:** `chat-graph.ts` checks scope so off-topic or adversarial prompts are gracefully declined without leaking system context.
6. **Model Output Hygiene:** `src/lib/gemini.ts` unwraps multi-part responses and runs `sanitizeJsonStringLiterals()` to safely strip raw control characters before `JSON.parse()`.

### 1:1 Preview-to-PDF Pagination Engine

To guarantee that exported PDFs match the live browser preview:

1. Both `ResumeHtmlPreview` and `ResumePdfDocument` consume **`getResumeMetrics()`** from `src/lib/resume-layout-tokens.ts` using the exact A4 ratio `PX_TO_PT = 0.75` (`794px` browser A4 width = `595.28pt` PDF A4 width).
2. `ResumeHtmlPreview` renders atomic blocks (header, summary, skills, individual roles, individual projects, education, certifications) into an offscreen measurement sheet, computes the exact `splitIndex` where Page 1's printable height is reached, and emits it via `onSplitIndexChange`.
3. `POST /api/pdf/generate` forwards `pageSplitIndex` into `ResumePdfDocument`, which renders two explicit `<Page size="A4">` elements splitting at the exact same block (adding `(Continued)` headings automatically when a section spans pages).

---

## CI/CD & Production Deployment Architecture

Defined in `.github/workflows/ci.yml`, `.github/workflows/deploy.yml`, `Dockerfile`, and `docker-compose.yml`.

```mermaid
flowchart LR
    DEV["Contributor Branch (feat/*, fix/*, chore/*)"]
    PR["Pull Request -> main"]
    CI["CI Workflow (ci.yml): Typecheck, Lint, Vitest, Next Build & Docker Build"]
    OWNER["Owner Review & Approval"]
    MAIN["Protected main Branch"]
    CD["CD Workflow (deploy.yml): Pre-Deploy Gate + Coolify Webhook"]
    COOLIFY["Coolify Server (Docker Compose)"]
    APP["JobLens Container (Next.js 15)"]
    PG["PostgreSQL 16 Container"]
    PROD["Production: https://joblens.neuraldev.in"]

    DEV --> PR
    PR --> CI
    CI --> OWNER
    OWNER --> MAIN
    MAIN --> CD
    CD -->|"POST Webhook (Bearer Token)"| COOLIFY
    COOLIFY --> APP
    APP --> PG
    APP --> PROD
```

### Verification Stages

- **On every PR and feature push (`ci.yml`):** `npm ci --legacy-peer-deps` → `prisma generate` → `npm run typecheck` → `npm run lint` → `npm test` → `npm run build` → Docker image build check.
- **On merge to `main` (`deploy.yml`):** Runs the full pre-deploy verification gate, then triggers the authenticated **Coolify** deployment webhook (`COOLIFY_DEPLOY_WEBHOOK_URL` + `COOLIFY_API_TOKEN` from the `production` GitHub environment).
