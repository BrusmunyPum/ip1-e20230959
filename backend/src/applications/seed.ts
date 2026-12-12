import type { StoredApplication } from './application.entity.js';

const at = '2026-11-01T08:00:00.000Z';

// A few rows so the API is not empty on first start (students 2, 3 and 5)
export function seedApplications(): StoredApplication[] {
  const base = { notes: null, cvFileName: null, approvedById: null, approvedAt: null, createdAt: at, updatedAt: at };
  return [
    { ...base, id: 1, studentId: 2, company: 'Wing Bank', position: 'Frontend Intern', appliedAt: '2026-10-20', status: 'INTERVIEW' },
    { ...base, id: 2, studentId: 2, company: 'Smart Axiata', position: 'Web Developer Intern', appliedAt: '2026-10-25', status: 'OFFER' },
    { ...base, id: 3, studentId: 2, company: 'ABA Bank', position: 'QA Intern', appliedAt: '2026-10-10', status: 'REJECTED' },
    { ...base, id: 4, studentId: 3, company: 'Codingate', position: 'Backend Intern', appliedAt: '2026-10-28', status: 'APPLIED' },
    { ...base, id: 5, studentId: 5, company: 'Sabay Digital', position: 'Mobile Intern', appliedAt: '2026-10-30', status: 'APPLIED' },
  ];
}
