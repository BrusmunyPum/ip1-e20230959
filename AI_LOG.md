# AI log

## 2026-10-21 · Proposal review
Tool: Claude Code (Claude Opus 5.5)
Asked: check PROPOSAL.md against the teacher's request (SRS-style proposal with detailed requirements)
Kept: fixed the 404 route that formatting had broken (`/:pathMatch(.*)*`); changed "reply to comments" to "add their own" in US-09
Rejected: did not adopt extra entities like Company table to keep scope small and manageable
Checked by: re-read the proposal myself before submitting

## 2026-10-25 · Milestone M0 proposal alignment
Tool: Antigravity (Gemini 3.8 Flash)
Asked: review proposal against Project Guideline.docx Appendix A template and M0 checklist
Kept: aligned PROPOSAL.md with Appendix A; condensed problem statement to two sentences; added explicit MVP Scope (Must-have vs Nice-to-have); added explicit Stretch Feature section (file upload + search/filter/pagination); created MILESTONES.md answering the design question ("Which story did you cut from the MVP, and why?")
Rejected: did not alter the established 10 user stories to maintain domain consistency
Checked by: verified all 6 checklist items in MILESTONES.md are satisfied

## 2026-10-28 · Check 1 setup: SPEC, wireframes
Tool: Claude Code (Claude Opus 5.5)
Asked: prepare wireframes and SPEC.md based on proposal stories
Kept: docs/SPEC.md copied from proposal; low-fidelity UI wireframes for 8 main screens; ER and status diagrams
Rejected: did not create UI elements not covered in the 10 user stories
Checked by: verified all 8 screens correspond to routes in proposal

## 2026-11-06 · Milestone M1 review and finalization
Tool: Antigravity (Gemini 3.8 Flash)
Asked: organize clean git history for Milestone M0 and M1 following Project Guideline.docx
Kept: separated M0 (proposal only) from M1 (frontend prototype); updated MILESTONES.md answering M1 explain question on Pinia store vs component state; updated README with frontend setup instructions; created tags m0 and m1
Rejected: did not merge backend code prematurely to keep progression authentic to week 5 lectures
Checked by: verified npm run build passes with zero TypeScript errors; checked all 8 screens in frontend

## 2026-11-16 · M1 supervision extension, file recovery, and B&W skeleton wireframes
Tool: Antigravity
Asked: align M1 frontend with role-based workspaces, restore removed supervision/defense frontend files, update simple B&W Balsamiq-style PNG wireframes, and sync proposal/spec/milestone docs without starting backend early
Kept: restored deleted frontend views/stores/charts (`AdvisorDashboardView`, `AdvisorStudentsView`, `AdvisorReportView`, `OfferApprovalsView`, `CompanyDirectoryView`, `StudentReportView`, `internship` store, `companies` mock, `echarts` components), kept single-header + sidebar layout without a sidebar Quick Role Switch widget, regenerated 15 simple B&W skeleton PNG wireframes in `docs/wireframes/`, updated the 6-entity ER diagram (`docs/diagrams/er-diagram.png`), and aligned `PROPOSAL.md`, `SPEC.md`, `MILESTONES.md`, `DECISIONS.md`, and `README.md`
Rejected: left unrouted `StudentDashboardView.vue` out; did not start NestJS/Prisma/Docker code in M1; avoided color/high-detail mockups in wireframes
Checked by: verified `npm run lint` and `npm run build` (`vue-tsc --build` + `vite build`) pass with zero errors and visually inspected the generated PNG wireframes

## 2026-12-12 · M2 backend: NestJS API with in-memory data
Tool: Claude Code (Claude Sonnet 5.5)
Asked: continue the project to M2: API contract, NestJS modules, CRUD on 3 entities, validation, consistent error JSON; for tonight's submission, without the database connection
Kept: `backend/` with `users`, `applications` and `comments` modules (controller, service, DTOs); global `ValidationPipe` + `HttpErrorFilter` error JSON; the `X-User-Id` header guard as a stand-in until JWT in M3; bcrypt hashing for registered users; 15 e2e tests; `docs/api.md`, `requests.http`, M2 answer in MILESTONES.md; the Prisma/PostgreSQL version was kept on a separate local branch for M3
Rejected: did not include Prisma, migrations, seed script or Docker in the M2 submission (left unchecked in MILESTONES.md); did not build work logs, meetings, reports or auth yet
Checked by: ran build, lint and the e2e suite (15 passing); read the diffs of the service rules (max 5 active, forward-only status, approve then accept, 404 for other people's records) and traced one request from controller to service. Not yet checked: starting the server by hand and calling it from requests.http

## 2026-12-12 · Compare API with the frontend flows
Tool: Claude Code (Claude Sonnet 5.5)
Asked: check that the API covers every flow the Vue app uses
Kept: fixes for four mismatches (empty `status`/`search`/`studentId` query values returned 400; `GET /applications/:id` now embeds `comments[]`; list items have `commentsCount` and a page past the end returns the last page; advisors get `assignedStudents`)
Rejected: did not add `allItems` to the list response (BACKEND_DESIGN.md plans to remove it); did not build the frontend's login, CV upload, work log, meeting and report calls yet
Checked by: e2e test for the frontend-shaped requests; compared against `frontend/src/api/applications.api.ts` and `frontend/src/types/models.ts`
