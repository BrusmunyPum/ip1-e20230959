# API Contract (M2)

Base URL `http://localhost:3000`. JSON in, JSON out. Data is kept **in memory** by the services and resets when the server restarts (PostgreSQL + Prisma arrive in M3). ERD: `docs/diagrams/er-diagram.png`. Planned later endpoints are in `docs/BACKEND_DESIGN.md`.

**Who is calling (M2 only):** login and JWT arrive in M3. Until then protected endpoints read an `X-User-Id: <id>` header. Missing or unknown id gives `401`. Seeded people (password `password123`, hashed with bcrypt; login arrives in M3):

| id | Person | Role | Advisor |
| -- | ------ | ---- | ------- |
| 1 | Mr. CHUN Thavorac | ADVISOR | - |
| 2 | PUM Brusmuny | STUDENT | 1 |
| 3 | SOK Dara | STUDENT | 1 |
| 4 | Ms. Other Advisor | ADVISOR | - |
| 5 | CHAN Vannak | STUDENT | 4 |

## Users (CRUD)

| Method | Path | Who can call | Request body | Success | Errors |
| ------ | ---- | ------------ | ------------ | ------- | ------ |
| POST | /users | anyone (registration; always creates a STUDENT) | `{ fullName, email, password }` | 201 User | 400, 409 |
| GET | /users | student (self), advisor (own students) | - | 200 User[] | 401 |
| GET | /users/:id | self, or the student's advisor | - | 200 User | 400, 401, 404 |
| PATCH | /users/:id | self | `{ fullName?, password? }` | 200 User | 400, 401, 403, 404 |
| DELETE | /users/:id | self (also removes their applications and comments) | - | 204 | 400, 401, 403, 404 |

`User` = `{ id, email, fullName, role, advisorId, createdAt }`. `passwordHash` is never returned. User, Application and Comment ids are numbers that start from the seed data.

## Applications (CRUD + offer gate)

| Method | Path | Who can call | Request body | Success | Errors |
| ------ | ---- | ------------ | ------------ | ------- | ------ |
| GET | /applications?search&status&studentId&pendingApproval&page&pageSize | student (own), advisor (assigned students') | - | 200 `{items, total, page, pageSize, totalPages, activeCount, stats, assignedStudents?}` | 400, 401 |
| GET | /applications/:id | student (own), advisor (assigned) | - | 200 Application + `comments[]` | 400, 401, 404 |
| POST | /applications | student | `{ company, position, appliedAt, notes? }` | 201 Application | 400, 401, 403 |
| PATCH | /applications/:id | student (owner) | `{ company?, position?, appliedAt?, notes?, status? }` | 200 Application | 400, 401, 403, 404 |
| DELETE | /applications/:id | student (owner) | - | 204 | 400, 401, 403, 404 |
| POST | /applications/:id/approve | advisor (assigned) | - | 200 Application | 400, 401, 403, 404, 409 |
| POST | /applications/:id/accept | student (owner) | - | 200 Application | 400, 401, 403, 404, 409 |

List notes: empty `search`, `status`, `studentId` mean "no filter"; `pageSize` max 50 (default 10); a page past the end returns the last page; `assignedStudents` is only sent to advisors; each item has `commentsCount`.

## Comments (CRUD)

| Method | Path | Who can call | Request body | Success | Errors |
| ------ | ---- | ------------ | ------------ | ------- | ------ |
| GET | /applications/:id/comments | student (owner), advisor (assigned) | - | 200 Comment[] (oldest first) | 400, 401, 404 |
| POST | /applications/:id/comments | student (owner), advisor (assigned) | `{ body }` (1-500 chars) | 201 Comment | 400, 401, 404 |
| PATCH | /applications/:id/comments/:commentId | the comment's author | `{ body }` | 200 Comment | 400, 401, 403, 404 |
| DELETE | /applications/:id/comments/:commentId | the comment's author | - | 204 | 400, 401, 403, 404 |

Not in M2: PostgreSQL/Prisma and login/JWT (M3), CV upload and Swagger (M4), work logs, meetings, reports (see `BACKEND_DESIGN.md`).

## Business rules

BR-1 max 5 active applications (400) · BR-2 status moves one step forward or to REJECTED (400); ACCEPTED only through `/accept` · BR-3 accept needs advisor approval (403) · BR-4 ACCEPTED, REJECTED and approved offers are locked (403); an approved offer can only be rejected · BR-5 `appliedAt` not in the future, Asia/Phnom_Penh date (400) · BR-7 other people's records return 404 · BR-10 one ACCEPTED per student (409).

## Error format (all endpoints)

```json
{
  "statusCode": 400,
  "message": ["Company must be 2-100 characters", "Date applied must be a date like 2026-12-05"],
  "error": "Bad Request",
  "fieldErrors": { "company": "Company must be 2-100 characters", "appliedAt": "Date applied must be a date like 2026-12-05" },
  "timestamp": "2026-12-12T09:30:00.000Z",
  "path": "/applications"
}
```

`message` is an array for validation errors and a string for rule errors (e.g. `"Status can only move forward"`). `fieldErrors` appears only on validation errors.

| Code | Meaning here |
| ---- | ------------ |
| 400 | Invalid body, query or id, or a rule like BR-1, BR-2, BR-5 |
| 401 | Missing or unknown `X-User-Id` |
| 403 | Wrong role, not your record to change, or locked / not yet approved |
| 404 | Not found, or belongs to someone else (BR-7) |
| 409 | Email taken, offer already approved, offer already accepted |
