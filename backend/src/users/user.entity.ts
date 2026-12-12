export type Role = 'STUDENT' | 'ADVISOR';

// What the API returns and what the guard puts on the request. Never includes passwordHash.
export interface User {
  id: number;
  email: string;
  fullName: string;
  role: Role;
  advisorId: number | null; // set for students, null for advisors
  createdAt: string;
}

// What the service keeps in memory: the public fields plus the bcrypt hash
export interface StoredUser extends User {
  passwordHash: string;
}
