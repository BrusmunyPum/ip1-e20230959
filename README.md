# Student Internship Tracker

Students record their internship applications; advisors follow them, comment and approve offers.  
Individual project for Internet Programming I (I4-GIC-B, ITC, 2026–2027) by PUM BRUSMUNY (e20230959).

Current state: **Milestone M1 (Complete)**: Interactive frontend prototype (Vue 3 + TypeScript, Vue Router, Pinia, ESLint, mock API service layer, sidebar + single-header layout, low-fi B&W wireframes).

## Users

- **Student (`Application`, `Report`, `Profile`):** records internship applications, uploads a CV, accepts an approved offer, logs weekly company tasks and advisor meetings (`1+`), and submits the final report for defense clearance.
- **Advisor (`Home`, `Application`, `Student`, `Report`, `Profile`):** views cohort summary KPIs/charts, follows assigned students' applications, comments, approves offers, verifies student work tasks, logs supervision meetings, and clears students for school defense.

## Stack

- Frontend: Vue 3 + TypeScript (Vite, Vue Router, Pinia)
- Backend: NestJS 12 (REST API)
- Database: PostgreSQL 18 with Prisma
- Testing: Vitest, Jest + Supertest

## Run the frontend prototype

Requires Node.js 22.18 or newer.

```bash
cd frontend
npm install
npm run dev
```

Check types, lint, and production build:

```bash
npm run lint
npm run build
```

Open the local Vite URL (usually `http://localhost:5173`). Log in with one of the demo accounts (or use the demo login buttons on `/login`).

Demo accounts (password `password123`):
- Advisor: `advisor@itc.edu.kh`
- Student 1: `brusmuny@itc.edu.kh`
- Student 2: `dara@itc.edu.kh`

## Project Structure

| Path               | Purpose                                          |
| ------------------ | ------------------------------------------------ |
| `PROPOSAL.md`      | Official project proposal (Appendix A)           |
| `MILESTONES.md`    | Milestone checklists and design explanations     |
| `docs/SPEC.md`     | Functional requirements and guard table          |
| `docs/wireframes/` | Low-fidelity B&W Balsamiq-style screen wireframes |
| `docs/diagrams/`   | Entity relationship diagram and status workflow  |
| `frontend/`        | Vue 3 + Vite + TypeScript application            |
| `AI_LOG.md`        | AI tool usage transparency log                   |
| `DECISIONS.md`     | Architecture and design decisions log            |
