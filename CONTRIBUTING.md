# Contributing to JobLens

Thank you for contributing to **JobLens**! This project uses a strict trunk-based PR workflow so `main` stays production-ready at all times.

## Branching Strategy

1. **`main` (Protected Production Branch)**
   - Direct pushes to `main` are disabled.
   - Merging into `main` triggers the production CD pipeline to `https://joblens.neuraldev.in`.
2. **Feature & Fix Branches**
   - Always branch off `main` using a descriptive prefix:
     - `feat/<short-name>` — new features
     - `fix/<short-name>` — bug fixes
     - `test/<short-name>` — test additions
     - `refactor/<short-name>` — code improvements
     - `docs/<short-name>` — documentation updates

## Pull Request & Approval Rules

1. Fork or create a feature branch from `main`.
2. Run all local quality checks before opening a PR:
   ```bash
   npx prisma generate
   npm run typecheck
   npm run lint
   npm test
   npm run build
   ```
3. Open a Pull Request targeting `main` and fill out the PR template.
4. All GitHub Actions CI checks (`Typecheck, Lint & Unit/Regression Tests` and `Production Next.js & Docker Build`) must pass.
5. At least **1 approving review from the Code Owner (`@kaustav1999paul`)** is required before a PR can be merged into `main`.
