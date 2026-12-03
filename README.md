# JobLens — AI Job Search & Resume Analytics

JobLens is a Next.js 15 web application powered by **LangGraph.js** and **Google Gemini** that compares your resume against LinkedIn job postings, computes selection/rejection probabilities, highlights matched & missing skills, and generates tailored 2-page PDF resumes.

## Features

- **Email & Password Authentication**: NextAuth.js v5 Credentials provider with `bcryptjs` password hashing and persistent JWT sessions.
- **Resume Upload & Parsing**: Drag-and-drop PDF/TXT upload (or paste text) with automatic structured extraction via Gemini.
- **Hybrid Job Scraper & LangGraph Agent**: Paste multiple LinkedIn job URLs or full job descriptions; Cheerio + Gemini structure each role and stream live progress via SSE.
- **Fit Analytics Dashboard**: Selection vs. rejection probability rings, fit grade (`A`–`F`), matched skills, missing skills, experience gap assessment, and actionable recommendations.
- **Tailored 2-Page Resume Builder & PDF Export**: Choose from 4 layouts (`Modern`, `Classic`, `Minimal`, `Executive`), customize font family, density, accent color, dividers, and section order, then export as a 2-page A4 PDF via `@react-pdf/renderer`.
- **Dockerized**: Full `Dockerfile` + `docker-compose.yml` with PostgreSQL 16.

## Quick Start (Docker)

1. Add your Google AI Studio API key to `.env`:
   ```env
   GOOGLE_AI_API_KEY=your-google-ai-studio-api-key
   ```
2. Start the app and PostgreSQL:
   ```bash
   docker compose up --build -d
   ```
3. Open [http://localhost:3000](http://localhost:3000), register an account, upload your resume, and start analyzing jobs.
