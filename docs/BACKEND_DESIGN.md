# Backend Architecture & System Design Specification (NestJS + PostgreSQL + Prisma)

**Project:** Student Internship Tracker (`ip1-e20230959`)  
**Course:** Internet Programming I · I4-GIC · Institute of Technology of Cambodia (ITC)  
**Target Stack:** NestJS 12 (TypeScript) · PostgreSQL 18 · Prisma ORM · JWT + bcrypt · Vue 3 Frontend  
**Status:** Preparation Blueprint (Pre-M2 / Pre-Implementation Design)

---

## Table of Contents

1. [System Architecture & NestJS Module Blueprint](#1-system-architecture--nestjs-module-blueprint)
2. [Relational Data Model (ERD, Tables, Constraints & Indexes)](#2-relational-data-model-erd-tables-constraints--indexes)
3. [Actors, Roles, RBAC Matrix & Detailed Acts (Use Cases)](#3-actors-roles-rbac-matrix--detailed-acts-use-cases)
4. [Business Rules, State Machines & Core Flow Logic](#4-business-rules-state-machines--core-flow-logic)
5. [REST API Contract Blueprint](#5-rest-api-contract-blueprint)
6. [Frontend Flow Audit: Feedback & Recommended Improvements](#6-frontend-flow-audit-feedback--recommended-improvements)
7. [Recommended Implementation Order (M2 to M5 Roadmap)](#7-recommended-implementation-order-m2-to-m5-roadmap)

---

## 1. System Architecture & NestJS Module Blueprint

The backend is designed as a modular **NestJS REST API** backed by **PostgreSQL** via **Prisma**, enforcing every business rule (`BR-1` to `BR-12`), role boundary, and ownership check server-side so the Vue 3 SPA acts purely as a presentation and interaction layer.

### 1.1 High-Level Architecture

```mermaid
flowchart LR
    FE["Vue 3 SPA (Vite + Pinia + Vue Router)"] -->|"HTTPS JSON / Multipart + Bearer JWT"| CORS["CORS & Global ValidationPipe"]
    CORS --> AUTH_G["JwtAuthGuard & RolesGuard"]
    AUTH_G --> CTRL["NestJS Controllers (One per Resource)"]
    CTRL --> SVC["NestJS Services (Business Rules + Ownership)"]
    SVC --> PRISMA["PrismaService (Type-safe ORM)"]
    SVC --> FILES["Private Local File Storage (uploads/cvs, uploads/reports)"]
    PRISMA --> PG[("PostgreSQL 18 Database")]
```

### 1.2 Request Processing Pipeline (NestJS Lifecycle)

Every protected HTTP request passes through a deterministic 6-stage pipeline:

1. **CORS Middleware** — Allows only configured `FRONTEND_ORIGIN` (e.g., `http://localhost:5173`).
2. **`JwtAuthGuard`** — Extracts `Authorization: Bearer <token>`, verifies signature & expiration (`1h`), loads lightweight user context (`id`, `email`, `role`, `advisorId`) onto `req.user`. Missing/expired token returns **`401 Unauthorized`**.
3. **`RolesGuard`** — Checks `@Roles('STUDENT')` or `@Roles('ADVISOR')` metadata. Wrong role returns **`403 Forbidden`**.
4. **Global `ValidationPipe`** — Configured with `{ whitelist: true, forbidNonWhitelisted: true, transform: true }`. Validates DTOs via `class-validator`, strips or rejects unexpected fields, and returns **`400 Bad Request`** with structured field messages.
5. **Service Layer (Domain & Ownership Checks)**:
   - Verifies record ownership (`studentId === user.id` for students; `student.advisorId === user.id` for advisors). Unauthorized record IDs return **`404 Not Found`** (IDOR protection, `BR-7`).
   - Enforces domain invariants (`BR-1` through `BR-12`) inside database transactions where needed.
6. **Response Serialization & Exception Filter** — Strips sensitive fields (`passwordHash`, internal storage paths) and normalizes all error shapes consistently.

### 1.3 Planned NestJS Folder Structure

```text
backend/
├── prisma/
│   ├── schema.prisma              # Normalized relational schema (PostgreSQL)
│   ├── migrations/                # Versioned SQL migrations
│   └── seed.ts                    # Idempotent seed (advisors, students, sample lifecycle)
├── uploads/                       # Private file storage (outside static public serving)
│   ├── cvs/                       # <uuid>.pdf
│   └── reports/                   # <uuid>.pdf
├── src/
│   ├── main.ts                    # Bootstrap, CORS, Global ValidationPipe, ExceptionFilter
│   ├── app.module.ts
│   ├── common/
│   │   ├── decorators/            # @CurrentUser(), @Roles(), @Public()
│   │   ├── guards/                # JwtAuthGuard, RolesGuard
│   │   ├── filters/               # HttpExceptionFilter (unified error envelope)
│   │   ├── pipes/                 # PdfFileValidationPipe (magic bytes + 2MB/10MB cap)
│   │   └── storage/               # LocalFileStorageService (UUID naming, safe cleanup)
│   ├── prisma/
│   │   ├── prisma.module.ts
│   │   └── prisma.service.ts
│   ├── auth/                      # Register (Student only), Login, /auth/me, JWT strategy
│   ├── users/                     # User lookups, advisor-student relationship helpers
│   ├── applications/              # CRUD, status transitions, CV upload/download, approve, accept
│   ├── comments/                  # Application discussion thread (Student + Advisor)
│   ├── work-logs/                 # Weekly company task logs + Advisor verification
│   ├── meetings/                  # Supervision meetings (1+ rule) + Advisor feedback
│   ├── reports/                   # Final report submission, PDF upload/download, defense clearance
│   └── advisor/                   # Cohort dashboard stats, trend series, paginated student roster
└── test/                          # Jest + Supertest e2e suites (isolated .env.test DB)
```

---

## 2. Relational Data Model (ERD, Tables, Constraints & Indexes)

### 2.1 Entity-Relationship Diagram (Normalized 3NF)

> **Design Note on Normalization:** The current frontend mock stores duplicate display fields (`studentName`, `advisorName`, `company`, `position`) across `Application`, `InternshipWorkLog`, `SupervisionMeeting`, and `InternshipReport`. In PostgreSQL, **user names are NOT duplicated on child tables** — they are normalized via foreign keys to `users` and projected cleanly in NestJS response DTOs via Prisma `select`/`include`. `company` remains a validated text column on `applications` per `DECISIONS.md` (the Partner Company Directory at `/companies` remains a static helper catalog).

```mermaid
erDiagram
    USERS ||--o{ USERS : "advises (advisor_id)"
    USERS ||--o{ APPLICATIONS : "owns (student_id)"
    USERS ||--o{ APPLICATIONS : "approves (approved_by_id)"
    APPLICATIONS ||--o{ COMMENTS : "has (application_id)"
    USERS ||--o{ COMMENTS : "authors (author_id)"
    USERS ||--o{ INTERNSHIP_WORK_LOGS : "logs (student_id)"
    APPLICATIONS ||--o{ INTERNSHIP_WORK_LOGS : "tracks (application_id)"
    USERS ||--o{ INTERNSHIP_WORK_LOGS : "verifies (verified_by_id)"
    USERS ||--o{ SUPERVISION_MEETINGS : "attends as student (student_id)"
    USERS ||--o{ SUPERVISION_MEETINGS : "supervises as advisor (advisor_id)"
    USERS ||--o{ SUPERVISION_MEETINGS : "records (created_by_id)"
    APPLICATIONS ||--o{ SUPERVISION_MEETINGS : "reviews (application_id)"
    USERS ||--o| INTERNSHIP_REPORTS : "submits (student_id)"
    USERS ||--o{ INTERNSHIP_REPORTS : "evaluates (advisor_id)"
    APPLICATIONS ||--o| INTERNSHIP_REPORTS : "documents (application_id)"

    USERS {
        int id PK
        varchar email UK
        varchar password_hash
        varchar full_name
        varchar student_code UK
        enum role
        int advisor_id FK
        timestamp created_at
        timestamp updated_at
    }

    APPLICATIONS {
        int id PK
        int student_id FK
        varchar company
        varchar position
        date applied_at
        enum status
        text notes
        varchar cv_original_name
        varchar cv_storage_key
        int approved_by_id FK
        timestamp approved_at
        timestamp created_at
        timestamp updated_at
    }

    COMMENTS {
        int id PK
        int application_id FK
        int author_id FK
        varchar body
        timestamp created_at
    }

    INTERNSHIP_WORK_LOGS {
        int id PK
        int student_id FK
        int application_id FK
        int week_number
        varchar title
        text description
        text_array skills
        date activity_date
        enum status
        int hours_worked
        varchar deliverable_url
        boolean advisor_verified
        text advisor_remark
        int verified_by_id FK
        timestamp verified_at
        timestamp created_at
        timestamp updated_at
    }

    SUPERVISION_MEETINGS {
        int id PK
        int student_id FK
        int advisor_id FK
        int application_id FK
        int meeting_number
        date meeting_date
        varchar topic
        text notes
        varchar location_or_link
        text action_items
        enum status
        text advisor_feedback
        int created_by_id FK
        timestamp created_at
        timestamp updated_at
    }

    INTERNSHIP_REPORTS {
        int id PK
        int student_id FK,UK
        int advisor_id FK
        int application_id FK,UK
        varchar report_title
        varchar report_pdf_original_name
        varchar report_pdf_storage_key
        text executive_summary
        int total_hours_completed
        enum defense_status
        date defense_date
        enum advisor_grade
        text advisor_comments
        jsonb school_requirement_checks
        varchar jury_room
        varchar jury_committee
        timestamp submitted_at
        timestamp reviewed_at
        timestamp created_at
        timestamp updated_at
    }
```

---

### 2.2 Enum Definitions

| Enum Name | Values | Used In |
| --- | --- | --- |
| `Role` | `STUDENT`, `ADVISOR` | `users.role` |
| `ApplicationStatus` | `APPLIED`, `INTERVIEW`, `OFFER`, `ACCEPTED`, `REJECTED` | `applications.status` |
| `TaskStatus` | `TODO`, `IN_PROGRESS`, `COMPLETED` | `internship_work_logs.status` |
| `MeetingStatus` | `SCHEDULED`, `COMPLETED` | `supervision_meetings.status` |
| `DefenseStatus` | `NOT_SUBMITTED`, `UNDER_REVIEW`, `NEEDS_REVISION`, `CLEARED_FOR_DEFENSE` | `internship_reports.defense_status` |
| `AdvisorGrade` | `EXCELLENT`, `PASS`, `REVISION_NEEDED` | `internship_reports.advisor_grade` |

---

### 2.3 Detailed Table & Column Specifications

#### Table 1: `users`
Stores both Students and Advisors with a self-referencing `advisor_id` relationship (`1 Advisor -> N Students`).

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `SERIAL` / `Int` | `PK` | Auto-increment primary key |
| `email` | `VARCHAR(255)` | `NOT NULL`, `UNIQUE` | Normalized lowercase on write |
| `password_hash` | `VARCHAR(255)` | `NOT NULL` | `bcrypt` hash (cost factor `10`–`12`); never exposed in API |
| `full_name` | `VARCHAR(120)` | `NOT NULL` | Display name |
| `student_code` | `VARCHAR(32)` | `NULL`, `UNIQUE` | Optional ITC ID (e.g., `e20230959`) for students |
| `role` | `Role` | `NOT NULL`, `DEFAULT 'STUDENT'` | Public registration always forces `STUDENT` |
| `advisor_id` | `Int` | `NULL`, `FK -> users(id)` (`ON DELETE SET NULL`) | Set for `STUDENT` only; always `NULL` for `ADVISOR` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT now()` | |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | Auto-updated by Prisma `@updatedAt` |

**Indexes:** `UNIQUE(email)`, `INDEX(advisor_id, role)` (fast lookup of an advisor's cohort for 100+ students).

---

#### Table 2: `applications`
Core entity representing one internship application submitted by a student.

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `SERIAL` / `Int` | `PK` | |
| `student_id` | `Int` | `NOT NULL`, `FK -> users(id)` (`ON DELETE CASCADE`) | Owner student |
| `company` | `VARCHAR(100)` | `NOT NULL` | Length 2–100 chars |
| `position` | `VARCHAR(100)` | `NOT NULL` | Length 2–100 chars |
| `applied_at` | `DATE` | `NOT NULL` | Date-only (`YYYY-MM-DD`) to avoid timezone drift (`BR-5`) |
| `status` | `ApplicationStatus` | `NOT NULL`, `DEFAULT 'APPLIED'` | Strictly forward-only (`BR-2`) |
| `notes` | `TEXT` | `NULL` | Max 1000 chars |
| `cv_original_name` | `VARCHAR(255)` | `NULL` | Original filename for `Content-Disposition` download header |
| `cv_storage_key` | `VARCHAR(255)` | `NULL` | Safe server-side UUID path (e.g. `cvs/<uuid>.pdf`), never exposed |
| `approved_by_id` | `Int` | `NULL`, `FK -> users(id)` (`ON DELETE SET NULL`) | Advisor who approved the offer (`BR-3`) |
| `approved_at` | `TIMESTAMPTZ` | `NULL` | Approval timestamp |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT now()` | |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | |

**Indexes & Constraints:**
- `INDEX(student_id, status)` — Fast `BR-1` active quota counting and student list filtering.
- `INDEX(status, approved_by_id)` — Fast Pending Offer Approvals queue.
- `INDEX(applied_at DESC, id DESC)` — Fast newest-first pagination.
- **Recommended Partial Unique Index (PostgreSQL):**
  ```sql
  CREATE UNIQUE INDEX uniq_one_accepted_app_per_student
    ON applications (student_id)
    WHERE status = 'ACCEPTED';
  ```
  Guarantees at the database level that a student can never end up with two simultaneous `ACCEPTED` placements (`BR-10`), even under concurrent requests.

---

#### Table 3: `comments`
Chronological discussion messages attached to a specific application.

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `SERIAL` / `Int` | `PK` | |
| `application_id` | `Int` | `NOT NULL`, `FK -> applications(id)` (`ON DELETE CASCADE`) | Deleting an application cascades and removes its comments (`US-05`) |
| `author_id` | `Int` | `NOT NULL`, `FK -> users(id)` (`ON DELETE CASCADE`) | Student owner or their assigned advisor |
| `body` | `VARCHAR(500)` | `NOT NULL` | Trimmed, 1–500 chars (`US-09`) |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT now()` | Ordered oldest-first (`ASC`) |

**Indexes:** `INDEX(application_id, created_at ASC, id ASC)`.

---

#### Table 4: `internship_work_logs`
Weekly company tasks and hours logged by an active intern and verified by their advisor (`US-11`, `BR-8`).

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `SERIAL` / `Int` | `PK` | |
| `student_id` | `Int` | `NOT NULL`, `FK -> users(id)` (`ON DELETE CASCADE`) | Intern who performed the work |
| `application_id` | `Int` | `NOT NULL`, `FK -> applications(id)` (`ON DELETE RESTRICT`) | Linked active placement (`ACCEPTED` / approved `OFFER`); `RESTRICT` prevents accidental deletion once tasks exist |
| `week_number` | `Int` | `NOT NULL`, `CHECK (week_number >= 1)` | Internship week number |
| `title` | `VARCHAR(160)` | `NOT NULL` | Task summary title |
| `description` | `TEXT` | `NOT NULL` | Detailed work performed |
| `skills` | `TEXT[]` | `NOT NULL`, `DEFAULT '{}'` | PostgreSQL string array (tags) |
| `activity_date` | `DATE` | `NOT NULL` | Date logged (`YYYY-MM-DD`) |
| `status` | `TaskStatus` | `NOT NULL`, `DEFAULT 'COMPLETED'` | `TODO`, `IN_PROGRESS`, `COMPLETED` |
| `hours_worked` | `Int` | `NOT NULL`, `DEFAULT 40`, `CHECK (hours_worked BETWEEN 1 AND 80)` | Weekly hours logged |
| `deliverable_url` | `VARCHAR(500)` | `NULL` | Optional Git/PR/doc link (validated `http`/`https` URL) |
| `advisor_verified` | `BOOLEAN` | `NOT NULL`, `DEFAULT false` | Set only by `ADVISOR` (`BR-12`) |
| `advisor_remark` | `TEXT` | `NULL` | Advisor verification comment |
| `verified_by_id` | `Int` | `NULL`, `FK -> users(id)` (`ON DELETE SET NULL`) | Advisor who verified the task |
| `verified_at` | `TIMESTAMPTZ` | `NULL` | Verification timestamp |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT now()` | |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | |

**Indexes:** `INDEX(student_id, week_number)`, `INDEX(application_id)`.

---

#### Table 5: `supervision_meetings`
Records of 1 or more advisor-student check-in meetings (`US-12`, `BR-8`).

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `SERIAL` / `Int` | `PK` | |
| `student_id` | `Int` | `NOT NULL`, `FK -> users(id)` (`ON DELETE CASCADE`) | Student attending |
| `advisor_id` | `Int` | `NOT NULL`, `FK -> users(id)` (`ON DELETE RESTRICT`) | Assigned supervising advisor |
| `application_id` | `Int` | `NULL`, `FK -> applications(id)` (`ON DELETE SET NULL`) | Active internship placement |
| `meeting_number` | `Int` | `NOT NULL`, `CHECK (meeting_number >= 1)` | Sequential meeting index per student (`1, 2, ...`) |
| `meeting_date` | `DATE` | `NOT NULL` | `YYYY-MM-DD` |
| `topic` | `VARCHAR(200)` | `NOT NULL` | Agenda / discussion focus |
| `notes` | `TEXT` | `NOT NULL` | Discussion summary |
| `location_or_link` | `VARCHAR(255)` | `NULL` | Room (e.g., `Room I4-203`) or Google Meet URL |
| `action_items` | `TEXT` | `NULL` | Follow-up items agreed |
| `status` | `MeetingStatus` | `NOT NULL`, `DEFAULT 'SCHEDULED'` | Student logs default `SCHEDULED` (or pending advisor review); advisor can mark `COMPLETED` |
| `advisor_feedback` | `TEXT` | `NULL` | Strictly writable by `ADVISOR` only (`BR-12`) |
| `created_by_id` | `Int` | `NOT NULL`, `FK -> users(id)` | Tracks whether student or advisor logged the record |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT now()` | |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | |

**Indexes:** `INDEX(student_id, meeting_date DESC)`, `INDEX(advisor_id, status)`.

---

#### Table 6: `internship_reports`
One final internship report & defense evaluation record per student placement (`US-13`, `US-14`, `BR-9`).

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `SERIAL` / `Int` | `PK` | |
| `student_id` | `Int` | `NOT NULL`, `UNIQUE`, `FK -> users(id)` (`ON DELETE CASCADE`) | One final report per student (for the semester cohort) |
| `advisor_id` | `Int` | `NOT NULL`, `FK -> users(id)` (`ON DELETE RESTRICT`) | Evaluating advisor |
| `application_id` | `Int` | `NOT NULL`, `UNIQUE`, `FK -> applications(id)` (`ON DELETE RESTRICT`) | Linked accepted placement |
| `report_title` | `VARCHAR(250)` | `NOT NULL` | Final report title |
| `report_pdf_original_name` | `VARCHAR(255)` | `NULL` | Original uploaded PDF filename |
| `report_pdf_storage_key` | `VARCHAR(255)` | `NULL` | Server-side UUID storage path (`reports/<uuid>.pdf`) |
| `executive_summary` | `TEXT` | `NOT NULL` | Max 3000 chars |
| `total_hours_completed` | `Int` | `NOT NULL`, `CHECK (total_hours_completed >= 0)` | Reported total hours (cross-checked with work logs) |
| `defense_status` | `DefenseStatus` | `NOT NULL`, `DEFAULT 'UNDER_REVIEW'` | State machine managed by submit/evaluate actions |
| `defense_date` | `DATE` | `NULL` | Scheduled defense date (set on clearance) |
| `advisor_grade` | `AdvisorGrade` | `NULL` | `EXCELLENT`, `PASS`, or `REVISION_NEEDED` |
| `advisor_comments` | `TEXT` | `NULL` | Evaluation feedback or revision instructions |
| `school_requirement_checks` | `JSONB` | `NOT NULL` | `{ minHoursMet, companyEvalSigned, meetingsCompleted, reportFormatted }` |
| `jury_room` | `VARCHAR(120)` | `NULL` | Assigned defense room |
| `jury_committee` | `VARCHAR(300)` | `NULL` | Assigned defense committee |
| `submitted_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT now()` | Last submission / resubmission timestamp |
| `reviewed_at` | `TIMESTAMPTZ` | `NULL` | Last advisor evaluation timestamp |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT now()` | |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | |

**Indexes:** `UNIQUE(student_id)`, `UNIQUE(application_id)`, `INDEX(advisor_id, defense_status)`.

---

## 3. Actors, Roles, RBAC Matrix & Detailed Acts (Use Cases)

### 3.1 System Actors

| Actor | Role / Type | Description | Entry Point |
| --- | --- | --- | --- |
| **Guest** | Unauthenticated | Prospective student visiting the portal before signing in. | `/login`, `/register` |
| **Student** | `Role.STUDENT` | I4-GIC student searching for an internship, managing up to 5 active applications, uploading CV, accepting an advisor-approved offer, logging weekly tasks & supervision meetings, and submitting the final internship report. | `/applications`, `/companies`, `/reports`, `/profile` |
| **Advisor** | `Role.ADVISOR` | ITC faculty supervisor seeded by the system. Monitors assigned cohort, provides comments on applications, vets & approves offers, verifies weekly company tasks, records/reviews supervision meetings, and clears students for jury defense. | `/advisor/home`, `/advisor/applications`, `/advisor/approvals`, `/advisor/students`, `/advisor/reports`, `/profile` |
| **System (Seed / Guards)** | Automated | Seeds advisor & sample accounts (`prisma/seed.ts`), assigns default advisor on student registration, enforces JWT expiry, RBAC, IDOR checks, and DB constraints. | CLI / Middleware / DB |

> **Scope Rule (`DECISIONS.md`):** There is intentionally **no Admin actor** in this semester's scope. Advisor accounts are provisioned solely through `prisma/seed.ts`; public registration can never create an `ADVISOR` account.

---

### 3.2 Complete RBAC & Ownership Permission Matrix

Legend: **`401`** = Missing/invalid JWT · **`403`** = Wrong role or locked/forbidden business rule · **`404`** = Record does not exist OR belongs to another student/advisor (IDOR protection).

| Domain | Act / Capability | Guest | Student | Advisor |
| --- | --- | --- | --- | --- |
| **Auth** | Register (`POST /auth/register`) | Allowed (`STUDENT` only) | Allowed | Allowed |
| **Auth** | Login (`POST /auth/login`) | Allowed | Allowed | Allowed |
| **Auth** | Get Current User (`GET /auth/me`) | `401` | Own profile | Own profile |
| **Applications** | List applications (`GET /applications`) | `401` | Own only (paginated) | Assigned students only (paginated) |
| **Applications** | View single application (`GET /applications/:id`) | `401` | Own only, else `404` | Assigned student's only, else `404` |
| **Applications** | Create application (`POST /applications`) | `401` | Allowed (`BR-1`, `BR-5`) | `403` |
| **Applications** | Edit details / advance status (`PATCH /applications/:id`) | `401` | Own & unlocked (`BR-2`, `BR-4`), else `403`/`404` | `403` |
| **Applications** | Delete application (`DELETE /applications/:id`) | `401` | Own & unlocked (`BR-4`), else `403`/`404` | `403` |
| **CV Files** | Upload/Replace CV PDF (`POST /applications/:id/cv`) | `401` | Own & unlocked (`BR-4`, `BR-6`) | `403` |
| **CV Files** | Download CV PDF (`GET /applications/:id/cv`) | `401` | Own only, else `404` | Assigned student's only, else `404` |
| **Offer Gate** | Approve offer (`POST /applications/:id/approve`) | `401` | `403` | Assigned student & `OFFER` & not yet approved |
| **Offer Gate** | Accept approved offer (`POST /applications/:id/accept`) | `401` | Own & `OFFER` & approved (`BR-3`, `BR-10`) | `403` |
| **Comments** | Add comment (`POST /applications/:id/comments`) | `401` | Own application only, else `404` | Assigned student's application only, else `404` |
| **Work Logs** | List work logs (`GET /work-logs`) | `401` | Own logs only | Assigned students' logs (filterable by `studentId`) |
| **Work Logs** | Create weekly task log (`POST /work-logs`) | `401` | Own active placement only | `403` |
| **Work Logs** | Update task / toggle status (`PATCH /work-logs/:id`) | `401` | Own & not yet advisor-verified | `403` |
| **Work Logs** | Verify task & add remark (`PATCH /work-logs/:id/verify`) | `401` | `403` | Assigned student's task only, else `404` |
| **Meetings** | List meetings (`GET /meetings`) | `401` | Own meetings only | Assigned students' meetings |
| **Meetings** | Log supervision meeting (`POST /meetings`) | `401` | Own placement (cannot set `advisorFeedback`) | Assigned student's placement (can set feedback & `COMPLETED`) |
| **Meetings** | Update advisor feedback/status (`PATCH /meetings/:id/feedback`) | `401` | `403` | Assigned student's meeting only, else `404` |
| **Reports** | View report (`GET /reports/me` or `GET /reports`) | `401` | Own report (`GET /reports/me`) | Assigned students' reports (`GET /reports`) |
| **Reports** | Submit / resubmit report (`PUT /reports/me`) | `401` | Own placement & not `CLEARED_FOR_DEFENSE` (`BR-11`) | `403` |
| **Reports** | Upload / download report PDF (`POST`/`GET /reports/:id/pdf`) | `401` | Upload (own & unlocked) / Download (own) | Download (assigned student's only) |
| **Reports** | Evaluate & Clear / Request Revision (`POST /reports/:id/evaluate`) | `401` | `403` | Assigned student's report only (`BR-9`) |
| **Advisor Views** | Cohort Dashboard (`GET /advisor/dashboard`) | `401` | `403` | Own assigned cohort aggregates & trends |
| **Advisor Views** | Supervised Students Roster (`GET /advisor/students`, `/:id`) | `401` | `403` | Own assigned students only (paginated & searchable) |

---

### 3.3 Detailed Acts by Actor

#### A. Guest Acts (`ACT-G1` – `ACT-G2`)

##### `ACT-G1`: Register Student Account (`POST /auth/register`)
- **Preconditions:** Email not already registered.
- **Inputs:** `{ fullName: string (2–120), email: string (valid email), password: string (min 8), studentCode?: string, advisorId?: number }`.
- **Logic:**
  1. Normalize `email = email.trim().toLowerCase()`.
  2. Check uniqueness in `users`; if taken, throw `409 Conflict` (`"Email is already registered"`).
  3. Hash password with `bcrypt.hash(password, 10)`.
  4. Resolve supervising advisor: use provided valid `ADVISOR` ID (if offered) or fall back to configured default seeded advisor (`DEFAULT_ADVISOR_EMAIL` or first `ADVISOR` in DB).
  5. Force `role = 'STUDENT'` (never accept `role` from request body).
  6. Persist user and sign JWT (`{ sub: user.id, email: user.email, role: user.role }`, `expiresIn: '1h'`).
- **Outputs:** `201 Created` `{ accessToken, user }` (without `passwordHash`).

##### `ACT-G2`: Login (`POST /auth/login`)
- **Preconditions:** Account exists (seeded Advisor or registered Student).
- **Inputs:** `{ email: string, password: string }`.
- **Logic:**
  1. Look up user by normalized lowercase email.
  2. Compare `password` against `passwordHash` using `bcrypt.compare`.
  3. If user does not exist OR password mismatches, return the exact same **`401 Unauthorized`** (`"Invalid email or password"`) to prevent user enumeration (`US-01`).
  4. Sign and return JWT + public `user` object (including `advisorName` joined from self-relation).
- **Outputs:** `200 OK` `{ accessToken, user }`.

---

#### B. Student Acts (`ACT-S1` – `ACT-S12`)

##### `ACT-S1`: View Session & Profile (`GET /auth/me`)
- **Logic:** Returns authenticated student's profile (`id`, `email`, `fullName`, `studentCode`, `role`, `advisorId`, `advisorName`, `createdAt`).

##### `ACT-S2`: Browse & Filter Own Applications (`GET /applications`)
- **Inputs (Query):** `search`, `status`, `page` (default `1`), `pageSize` (default `10`, max `50`).
- **Logic:**
  1. Scope strictly to `WHERE student_id = req.user.id`.
  2. Compute cohort/student `stats` (`total`, counts per status, `activeCount`) across all of the student's applications (independent of current filter/page).
  3. Apply case-insensitive `search` on `company` OR `position`, plus optional `status` filter.
  4. Order by `applied_at DESC, id DESC` and apply `SKIP / TAKE` pagination.
  5. Include `_count.comments` and `approvedBy.fullName`.
- **Outputs:** `200 OK` `{ items, total, page, pageSize, totalPages, activeCount, stats }`.

##### `ACT-S3`: Create Internship Application (`POST /applications`)
- **Preconditions:** Authenticated as `STUDENT`.
- **Inputs:** `{ company (2–100), position (2–100), appliedAt (YYYY-MM-DD), notes? (<=1000) }`.
- **Business Rules:**
  - `BR-5`: Reject if `appliedAt > today` (`400 "Date applied cannot be in the future"`).
  - `BR-1`: Inside a transaction, count student's applications where `status IN ('APPLIED', 'INTERVIEW', 'OFFER')`. If `>= 5`, throw `400 "You already have 5 active applications"`.
- **Postconditions:** Created with `status = 'APPLIED'`, `approvedById = null`, `cvOriginalName = null`.

##### `ACT-S4`: View Single Application Detail (`GET /applications/:id`)
- **Ownership (`BR-7`):** Query `WHERE id = :id AND student_id = req.user.id`. If absent, return **`404 "Application not found"`** (never `403`).
- **Outputs:** Full application + `comments[]` sorted oldest-first (`createdAt ASC, id ASC`) with `authorName` & `authorRole`.

##### `ACT-S5`: Edit Application / Advance Status (`PATCH /applications/:id`)
- **Preconditions:** Own application (`404` otherwise).
- **Business Rules:**
  - `BR-4`: If `status` is `ACCEPTED` or `REJECTED` → `403 "This application is locked"`.
  - `BR-4` (Approved Offer): If `approvedById !== null`, ONLY `{ status: 'REJECTED' }` (with no metadata edits) is allowed; any other payload → `403 "This application is locked"`.
  - `BR-2`: If `status` changes:
    - `payload.status === 'ACCEPTED'` → `403 "Your advisor must approve this offer first"` (must use `/accept`).
    - Allowed transitions via `PATCH`: `APPLIED -> INTERVIEW`, `INTERVIEW -> OFFER`, or `{APPLIED, INTERVIEW, OFFER} -> REJECTED`.
    - Backward or skipped step (e.g., `APPLIED -> OFFER` or `OFFER -> INTERVIEW`) → `400 "Status can only move forward"`.
  - `BR-5`: If `appliedAt` is updated, reject future dates.

##### `ACT-S6`: Delete Application (`DELETE /applications/:id`)
- **Preconditions:** Own application (`404` otherwise).
- **Business Rules:**
  - `BR-4`: If `status IN ('ACCEPTED', 'REJECTED')` OR `approvedById !== null` → `403 "This application is locked"`.
  - If linked work logs / report exist → `409 Conflict`.
- **Postconditions:** Deletes application + cascaded comments + deletes stored CV file from disk if present. Returns `204 No Content`.

##### `ACT-S7`: Upload / Download CV PDF (`POST /applications/:id/cv`, `GET /applications/:id/cv`)
- **Upload (`POST`):**
  - Ownership (`404`) + Lock check (`BR-4` -> `403`).
  - `BR-6`: Validate size `<= 2 MB` (`400 "File must be 2 MB or smaller"`), MIME/extension AND first 4 bytes `%PDF` (`400 "Only PDF files are allowed"`).
  - Generate UUID storage key, write to private `uploads/cvs/<uuid>.pdf`, update DB, then remove previous CV file if replacing.
- **Download (`GET`):**
  - Ownership (`404` if not owner/assigned advisor, `404` if no CV attached).
  - Stream file via `StreamableFile` with `Content-Type: application/pdf` and safe `Content-Disposition: attachment; filename="..."`.

##### `ACT-S8`: Accept Advisor-Approved Offer (`POST /applications/:id/accept`)
- **Preconditions:** Authenticated as `STUDENT`; owns application (`404`).
- **Business Rules:**
  - If `status !== 'OFFER'` → `400 "Only applications in OFFER status can be accepted"`.
  - `BR-3`: If `approvedById === null` → `403 "Your advisor must approve this offer first"`.
  - `BR-10`: Check if student already has another `ACCEPTED` application → `409 "You have already accepted an internship offer"`.
- **Postconditions:** Sets `status = 'ACCEPTED'`, locking the application record (`BR-4`) and unlocking the post-approval internship supervision phase.

##### `ACT-S9`: Comment on Own Application (`POST /applications/:id/comments`)
- **Preconditions:** Owns application (`404` otherwise). Note: commenting remains allowed even on locked/accepted applications so student and advisor can keep coordinating.
- **Inputs:** `{ body: string (1–500 trimmed) }`.
- **Outputs:** `201 Created` `CommentItem`.

##### `ACT-S10`: Log & Update Weekly Company Work Tasks (`POST /work-logs`, `PATCH /work-logs/:id`)
- **Preconditions:** Student has an active internship placement (`ACCEPTED` or approved `OFFER` per policy).
- **Inputs:** `{ applicationId, weekNumber (>=1), title, description, skills[], activityDate?, hoursWorked (1–80), status?, deliverableUrl? }`.
- **Business Rules:**
  - Verify `applicationId` belongs to student and is in active placement state (`403` otherwise).
  - `BR-12`: Server forces `advisorVerified = false`, `advisorRemark = null`, `verifiedById = null`.
  - On `PATCH /work-logs/:id`: student cannot edit/toggle a work log after `advisorVerified === true` (`403 "Verified work logs cannot be modified"`).

##### `ACT-S11`: Record Supervision Meeting (`POST /meetings`)
- **Preconditions:** Student has an assigned advisor (`advisorId !== null`) and an active placement.
- **Inputs:** `{ applicationId?, meetingNumber (>=1), meetingDate, topic, notes, locationOrLink?, actionItems? }`.
- **Business Rules:**
  - Server binds `studentId = req.user.id`, `advisorId = req.user.advisorId`, `createdById = req.user.id`.
  - `BR-12`: Server ignores any `advisorFeedback` from a student payload (`advisorFeedback = null`) so advisor review status stays genuine.

##### `ACT-S12`: Submit / Resubmit Final Internship Report & PDF (`PUT /reports/me`, `POST /reports/me/pdf`)
- **Preconditions:** Student has an active placement and assigned advisor.
- **Inputs:** `{ applicationId, reportTitle, executiveSummary, totalHoursCompleted, selfChecks? }` + PDF upload (`<= 10 MB` or `<= 2 MB` per `BR-6`).
- **Business Rules:**
  - `BR-11`: If existing report has `defenseStatus === 'CLEARED_FOR_DEFENSE'` → `403 "Report is already cleared for defense and locked"`.
  - Upserts the student's report, transitions `defenseStatus = 'UNDER_REVIEW'`, sets `submittedAt = now()`, clears old `advisorGrade` if resubmitting from `NEEDS_REVISION`.

---

#### C. Advisor Acts (`ACT-A1` – `ACT-A10`)

##### `ACT-A1`: View Cohort Home Dashboard (`GET /advisor/dashboard`)
- **Logic:** Aggregates across all students where `student.advisorId = req.user.id`:
  - Total supervised students, placed students (`ACCEPTED` / approved `OFFER`), at-risk students (`0` applications), pending offer approvals, total logged work tasks, total supervision meetings, submitted reports, cleared-for-defense count.
  - Application counts by status (for Donut chart & segmented bar).
  - Real monthly submission/interview/accepted counts via SQL `DATE_TRUNC('month', applied_at)` (for Trend Line chart).

##### `ACT-A2`: View & Filter Supervised Students' Applications (`GET /applications`)
- **Inputs (Query):** `search` (matches `company`, `position`, OR `student.fullName`), `status`, `studentId`, `page`, `pageSize`.
- **Logic:**
  - Scoped strictly to `WHERE application.student.advisor_id = req.user.id`.
  - If `studentId` is supplied, validates that the student belongs to this advisor (otherwise returns empty list / `404`).
  - Returns paginated `items` + cohort `stats`. (No `allItems` dump!)

##### `ACT-A3`: Inspect Student Application & Download CV (`GET /applications/:id`, `GET /applications/:id/cv`)
- **Ownership (`BR-7`):** Verifies `application.student.advisorId === req.user.id`. Any other advisor's student returns **`404 "Application not found"`**.
- **Restriction:** Advisor cannot call `POST /applications`, `PATCH /applications/:id`, `DELETE /applications/:id`, or `POST /applications/:id/cv` (all return **`403 Forbidden`**).

##### `ACT-A4`: Comment on Assigned Student's Application (`POST /applications/:id/comments`)
- **Logic:** Verifies assigned-student ownership (`404` otherwise), validates 1–500 chars, stores `authorId = req.user.id`, returns `201 Created`.

##### `ACT-A5`: Review Pending Offer Queue & Approve Offer (`GET /applications?status=OFFER&pendingApproval=true`, `POST /applications/:id/approve`)
- **Preconditions:** Authenticated as `ADVISOR`; application belongs to an assigned student (`404`).
- **Business Rules:**
  - If `status !== 'OFFER'` → `400 "Only applications in OFFER status can be approved"`.
  - If `approvedById !== null` → `409 "Offer has already been approved"`.
- **Postconditions:** Sets `approvedById = req.user.id`, `approvedAt = now()`. Unlocks `ACT-S8` (Accept Offer) for the student.

##### `ACT-A6`: Browse & Search Supervised Student Roster (`GET /advisor/students`)
- **Inputs (Query):** `search` (name, email, studentCode, company), `stage` (`ALL`, `PLACED`, `PENDING_APPROVAL`, `CLEARED_DEFENSE`, `AT_RISK`), `page`, `pageSize`.
- **Logic:** Designed specifically to scale to **100+ students** via server-side pagination, filtering, and aggregated subqueries returning:
  - Student identity (`id`, `fullName`, `email`, `studentCode`)
  - Active placement summary (`company`, `position`, `status`, `approvedById`)
  - Application counts (`totalApplications`, `activeApplications`, `hasPendingOffer`, `highestStatus`)
  - Task metrics (`workLogsCount`, `verifiedTasksCount`, `totalLoggedHours`)
  - Meeting metrics (`meetingsCount`, `completedMeetingsCount`)
  - Defense status (`defenseStatus`, `defenseDate`)
  - Plus lightweight `GET /advisor/students/options?q=...` for the searchable Student Combobox!

##### `ACT-A7`: Inspect Single Supervised Student Workspace (`GET /advisor/students/:id`)
- **Ownership (`BR-7`):** Verifies `student.advisorId === req.user.id`, else `404 "Student not found"`.
- **Outputs:** Full supervision bundle for the 4 detail tabs: `student`, `applications[]`, `workLogs[]`, `meetings[]`, `report`.

##### `ACT-A8`: Verify Student Weekly Company Tasks (`PATCH /work-logs/:id/verify`)
- **Preconditions:** Authenticated as `ADVISOR`; `workLog.student.advisorId === req.user.id` (`404`).
- **Inputs:** `{ advisorVerified: boolean, advisorRemark?: string }`.
- **Logic:** Sets `advisorVerified`, `advisorRemark`, `verifiedById = req.user.id`, `verifiedAt = now()`. When `advisorVerified === true`, marks task `status = 'COMPLETED'`.

##### `ACT-A9`: Log Supervision Meeting & Record Feedback (`POST /meetings`, `PATCH /meetings/:id/feedback`)
- **Create (`POST /meetings`):** Verifies target `studentId` is assigned to advisor (`404`), creates meeting with `advisorId = req.user.id`, `createdById = req.user.id`, optional `advisorFeedback`, and status (`COMPLETED` or `SCHEDULED`).
- **Feedback (`PATCH /meetings/:id/feedback`):** Verifies `meeting.advisorId === req.user.id` (`404`), updates `advisorFeedback` and optionally transitions `status` to `COMPLETED`.

##### `ACT-A10`: Evaluate Final Report & Clear for Defense (`POST /reports/:id/evaluate`)
- **Preconditions:** Authenticated as `ADVISOR`; `report.advisorId === req.user.id` (`404`).
- **Inputs:**
  ```json
  {
    "decision": "CLEAR_DEFENSE | REQUEST_REVISION",
    "grade": "EXCELLENT | PASS | REVISION_NEEDED",
    "comments": "string (required, 1–2000 chars)",
    "defenseDate": "YYYY-MM-DD (required if CLEAR_DEFENSE)",
    "juryRoom": "string (required if CLEAR_DEFENSE)",
    "juryCommittee": "string (optional)",
    "schoolRequirementChecks": {
      "minHoursMet": true,
      "companyEvalSigned": true,
      "meetingsCompleted": true,
      "reportFormatted": true
    }
  }
  ```
- **Business Rules (`BR-8`, `BR-9`):**
  - If `decision === 'CLEAR_DEFENSE'`:
    - Validate that all 4 `schoolRequirementChecks` are `true` (or enforce that at least 1 `COMPLETED` supervision meeting and 1+ work log exist; otherwise return `400 "All school defense requirements must be verified before clearing"`).
    - Require `defenseDate` and `juryRoom`.
    - Set `defenseStatus = 'CLEARED_FOR_DEFENSE'`, `advisorGrade = grade` (`EXCELLENT` or `PASS`), `reviewedAt = now()`.
  - If `decision === 'REQUEST_REVISION'`:
    - Set `defenseStatus = 'NEEDS_REVISION'`, `advisorGrade = 'REVISION_NEEDED'`, clear `defenseDate`, `juryRoom`, `juryCommittee`, set `reviewedAt = now()`.

---

## 4. Business Rules, State Machines & Core Flow Logic

### 4.1 Complete Business Rules Catalog

| ID | Rule | Enforced On | HTTP Error |
| --- | --- | --- | --- |
| **BR-1** | Max **5 active applications** (`APPLIED`, `INTERVIEW`, `OFFER`) per student | `POST /applications` | `400 "You already have 5 active applications"` |
| **BR-2** | Status moves strictly 1 step forward (`APPLIED → INTERVIEW → OFFER`) or to `REJECTED`; `ACCEPTED` only via `/accept` | `PATCH /applications/:id` | `400 "Status can only move forward"` / `403` |
| **BR-3** | `OFFER → ACCEPTED` requires prior advisor approval (`approvedById != null`) | `POST /applications/:id/accept` | `403 "Your advisor must approve this offer first"` |
| **BR-4** | `ACCEPTED` and `REJECTED` records are fully locked; an approved `OFFER` can only be accepted or rejected | `PATCH`, `DELETE`, `POST /cv` | `403 "This application is locked"` |
| **BR-5** | `appliedAt` cannot be in the future (compared as `DATE` in server/school timezone) | `POST`, `PATCH /applications` | `400 "Date applied cannot be in the future"` |
| **BR-6** | Uploaded PDFs must be valid PDF (magic bytes `%PDF-`) and within size cap (`<= 2 MB` CV; `<= 2 MB` or `10 MB` report) | `POST /cv`, `POST /reports/me/pdf` | `400 "Only PDF files are allowed"` / `"File must be 2 MB or smaller"` |
| **BR-7** | Strict IDOR protection: users only read/act on own (Student) or assigned students' (Advisor) records | All `:id` endpoints | `404 "<Resource> not found"` |
| **BR-8** | Active interns log weekly company tasks and complete at least `1` advisor supervision meeting before clearance | `POST /work-logs`, `POST /meetings`, `POST /reports/:id/evaluate` | `400` if requirements unmet on clearance |
| **BR-9** | Final report + school checklist require advisor sign-off before defense clearance | `POST /reports/:id/evaluate` | Remains `UNDER_REVIEW` / `NEEDS_REVISION` |
| **BR-10** *(New)* | A student can have **at most 1 `ACCEPTED` application** at a time (backed by PostgreSQL partial unique index) | `POST /applications/:id/accept` | `409 "You have already accepted an internship offer"` |
| **BR-11** *(New)* | A report with `defenseStatus = CLEARED_FOR_DEFENSE` is locked against student overwrite/resubmission | `PUT /reports/me`, `POST /reports/me/pdf` | `403 "Report is already cleared for defense"` |
| **BR-12** *(New)* | Advisor-only review fields (`advisorVerified`, `advisorRemark`, `advisorFeedback`, `advisorGrade`) cannot be written by `STUDENT` DTOs | `POST/PATCH /work-logs`, `POST /meetings`, `PUT /reports/me` | Rejected/stripped by `ValidationPipe` (`400`) |

---

### 4.2 State Machine 1: Application Status Workflow

```mermaid
stateDiagram-v2
    direction LR
    [*] --> APPLIED : Student creates (BR-1 max 5 active)
    APPLIED --> INTERVIEW : Student PATCH
    INTERVIEW --> OFFER : Student PATCH
    OFFER --> OFFER : Advisor POST /approve (sets approvedById & approvedAt)
    OFFER --> ACCEPTED : Student POST /accept (BR-3 approved & BR-10 unique)
    APPLIED --> REJECTED : Student PATCH
    INTERVIEW --> REJECTED : Student PATCH
    OFFER --> REJECTED : Student PATCH (allowed even if approved)
    ACCEPTED --> [*] : Final & Locked (BR-4)
    REJECTED --> [*] : Final & Locked (BR-4)
```

#### Explicit Status Transition Table (`PATCH /applications/:id` & Action Endpoints)

| Current Status | `approvedById` | Allowed Next States | Allowed Metadata Edits? | Allowed Delete? |
| --- | --- | --- | --- | --- |
| `APPLIED` | `null` | `INTERVIEW`, `REJECTED` | Yes (`company`, `position`, `appliedAt`, `notes`, CV) | Yes |
| `INTERVIEW` | `null` | `OFFER`, `REJECTED` | Yes | Yes |
| `OFFER` | `null` | `REJECTED` (+ Advisor can `/approve`) | Yes | Yes |
| `OFFER` | `not null` | `ACCEPTED` (via `/accept`), `REJECTED` (via `PATCH` status-only) | **No** (`403` locked) | **No** (`403` locked) |
| `ACCEPTED` | `not null` | *None* | **No** (`403` locked) | **No** (`403` locked) |
| `REJECTED` | `null` or `not null` | *None* | **No** (`403` locked) | **No** (`403` locked) |

---

### 4.3 State Machine 2: Final Report & Defense Clearance Workflow

```mermaid
stateDiagram-v2
    direction LR
    [*] --> NOT_SUBMITTED : Placement active
    NOT_SUBMITTED --> UNDER_REVIEW : Student submits report & PDF
    UNDER_REVIEW --> NEEDS_REVISION : Advisor requests revision
    NEEDS_REVISION --> UNDER_REVIEW : Student updates & resubmits report
    UNDER_REVIEW --> CLEARED_FOR_DEFENSE : Advisor verifies 4 checks & clears
    CLEARED_FOR_DEFENSE --> [*] : Locked for ITC Jury Defense (BR-11)
```

---

### 4.4 Core End-to-End Flow Diagrams

#### Flow 1: Authentication & Route Guard Flow

```mermaid
sequenceDiagram
    actor User
    participant Vue as Vue 3 SPA
    participant Guard as Router Guard / auth.ts
    participant API as NestJS AuthController
    participant DB as PostgreSQL

    User->>Vue: Submit email & password on /login
    Vue->>API: POST /auth/login
    API->>DB: SELECT user WHERE lower(email) = ?
    DB-->>API: User record (with passwordHash)
    API->>API: bcrypt.compare(password, passwordHash)
    alt Invalid email or password
        API-->>Vue: 401 "Invalid email or password"
        Vue-->>User: Display inline error
    else Valid credentials
        API->>API: Sign JWT (sub, email, role, exp=1h)
        API-->>Vue: 200 { accessToken, user }
        Vue->>Guard: Store token & user, reset previous user stores
        Guard-->>User: Redirect (/applications or /advisor/home)
    end
```

#### Flow 2: Offer Approval & Acceptance Gate (`BR-3`, `BR-4`, `BR-10`)

```mermaid
sequenceDiagram
    actor Student
    actor Advisor
    participant API as NestJS ApplicationsService
    participant DB as PostgreSQL

    Student->>API: PATCH /applications/11 { status: "OFFER" }
    API->>DB: Verify ownership & current status == INTERVIEW
    DB-->>API: Updated (status=OFFER, approvedById=null)
    API-->>Student: 200 Application

    Note over Student,API: Student tries accepting early
    Student->>API: POST /applications/11/accept
    API-->>Student: 403 "Your advisor must approve this offer first"

    Advisor->>API: POST /applications/11/approve
    API->>DB: Verify student.advisorId == advisor.id & status == OFFER & approvedById IS NULL
    API->>DB: UPDATE approved_by_id = advisor.id, approved_at = NOW()
    API-->>Advisor: 200 Application (Approved)

    Student->>API: POST /applications/11/accept
    API->>DB: BEGIN TX -> Check no existing ACCEPTED app for student (BR-10)
    API->>DB: UPDATE status = 'ACCEPTED' -> COMMIT
    API-->>Student: 200 Application (Locked, Placement Active)
```

#### Flow 3: Post-Approval Supervision to Defense Clearance (`BR-8`, `BR-9`, `BR-11`)

```mermaid
sequenceDiagram
    actor Student
    actor Advisor
    participant API as NestJS Supervision & Reports API
    participant DB as PostgreSQL
    participant FS as Private File Storage

    Student->>API: POST /work-logs (Week 1..N tasks & hours)
    API->>DB: Verify active placement, force advisorVerified=false
    DB-->>API: Saved work log

    Advisor->>API: PATCH /work-logs/:id/verify { advisorVerified: true, advisorRemark }
    API->>DB: Verify assigned student, set verifiedById & verifiedAt

    Student->>API: POST /meetings (or Advisor logs meeting)
    API->>DB: Insert supervision_meetings row (tracks 1+ rule)
    Advisor->>API: PATCH /meetings/:id/feedback { advisorFeedback, status: "COMPLETED" }
    API->>DB: Save official advisor feedback

    Student->>API: PUT /reports/me + POST /reports/me/pdf (PDF <= 2MB)
    API->>FS: Validate %PDF magic bytes & write uploads/reports/<uuid>.pdf
    API->>DB: Upsert report (defenseStatus = UNDER_REVIEW)

    Advisor->>API: POST /reports/:id/evaluate { decision: CLEAR_DEFENSE, grade, defenseDate, juryRoom, checks }
    API->>DB: Verify all 4 checks + 1+ completed meeting -> Set CLEARED_FOR_DEFENSE
    API-->>Advisor: 200 Cleared Report
    Student->>API: GET /reports/me
    API-->>Student: 200 Report (Defense Slip ready to print)
```

#### Flow 4: Centralized IDOR Ownership Verification Logic

```mermaid
flowchart TD
    REQ["Incoming Request with :id and JWT req.user"] --> ROLE{"Role allowed for action?"}
    ROLE -->|"No"| E403["403 Forbidden"]
    ROLE -->|"Yes"| FETCH["Query record by id including owner student.advisorId"]
    FETCH --> EXISTS{"Record exists?"}
    EXISTS -->|"No"| E404["404 Resource not found"]
    EXISTS -->|"Yes"| CHECK_USER{"Is STUDENT?"}
    CHECK_USER -->|"Yes"| OWN{"record.studentId === req.user.id?"}
    OWN -->|"No"| E404
    OWN -->|"Yes"| RULES["Run Domain Business Rules (BR-1..BR-12)"]
    CHECK_USER -->|"No (ADVISOR)"| ADV{"record.student.advisorId === req.user.id?"}
    ADV -->|"No"| E404
    ADV -->|"Yes"| RULES
    RULES --> OK["Execute Mutation / Return Serialized DTO"]
```

---

## 5. REST API Contract Blueprint

All routes sit under `/api` (optional global prefix) and require `Authorization: Bearer <token>` except `POST /auth/register`, `POST /auth/login`, and (optionally) `GET /auth/advisors`.

### 5.1 Auth & Users Module

| Method | Endpoint | Roles | Purpose | Status Codes |
| --- | --- | --- | --- | --- |
| `POST` | `/auth/register` | Public | Create `STUDENT` account & return JWT | `201`, `400`, `409` |
| `POST` | `/auth/login` | Public | Authenticate user & return JWT | `200`, `400`, `401` |
| `GET` | `/auth/me` | Student, Advisor | Get authenticated user + advisor info | `200`, `401` |
| `GET` | `/auth/advisors` *(Optional)* | Public | Minimal list `{ id, fullName }` for advisor selection on register | `200` |

### 5.2 Applications & Comments Modules

| Method | Endpoint | Roles | Purpose | Status Codes |
| --- | --- | --- | --- | --- |
| `GET` | `/applications` | Student, Advisor | Paginated list (`search`, `status`, `studentId`, `pendingApproval`, `page`, `pageSize`) + `stats` | `200`, `401` |
| `GET` | `/applications/:id` | Student, Advisor | Single application + oldest-first `comments[]` | `200`, `401`, `404` |
| `POST` | `/applications` | Student | Create application (`BR-1`, `BR-5`) | `201`, `400`, `401`, `403` |
| `PATCH` | `/applications/:id` | Student | Update fields or move status forward / to Rejected (`BR-2`, `BR-4`) | `200`, `400`, `401`, `403`, `404` |
| `DELETE` | `/applications/:id` | Student | Delete unlocked application + cascade comments (`BR-4`) | `204`, `401`, `403`, `404`, `409` |
| `POST` | `/applications/:id/cv` | Student | Multipart PDF upload (`file` field, `<= 2 MB`, `%PDF` verified) | `201`, `400`, `401`, `403`, `404` |
| `GET` | `/applications/:id/cv` | Student, Advisor | Stream stored CV PDF download | `200`, `401`, `404` |
| `POST` | `/applications/:id/approve` | Advisor | Approve student's `OFFER` (`BR-3`) | `200`, `400`, `401`, `403`, `404`, `409` |
| `POST` | `/applications/:id/accept` | Student | Accept advisor-approved `OFFER` (`BR-3`, `BR-10`) | `200`, `400`, `401`, `403`, `404`, `409` |
| `POST` | `/applications/:id/comments` | Student, Advisor | Add comment (1–500 chars) | `201`, `400`, `401`, `404` |

### 5.3 Post-Approval Supervision & Defense Modules

| Method | Endpoint | Roles | Purpose | Status Codes |
| --- | --- | --- | --- | --- |
| `GET` | `/work-logs` | Student, Advisor | List work logs (own or assigned student via `?studentId=`) | `200`, `401`, `404` |
| `POST` | `/work-logs` | Student | Create weekly task log | `201`, `400`, `401`, `403` |
| `PATCH` | `/work-logs/:id` | Student | Update unverified task details or status | `200`, `400`, `401`, `403`, `404` |
| `PATCH` | `/work-logs/:id/verify` | Advisor | Mark task verified & save `advisorRemark` | `200`, `400`, `401`, `403`, `404` |
| `GET` | `/meetings` | Student, Advisor | List supervision meetings (`?studentId=`) | `200`, `401`, `404` |
| `POST` | `/meetings` | Student, Advisor | Log supervision meeting | `201`, `400`, `401`, `403`, `404` |
| `PATCH` | `/meetings/:id/feedback` | Advisor | Add/update advisor feedback & mark `COMPLETED` | `200`, `400`, `401`, `403`, `404` |
| `GET` | `/reports/me` | Student | Get student's own final report + computed readiness summary | `200`, `401` |
| `PUT` | `/reports/me` | Student | Submit or resubmit final report metadata (`BR-11`) | `200`, `400`, `401`, `403` |
| `POST` | `/reports/me/pdf` | Student | Upload/replace final report PDF (`BR-6`, `BR-11`) | `201`, `400`, `401`, `403` |
| `GET` | `/reports` | Advisor | List assigned students' reports (filterable by `defenseStatus`, `search`, paginated) | `200`, `401`, `403` |
| `GET` | `/reports/:id/pdf` | Student, Advisor | Download stored final report PDF | `200`, `401`, `404` |
| `POST` | `/reports/:id/evaluate` | Advisor | Clear for defense or request revision (`BR-8`, `BR-9`) | `200`, `400`, `401`, `403`, `404` |

### 5.4 Advisor Cohort, Dashboard & Notifications Module

| Method | Endpoint | Roles | Purpose | Status Codes |
| --- | --- | --- | --- | --- |
| `GET` | `/advisor/dashboard` | Advisor | Cohort KPIs, status distribution, real monthly trend time-series | `200`, `401`, `403` |
| `GET` | `/advisor/students` | Advisor | Paginated & searchable supervised student roster (`search`, `stage`, `page`, `pageSize`) | `200`, `401`, `403` |
| `GET` | `/advisor/students/options` | Advisor | Lightweight searchable student options (`?q=&limit=20`) for dropdown comboboxes | `200`, `401`, `403` |
| `GET` | `/advisor/students/:id` | Advisor | Full student supervision detail (applications, work logs, meetings, report) | `200`, `401`, `403`, `404` |
| `GET` | `/notifications` | Student, Advisor | Lightweight header bell notifications (pending offers, reports under review, revisions, clearance) | `200`, `401` |

### 5.5 Consistent Error Envelope

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "Date applied cannot be in the future",
  "fieldErrors": {
    "appliedAt": "Date applied cannot be in the future"
  },
  "timestamp": "2026-12-05T16:30:00.000Z",
  "path": "/applications"
}
```

---

## 6. Frontend Flow Audit: Feedback & Recommended Improvements

A full inspection of `frontend/src/` (`api/`, `stores/`, `composables/`, `router/`, `components/`, and all 15 views) shows a very clean UI structure, strong visual consistency, and clear separation between Student and Advisor workspaces. However, before wiring it to a real NestJS + PostgreSQL backend, several architectural, security, data-consistency, and scalability issues should be addressed.

### 6.1 Priority 1 — Critical Backend Integration Blockers

1. **`internship.ts` bypasses `src/api/` and uses synchronous `localStorage` directly**
   - **Where:** `frontend/src/stores/internship.ts` (all 512 lines).
   - **Issue:** Unlike `applications.ts` (which cleanly calls `applicationsApi`), `internship.ts` reads/writes `localStorage` directly with synchronous actions, no `loading` / `saving` / `error` state, and no API client modules.
   - **Session Leak Risk:** `auth.ts` (`clearSession()` / `setSession()`) calls `useApplicationsStore().resetState()`, but **never resets `useInternshipStore()`**. With a real backend, logging out as Student A and logging in as Student B or Advisor would briefly expose cached in-memory records from the previous session.
   - **Fix:** Create `src/api/workLogs.api.ts`, `src/api/meetings.api.ts`, and `src/api/reports.api.ts`, convert `internship.ts` actions to `async` with `loading`/`error` handling, and add `internshipStore.resetState()` called from `auth.ts`.

2. **`allItems` Anti-Pattern in `GET /applications` Defeats Pagination**
   - **Where:** `src/api/applications.api.ts` (lines 141–156), `src/stores/applications.ts` (line 29), and views reading `store.allItems` (`AppHeader.vue`, `AdvisorStudentsView.vue`, `OfferApprovalsView.vue`, `ApplicationListView.vue`, `AdvisorReportView.vue`, `ProfileView.vue`).
   - **Issue:** Every call to `list()` currently returns BOTH the 10 paginated `items` AND every single application (`allItems`). With 100+ students (500+ applications), every search/page click downloads the entire database table.
   - **Fix:** Remove `allItems` from `GET /applications`. Use dedicated backend endpoints:
     - `GET /notifications` for `AppHeader.vue` bell badge.
     - `GET /applications?status=OFFER&pendingApproval=true` for `OfferApprovalsView.vue`.
     - `GET /advisor/students` & `GET /advisor/students/:id` for `AdvisorStudentsView.vue`.
     - `GET /reports/me` or a lightweight `activePlacement` field on `/auth/me` for `ApplicationListView.vue` & `ProfileView.vue`.

3. **Final Report PDF Upload Is Currently Filename-Only**
   - **Where:** `src/views/student/StudentReportView.vue` (lines 241–260).
   - **Issue:** `handlePdfFileChange` validates the file size/extension in the browser, but only stores `file.name` as a string (`reportForm.value.reportPdfName`) and discards the actual `File` object.
   - **Fix:** Retain `selectedReportFile = ref<File | null>(null)` just like `ApplicationFormView.vue` does for CVs, upload via `POST /reports/me/pdf` (`FormData`), and wire a real download action (`GET /reports/:id/pdf`) for both Student and Advisor.

4. **Missing Global `401` Session-Expiry Interceptor in `src/api/client.ts`**
   - **Where:** `src/api/client.ts` & `src/router/index.ts`.
   - **Issue:** Because JWT tokens expire after 1 hour (`PROPOSAL.md` Section 7), once a token expires mid-session, API requests will return `401`. Currently `client.ts` only has `withMockDelay` and no central HTTP wrapper.
   - **Fix:** When introducing `fetch` / `axios` in `src/api/client.ts`, add a single response handler: on `401` (except `/auth/login`), clear session via `auth.clearSession()` and redirect to `/login?redirect=<currentPath>` with a readable `"Session expired. Please log in again."` message.

---

### 6.2 Priority 2 — Business Logic & Data Integrity Gaps

5. **Students Can Currently Accept Multiple Offers Simultaneously**
   - **Where:** `src/api/applications.api.ts` (`acceptOffer`, lines 355–373).
   - **Issue:** If an advisor approves two offers for the same student, nothing stops the student from accepting both. Downstream views (`ApplicationListView.vue`, `StudentReportView.vue`, `AdvisorStudentsView.vue`) all call `.find(a => a.status === 'ACCEPTED')`, silently ignoring the second placement.
   - **Fix:** Enforce **`BR-10`** in NestJS (`409 Conflict` if another `ACCEPTED` application already exists) + PostgreSQL partial unique index. In the frontend, hide/disable `Accept` on other offers once one offer is already `ACCEPTED`.

6. **Report Resubmission Can Overwrite an Already Cleared Defense Report**
   - **Where:** `src/stores/internship.ts` (`submitReport`, lines 409–443) and `StudentReportView.vue`.
   - **Issue:** Calling `submitReport` resets `defenseStatus` back to `UNDER_REVIEW` and wipes `defenseDate`, `advisorGrade`, `juryRoom`, and `juryCommittee` even if the student was already `CLEARED_FOR_DEFENSE`.
   - **Fix:** Enforce **`BR-11`** on backend (`403`) and lock/disable the submission form in `StudentReportView.vue` when `myReport?.defenseStatus === 'CLEARED_FOR_DEFENSE'`.

7. **Student-Logged Meetings Inject Fake `advisorFeedback` & Self-Mark `COMPLETED`**
   - **Where:** `StudentReportView.vue` (lines 222–232) and `ApplicationDetailView.vue` (lines 273–285).
   - **Issue:** Submitting a meeting as a student writes `advisorFeedback: 'Meeting recorded by student. Pending advisor review remarks.'` and allows `status: 'COMPLETED'`. Any UI check testing `Boolean(meeting.advisorFeedback)` mistakenly treats it as already reviewed by the advisor.
   - **Fix:** Leave `advisorFeedback` as `null` on student creation, enforce **`BR-12`** on backend DTOs, and distinguish between `"Logged by Student (Pending Advisor Confirmation)"` and `"Verified / Completed by Advisor"`.

8. **Post-Approval Workspace Unlocks Before Offer Acceptance (`OFFER` approved vs `ACCEPTED`)**
   - **Where:** `ApplicationDetailView.vue` (line 76), `AdvisorListView.vue` (line 443), `StudentReportView.vue` (line 88).
   - **Issue:** A student with an approved `OFFER` who hasn't clicked `Accept` yet can log company work logs and meetings, and then later click `Reject` on that offer — creating orphaned tasks linked to a `REJECTED` application.
   - **Recommendation:** Require `status === 'ACCEPTED'` to unlock weekly company tasks, meetings, and final report submission, OR lock `REJECTED` once work logs exist. Keeping `ACCEPTED` as the clean start gate makes the 5-stage lifecycle unambiguous.

9. **Inconsistent Total Internship Hours Across Views**
   - **Where:** `StudentReportView.vue` (default `totalHours = 480`), `internship.ts` (`totalHoursCompleted: 360` vs work logs summing to `160h`), and `AdvisorStudentsView.vue` (sums `workLogs` hours = `160h`).
   - **Issue:** Advisor Student table displays `160h`, while the Final Report displays `360h` for the same student.
   - **Fix:** Compute `totalLoggedHours` on the backend via SQL `SUM(hours_worked)` from `internship_work_logs`, display both **Logged Task Hours** and **Declared Total Hours** clearly (or auto-fill/validate report hours against logged hours).

10. **Hardcoded Fallback IDs & Student Code Logic**
    - **Where:**
      - `src/stores/internship.ts` lines 300, 356, 404–407 (`auth.user?.id ?? 2`, `advisorId ?? 1`, `'Mr. CHUN Thavorac'`).
      - `src/views/advisor/AdvisorReportView.vue` line 41 (`const selectedStudentId = ref<number>(2)`).
      - `src/views/ProfileView.vue` line 17 (`if (auth.user.email.includes('brusmuny')) return 'e20230959'`).
    - **Fix:** Remove numeric ID fallbacks (guard on `if (!auth.user)`), initialize `selectedStudentId = ref<number | null>(null)`, and store `studentCode` on the `users` table in PostgreSQL.

11. **Two-Step Create + CV Upload Partial Failure Risk**
    - **Where:** `src/stores/applications.ts` (`createApplication`, lines 131–149).
    - **Issue:** `createApplication` sends `POST /applications` followed by `POST /applications/:id/cv`. If the application is created (`201`) and the CV upload fails (network blip or server error), clicking Submit again creates a **duplicate application**!
    - **Fix:** Either catch CV upload failure and redirect to `/applications/:id/edit` with a warning (`"Application saved, but CV upload failed — retry attaching your CV"`), or support optional multipart upload cleanly.

12. **Task Verification Logic Treats Any Remark as Verified**
    - **Where:** `AdvisorStudentsView.vue` (line 132), `AdvisorReportView.vue` (line 93), and `StudentReportView.vue` (line 109).
    - **Issue:** Verified counts check `w.advisorVerified || Boolean(w.advisorRemark)`. If an advisor leaves a critical remark with `advisorVerified = false` (requesting better detail before sign-off), the UI still counts that task as verified.
    - **Fix:** Rely strictly on `Boolean(w.advisorVerified)` as the source of truth, keeping `advisorRemark` purely for notes.

---

### 6.3 Priority 3 — Scalability (100+ Students) & UX Polish

13. **Student Filter Chip Rows Break at 100+ Students**
    - **Where:** `AdvisorListView.vue` (lines 205–236) and `AdvisorReportView.vue` (lines 303–320).
    - **Fix:** Replace horizontal chip rows with a reusable **`StudentSelectCombobox.vue`** (backed by `GET /advisor/students/options?q=...`), pinning students with pending offers / reports under review to the top. On `AdvisorReportView.vue`, pair it with a defense status filter (`All` / `Under Review` / `Needs Revision` / `Cleared`) and `← Prev` / `Next →` navigation buttons. Also remove the redundant `All statuses` `<select>` in `AdvisorListView.vue` since the status tabs already control `store.statusFilter`.

14. **Un-debounced Search Triggers Excessive API Requests & Race Conditions**
    - **Where:** `src/composables/useApplicationList.ts` (lines 23–29).
    - **Issue:** Watching `store.search` directly fires a network request on every single character typed, with no cancellation of older in-flight requests.
    - **Fix:** Debounce `search` by `300ms` (while keeping `statusFilter` and `selectedStudentId` immediate) and pass an `AbortController` signal to `fetchList()` so stale responses never overwrite newer ones.

15. **Hardcoded Trend Chart Series & Navigation Inconsistency on Advisor Home**
    - **Where:** `src/views/advisor/AdvisorDashboardView.vue` (lines 94–117 and line 172).
    - **Issue:** Monthly chart points `[1, 3, 5, 8, 12, totalSubmissions]` are static mock arrays; also clicking a student row in the Home page's "Supervised Students Roster" navigates directly to `/advisor/reports?studentId=...` instead of `/advisor/students/:id`.
    - **Fix:** Populate chart series from `GET /advisor/dashboard` real PostgreSQL monthly aggregations, and route student roster clicks consistently to `/advisor/students/:id`.

16. **Non-Interactive Vetting Checklist on Offer Approvals Queue**
    - **Where:** `src/views/advisor/OfferApprovalsView.vue` (lines 155–166).
    - **Issue:** The 3 faculty vetting checkboxes are hardcoded `checked disabled`, so advisors click Approve without actively confirming them.
    - **Fix:** Make them interactive per offer card (require checking before enabling `Approve Offer for Placement`), or display them as informational guidelines rather than disabled inputs.

17. **Registration UX, Multi-Advisor Assignment & Profile Mock CV**
    - **Where:** `src/views/auth/RegisterView.vue`, `src/api/auth.api.ts`, and `src/views/ProfileView.vue` (line 169).
    - **Issue:** Registration has no "Confirm Password" field and silently assigns the first advisor in the DB; `ProfileView.vue` displays a synthetic CV badge (`ITC-I4-CV-<Name>.pdf (Ready)`) rather than reflecting actual uploaded CVs.
    - **Fix:** Add `confirmPassword` validation in `RegisterView.vue`, optionally expose `GET /auth/advisors` for advisor selection, and display actual attached CV counts/files from the backend on `ProfileView.vue`.

18. **Date-Only (`YYYY-MM-DD`) Timezone Consistency (`BR-5`)**
    - **Where:** `ApplicationFormView.vue` vs NestJS backend validation.
    - **Issue:** Comparing `new Date('2026-12-05')` (UTC midnight) against local time in Cambodia (`UTC+7`) can cause off-by-one `"Date applied cannot be in the future"` false positives around midnight.
    - **Fix:** Store `applied_at`, `activity_date`, `meeting_date`, and `defense_date` as PostgreSQL `@db.Date` columns and compare date strings using explicit school timezone (`Asia/Phnom_Penh`) on the backend.

---

## 7. Recommended Implementation Order (M2 to M5 Roadmap)

Aligning directly with `MILESTONES.md`, here is the cleanest low-risk build sequence once you are ready to start coding the NestJS backend:

1. **Phase 1 — M2 (Backend API Skeleton & In-Memory Validation):**
   - Initialize `backend/` with NestJS 12, global `ValidationPipe`, `HttpExceptionFilter`, and CORS.
   - Build `applications` and `comments` modules with DTOs (`class-validator`), business rules (`BR-1`–`BR-5`, `BR-10`), and `docs/API.md` + `requests.http`.
2. **Phase 2 — M3 (PostgreSQL 18 + Prisma + Full-Stack Integration):**
   - Implement `prisma/schema.prisma` from Section 2, run initial migration + partial unique index (`BR-10`), and build idempotent `prisma/seed.ts`.
   - Implement `work-logs`, `meetings`, `reports`, and `advisor` modules.
   - Replace mock APIs in `frontend/src/api/`, refactor `internship.ts` to async API calls, add `useApplicationList.ts` debounce, and remove `allItems`.
3. **Phase 3 — M4 (Auth, RBAC, IDOR Protection & File Uploads):**
   - Implement `auth` module (`bcrypt`, JWT `1h`, `JwtAuthGuard`, `RolesGuard`, centralized ownership checks returning `404` for IDOR).
   - Implement Multer + `%PDF-` magic-byte file upload/download for CVs (`POST/GET /applications/:id/cv`) and Final Reports (`POST/GET /reports/me/pdf`, `GET /reports/:id/pdf`).
   - Add frontend `401` interceptor and Jest + Supertest e2e tests covering core flows, `401`/`403`, and IDOR `404`.
4. **Phase 4 — M5 (Production Hardening & Scale UX):**
   - Upgrade student selectors to `StudentSelectCombobox` for 100+ students, connect real trend chart aggregates, add `Dockerfile` + `docker-compose.yml` + GitHub Actions CI.
