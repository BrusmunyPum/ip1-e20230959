# Decisions

- 2026-10-21: Domain is Student internship tracker, from the course list: two clear roles (student, advisor) and a real workflow
- 2026-10-21: Advisor approval is stored on the application (`approvedById`, `approvedAt`), not as a status, so the status list stays a simple forward-only line
- 2026-10-21: At most 5 active applications per student (BR-1): one clear business rule that is easy to test and to change
- 2026-10-21: Another user's application returns 404, not 403, so a student cannot learn which ids exist (IDOR protection)
- 2026-10-21: Company is a text field, not its own entity, to keep 3 entities and the scope small
- 2026-10-21: Advisor accounts come only from the seed; public registration always creates a Student, so nobody can register as an advisor
- 2026-10-25: Formally define MVP Scope (Must-have vs Nice-to-have) and stretch features (File upload and Search/filter/pagination) according to Appendix A template
- 2026-10-28: Add low-fidelity wireframes in docs/wireframes/ covering all 8 main views
- 2026-10-30: Course handouts and Word/PDF exports of the proposal stay outside the repo; PROPOSAL.md is the one source in git
- 2026-11-04: No Vue Router or Pinia at initial prototype; a preview switcher in App.vue enables testing all 8 views until full-stack integration
- 2026-11-04: Wireframes are updated to clean PNG images in docs/wireframes/ for clear screen reference
- 2026-11-06: Distinct milestone branches and tags (m0, m1) created to clearly delineate week 3 proposal from week 5 frontend prototype
- 2026-11-12: Completed M1 frontend prototype with Vue Router, Pinia stores, mock API service layer, client-side validation, and ESLint; public registration auto-assigns the default seeded advisor so newly registered students can be supervised
- 2026-11-16: Replaced the old top nav bar and preview switcher with a role-based sidebar (`AppSidebar.vue`) and single top BMS-style header (`AppHeader.vue`), separating Student (`Application`, `Report`, `Profile`) and Advisor (`Home`, `Application`, `Student`, `Report`, `Profile`) workspaces
- 2026-11-16: Extended M1 scope to include post-approval company task logs (`InternshipWorkLog`), `1+` advisor supervision meetings (`SupervisionMeeting`), and school defense report evaluation (`InternshipReport`), and regenerated low-fidelity black-and-white Balsamiq-style wireframes for all 15 screens in `docs/wireframes/`
- 2026-11-16: Removed the sidebar Quick Role Switch widget from the UI, wireframes, and docs so users switch accounts cleanly through authentication (`/login`) rather than switching roles mid-session
