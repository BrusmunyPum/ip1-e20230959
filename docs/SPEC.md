# SPEC: Student Internship Tracker

Students record their internship applications; advisors follow them, comment and approve offers.
The full proposal, with the data model and API overview, is in [`../PROPOSAL.md`](../PROPOSAL.md).

## Roles

| Role    | Who                                       | Can do                                                                                                                                                               |
| ------- | ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Student | An I4 student looking for an internship   | Register, log in, manage only their own applications, upload a CV, read/add comments, accept an approved offer, log company tasks & `1+` advisor meetings, submit final report |
| Advisor | A teacher who follows a group of students | Log in, view cohort home & supervised student details, follow assigned students' applications, comment, approve offers, verify company tasks & meetings, clear final reports for defense |

Advisor accounts come from the seed data. Public registration always creates a Student.

## Status workflow

`Applied → Interview → Offer → Accepted`, and `Rejected` from any active status (Applied, Interview, Offer).
An application only moves forward. Offer → Accepted needs the advisor's approval first.
Accepted and Rejected are final: the record is locked.

![Status workflow](diagrams/status-workflow.png)

The data model is drawn in [`diagrams/er-diagram.png`](diagrams/er-diagram.png).

## User stories

Each story's status is updated at every check: **Not done** or **Done**.

### Student

**US-01 · Register and log in** · Status: Not done
As a student, I want to create an account and log in, so that only I can see my applications.

- Registering with a new email and a password of at least 8 characters creates a Student account
- Registering with an email already in use shows "Email is already registered"
- Logging in with a wrong password shows "Invalid email or password" and does not say which one is wrong
- After login I land on my applications list; after logout, protected pages send me to the login page

**US-02 · Add an application** · Status: Not done
As a student, I want to add an internship I applied for, so that I keep track of it.

- Company, position and date applied are required; status starts at Applied
- A missing company or position shows "Company is required" / "Position is required" under the field
- A date in the future shows "Date applied cannot be in the future"
- I cannot have more than 5 active applications; the 6th shows "You already have 5 active applications"

**US-03 · See my applications** · Status: Not done
As a student, I want to see a list of my applications, so that I know where I stand.

- The list shows company, position, date applied and status, newest first
- I see only my own applications, never another student's
- Opening another student's application by its URL shows "Application not found"

**US-04 · Search, filter and page through my applications** · Status: Not done
As a student, I want to search and filter my list, so that I find an application quickly.

- Typing in the search box filters by company or position (not case-sensitive)
- A status filter shows only applications with that status
- The list shows 10 applications per page with Previous / Next buttons

**US-05 · Edit or delete an application** · Status: Not done
As a student, I want to update an application's details and status, so that it stays current.

- I can edit company, position, date and notes, and move the status one step forward (Applied → Interview → Offer) or to Rejected; Accepted is set only through US-07
- Moving the status backward shows "Status can only move forward"
- An accepted or rejected application cannot be edited or deleted, and an approved offer can only be accepted or rejected; the buttons are hidden and the API returns 403
- Deleting asks for confirmation and removes the application and its comments

**US-06 · Upload my CV** · Status: Not done
As a student, I want to attach the CV I sent to an application, so that my advisor can review it.

- Only PDF files up to 2 MB are accepted
- Another file type shows "Only PDF files are allowed"; a larger file shows "File must be 2 MB or smaller"
- Uploading again replaces the previous CV; my advisor and I can download it

**US-07 · Accept an approved offer** · Status: Not done
As a student, I want to accept an offer after my advisor approves it, so that my internship is confirmed.

- The Accept button appears only when status is Offer and the advisor has approved it
- Accepting before approval returns 403 and shows "Your advisor must approve this offer first"
- After accepting, status is Accepted and the record is locked

### Advisor

**US-08 · See my students' applications** · Status: Not done
As an advisor, I want to see the applications of the students I follow, so that I know who needs help.

- The list shows student name, company, position and status, with the same search, filter and pagination as US-04
- I see only my assigned students; another advisor's student's application shows "Application not found"
- I cannot create, edit or delete applications (no buttons; the API returns 403)

**US-09 · Comment on an application** · Status: Not done
As an advisor, I want to comment on an application, so that the student gets feedback.

- A comment is 1–500 characters; an empty comment shows "Comment cannot be empty"
- Comments show author name and date, oldest first
- The student can read comments on their own applications and add their own

**US-10 · Approve an offer** · Status: Not done
As an advisor, I want to approve a student's offer, so that they accept only suitable internships.

- The Approve button appears only when status is Offer
- Approving records my name and the date on the application
- A student calling the approve endpoint gets 403

### Post-approval supervision & defense

**US-11 · Track weekly company tasks** · Status: Not done
As a student with an approved or accepted offer, I want to log weekly company tasks and hours, so that my advisor can verify my internship work.

- Students log weekly task title, summary, skills, hours worked, and completion status
- Advisors review logged tasks and mark them verified with remarks
- Task logs appear in the student report hub and the advisor's student supervision view

**US-12 · Record supervision meetings (1+ required)** · Status: Not done
As a student or advisor, I want to log supervision check-in meetings during the internship, so that work progress is updated at least once before defense.

- Both student and advisor can record a meeting number, date, topic, and discussion notes
- The system tracks completion of at least 1 meeting (`1+` rule) for defense readiness
- Advisors can add feedback remarks to recorded supervision sessions

**US-13 · Submit final internship report** · Status: Not done
As a student, I want to submit my final report and review school defense requirements, so that I can prepare for jury presentation.

- Students submit a final report title, PDF filename, total hours, and executive summary
- The report screen tracks checklist progress (offer approved/accepted, work logs, 1+ meetings, clearance)
- When cleared, students can print their defense clearance summary slip

**US-14 · Monitor cohort and evaluate defense readiness** · Status: Not done
As an advisor, I want a home summary, a supervised student list with per-student detail pages, and a report evaluation screen, so that I can approve offers and clear students for defense.

- Advisor Home shows pending offer approvals, task/meeting counts, cohort stage totals, and summary charts
- Advisor Student shows the student roster list first; clicking a student opens `/advisor/students/:id` with Applications, Company Tasks, Meetings, and Report tabs
- Advisors verify school requirement checks and mark reports `CLEARED_FOR_DEFENSE` (with grade, date, room) or `NEEDS_REVISION`

## Business rules

| ID   | Rule                                                                                                                | Error                                                             |
| ---- | ------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| BR-1 | A student can have at most **5 active applications** (Applied, Interview or Offer)                                  | 400 "You already have 5 active applications"                      |
| BR-2 | Status moves one step forward or to Rejected from any active status; Accepted is set only by the accept endpoint    | 400 "Status can only move forward"                                |
| BR-3 | Offer → Accepted only after an advisor approves the offer                                                           | 403 "Your advisor must approve this offer first"                  |
| BR-4 | An accepted or rejected application cannot be edited or deleted; an approved offer can only be accepted or rejected | 403 "This application is locked"                                  |
| BR-5 | Date applied cannot be in the future                                                                                | 400 "Date applied cannot be in the future"                        |
| BR-6 | CV must be a PDF of 2 MB or less                                                                                    | 400 "Only PDF files are allowed" / "File must be 2 MB or smaller" |
| BR-7 | A user can only read applications they own (student) or follow (advisor)                                            | 404 "Application not found"                                       |
| BR-8 | Active interns log weekly company tasks and complete 1 or more advisor supervision meetings                         | UI & report defense readiness validation                          |
| BR-9 | Final internship report PDF and school requirement checks require advisor clearance before defense                  | Defense status remains pending/revision until advisor clears      |

## Guard table

**401** = no or invalid token. **403** = logged in with the wrong role or rule. **404** = the record is not yours.

| Action                     | No token | Student                            | Advisor                         |
| -------------------------- | -------- | ---------------------------------- | ------------------------------- |
| Register, log in           | Allowed  | Allowed                            | Allowed                         |
| List applications          | 401      | Own only                           | Assigned students only          |
| View one application       | 401      | Own, else 404                      | Assigned students, else 404     |
| Create application         | 401      | Allowed                            | 403                             |
| Edit or delete application | 401      | Own and not locked, else 403 / 404 | 403                             |
| Upload CV                  | 401      | Own and not locked                 | 403                             |
| Download CV                | 401      | Own                                | Assigned students               |
| Comment                    | 401      | Own applications                   | Assigned students' applications |
| Approve offer              | 401      | 403                                | Assigned students, status Offer |
| Accept offer               | 401      | Own, after approval                | 403                             |
| Log company work tasks     | 401      | Own active placement               | Read & verify assigned students |
| Record supervision meeting | 401      | Own placement                      | Assigned students (log/feedback)|
| Submit / evaluate report   | 401      | Submit own final report            | Evaluate & clear for defense    |

## Screens

Wireframes for each screen are in [`wireframes/`](wireframes/README.md).

| Screen                      | Route                                     | Role             | Stories                       |
| --------------------------- | ----------------------------------------- | ---------------- | ----------------------------- |
| Login                       | `/login`                                  | All              | US-01                         |
| Register                    | `/register`                               | Public           | US-01                         |
| My applications             | `/applications`                           | Student          | US-03, US-04                  |
| Application detail          | `/applications/:id`                       | Student, Advisor | US-05..US-07, US-09..US-12    |
| Add or edit application     | `/applications/new`, `/applications/:id/edit` | Student      | US-02, US-05, US-06           |
| Partner company directory   | `/companies`                              | Student          | US-02                         |
| Student report & defense    | `/reports`                                | Student          | US-11, US-12, US-13           |
| Advisor home summary        | `/advisor/home` (`/advisor/dashboard`)    | Advisor          | US-14                         |
| Students' applications      | `/advisor/applications`                   | Advisor          | US-08, US-10                  |
| Pending offer approvals     | `/advisor/approvals`                      | Advisor          | US-10                         |
| Supervised students roster  | `/advisor/students`                       | Advisor          | US-11, US-12, US-14           |
| Supervised student detail   | `/advisor/students/:id`                   | Advisor          | US-11, US-12, US-14           |
| Advisor report & defense    | `/advisor/reports`                        | Advisor          | US-13, US-14                  |
| Profile                     | `/profile`                                | All              | –                             |
| Not found                   | `/:pathMatch(.*)*`                        | All              | –                             |
