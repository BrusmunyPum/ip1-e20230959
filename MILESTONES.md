# Project Milestones

**Project:** Student Internship Tracker  
**Student:** PUM BRUSMUNY · **ID:** e20230959  
**Repository:** https://github.com/BrusmunyPum/ip1-e20230959  
**Course:** Internet Programming I · I4-GIC · ITC · 2026–2027 · Mr. CHUN Thavorac  

---

## M0 Proposal (Week 3)

### Checklist
- [x] `PROPOSAL.md` follows the template in Appendix A
- [x] Problem stated in two sentences; target users and at least 2 roles named
- [x] 6–10 user stories, with acceptance criteria for the 3 most important (10 stories defined: 7 student, 3 advisor)
- [x] MVP scope split into must-have and nice-to-have
- [x] Entity list with main attributes and relations; at least 3 entities (User, Application, Comment)
- [x] Chosen stretch feature named (File upload: PDF CV, and Search + filter + pagination)

### Explain your design
**Question:** Which story did you cut from the MVP, and why?  
**Answer:**  
I cut the **Company Directory Management** story and **Automated Email / Push Notifications** from the MVP:
1. **Company Directory:** Instead of building a full CRUD company management system and company directory entity, `company` is kept as a validated string attribute on the `Application` entity. This avoids unnecessary relational complexity and keeps the data model lean and explainable (User, Application, Comment).
2. **Notifications:** Email and push notification delivery were omitted because they require external SMTP services and queue daemons. Instead, students and advisors see statuses and comments directly within their real-time application view and dashboards, ensuring the entire system can run self-contained and reliably via `docker compose`.

---

## M1 Frontend Prototype (Week 5)

### Checklist
- [x] Wireframes (low-fi B&W Balsamiq skeleton PNGs) of the main screens in `docs/wireframes/` (`01`–`15`)
- [x] Vue 3 + TypeScript app created with Vite; strict mode on (`@vue/tsconfig`); ESLint passes (`npm run lint`)
- [x] Role-based Vue Router routes (`15` views + redirects), including param detail pages (`/applications/:id`, `/advisor/students/:id`)
- [x] Client-side form validation (`LoginView.vue`, `RegisterView.vue`, `ApplicationFormView.vue`, `StudentReportView.vue`)
- [x] Pinia stores (`auth`, `applications`, `internship`) and a mock API service layer (`src/api/`, `src/mocks/`); loading, empty, and error states visible
- [x] Student (`Application`, `Report`, `Profile`) and Advisor (`Home`, `Application`, `Student`, `Report`, `Profile`) workspaces navigable via sidebar + single BMS header

### Explain your design
**Question:** What state lives in the store and what stays inside a component? Why?  
**Answer:**  
- **Store state (Pinia):** Global application state shared across multiple views or kept during navigation. This covers the auth session (`auth` store: current user, role, token), application records/filters (`applications` store: list items, stats, selected detail, assigned students), and post-approval internship lifecycle records (`internship` store: company work logs, `1+` supervision meetings, and final report/defense statuses). Keeping shared domain collections in Pinia lets Student and Advisor views read consistent state without duplicate fetches.
- **Component local state:** Transient UI state strictly scoped to one view and reset on unmount. This includes form input bindings (`v-model`), field validation error refs (`companyError`, `positionError`), tab/view-mode toggles (table vs cards, report tabs), modal open flags, inline edit drafts, and sidebar/dropdown open states. Keeping view-local state in components keeps stores focused on domain data.

---

## M2 Backend API (Week 7)

### Checklist
- [x] API contract (Appendix B) and ERD in `docs/` (`docs/api.md`, `docs/diagrams/er-diagram.png`)
- [x] NestJS API with one module per resource (controller, service, DTOs): `users`, `applications`, `comments` (`backend/src/`)
- [ ] Prisma schema, migrations and a seed script; PostgreSQL runs in Docker (not in this submission: data is in memory in the services; database work is the next step, M3)
- [x] CRUD endpoints for 3 entities (`/users`, `/applications`, `/applications/:id/comments`), with server-side validation
- [x] Correct status codes (200, 201, 204, 400, 404, plus 401, 403, 409) and consistent error JSON (`HttpErrorFilter`)

### Explain your design
**Question:** Why did you choose this relation (1-N or N-N) between two of your entities?  
**Answer:**  
I chose **1-N between `User` (student) and `Application`**. A student can apply to many companies, but each application records one student's attempt at one position, so it belongs to exactly one student. That gives a single `studentId` on `Application`, which is also what makes the ownership rule simple: `studentId === me` for a student, and "the application's student has `advisorId === me`" for an advisor. It is not N-N because a student does not share an application with other students, so no join table is needed. The same reasoning gives the other 1-N links: one `Application` has many `Comment`s (deleting an application removes its comments), and one advisor `User` has many student `User`s through `advisorId`. Approval is a nullable second link from `Application` to the advisor (`approvedById`) instead of a status, so the status list stays a simple forward line.

## M3 Full-stack Integration (Week 10)

### Checklist
- [ ] PostgreSQL schema matching the ERD, managed with Prisma migrations
- [ ] Seed script (`prisma/seed.ts`) populating at least 2 entities and test data
- [ ] Frontend connects to the real backend; all M1 mock calls replaced
- [ ] Server-side search, filter or pagination working on at least one list

### Explain your design
**Question:** Walk through one network request from user click to database query and back to UI render.  
**Answer:** *(To be answered at M3)*

---

## M4 Auth and Polish (Week 12)

### Checklist
- [ ] User registration and login with bcrypt hashing and JWT
- [ ] Guards and ownership checks: users cannot access or modify another user's data
- [ ] At least 2 roles with different permissions
- [ ] Chosen stretch feature working (file upload, real-time, or scheduled task)
- [ ] Unit tests for core services (backend) and component tests (frontend)

### Explain your design
**Question:** How does the server verify that the user requesting an update owns the record?  
**Answer:** *(To be answered at M4)*

---

## M5 Production Ready (Week 14)

### Checklist
- [ ] Dockerfile and `docker-compose.yml` running the full stack with one command
- [ ] Production build passes with zero TypeScript and ESLint errors
- [ ] E2E tests for the primary user flow (Supertest)
- [ ] README (Appendix B) with architecture, setup, env variables and test accounts
- [ ] GitHub Actions workflow running tests on push

### Explain your design
**Question:** If a container crashes in production, what happens and how would you investigate it?  
**Answer:** *(To be answered at M5)*
