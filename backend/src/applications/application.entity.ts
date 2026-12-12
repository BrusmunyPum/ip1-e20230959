export type ApplicationStatus = 'APPLIED' | 'INTERVIEW' | 'OFFER' | 'ACCEPTED' | 'REJECTED';
export const APPLICATION_STATUSES: ApplicationStatus[] = ['APPLIED', 'INTERVIEW', 'OFFER', 'ACCEPTED', 'REJECTED'];

// What the service stores. Names are not stored: they are looked up when the response is built.
export interface StoredApplication {
  id: number;
  studentId: number;
  company: string;
  position: string;
  appliedAt: string; // YYYY-MM-DD
  status: ApplicationStatus;
  notes: string | null;
  cvFileName: string | null; // CV upload arrives in M4
  approvedById: number | null;
  approvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

// What the API returns: same field names as the Vue app's `Application` type (frontend/src/types/models.ts)
export interface Application extends StoredApplication {
  studentName: string;
  approvedByName: string | null;
  commentsCount: number;
}
