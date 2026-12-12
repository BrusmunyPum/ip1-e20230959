# Student Internship Tracker

Students record their internship applications; advisors follow them, comment and approve offers.  
Individual project for Internet Programming I (I4-GIC-B, ITC, 2026–2027) by PUM BRUSMUNY (e20230959).

Current state: **Milestone M2 (Complete)**: NestJS API with in-memory data for users, applications and comments, validation and a consistent error format (on top of the M1 Vue prototype).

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

## Run the backend API (M2)

Requires Node.js 22+.

```bash
cd backend
cp .env.example .env
npm install
npm run start:dev   # http://localhost:3000
npm run test:e2e    # HTTP tests with Supertest
```

Data is kept in memory (restart to reset); PostgreSQL + Prisma come in M3. Until login exists, send an `X-User-Id` header (1 advisor, 2 and 3 students). See `docs/api.md` and `backend/requests.http`.

## Project Structure

| Path               | Purpose                                          |
| ------------------ | ------------------------------------------------ |
| `PROPOSAL.md`      | Official project proposal (Appendix A)           |
| `MILESTONES.md`    | Milestone checklists and design explanations     |
| `docs/SPEC.md`     | Functional requirements and guard table          |
| `docs/wireframes/` | Low-fidelity B&W Balsamiq-style screen wireframes |
| `docs/diagrams/`   | Entity relationship diagram and status workflow  |
| `docs/api.md`      | API contract (M2)                                |
| `frontend/`        | Vue 3 + Vite + TypeScript application            |
| `backend/`         | NestJS API, in-memory data (M2)                  |
| `AI_LOG.md`        | AI tool usage transparency log                   |
| `DECISIONS.md`     | Architecture and design decisions log            |
