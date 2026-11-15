export type Role = 'STUDENT' | 'ADVISOR'

export type ApplicationStatus =
  | 'APPLIED'
  | 'INTERVIEW'
  | 'OFFER'
  | 'ACCEPTED'
  | 'REJECTED'

export interface User {
  id: number
  email: string
  fullName: string
  role: Role
  advisorId: number | null
  advisorName?: string | null
  createdAt: string
}

export interface CommentItem {
  id: number
  applicationId: number
  authorId: number
  authorName: string
  authorRole: Role
  body: string
  createdAt: string
}

export interface Application {
  id: number
  studentId: number
  studentName: string
  company: string
  position: string
  appliedAt: string
  status: ApplicationStatus
  notes: string | null
  cvFileName: string | null
  approvedById: number | null
  approvedByName: string | null
  approvedAt: string | null
  createdAt: string
  updatedAt: string
  commentsCount?: number
}

export interface ApplicationDetail extends Application {
  comments: CommentItem[]
}

export interface ApplicationQuery {
  search?: string
  status?: ApplicationStatus | ''
  studentId?: number | null
  page?: number
  pageSize?: number
}

export interface CompanyItem {
  id: number
  name: string
  industry: string
  location: string
  techStack: string[]
  openRoles: string[]
  placedAlumniCount: number
  rating: string
  isPartner: boolean
}

export interface DashboardStats {
  total: number
  applied: number
  interview: number
  offer: number
  accepted: number
  rejected: number
  activeCount: number
  pendingApprovalCount: number
}

export interface AssignedStudentItem {
  id: number
  fullName: string
  email: string
  totalApplications: number
  activeApplications: number
  hasPendingOffer: boolean
  highestStatus: ApplicationStatus | 'NONE'
}

export interface PaginatedApplications {
  items: Application[]
  allItems?: Application[]
  total: number
  page: number
  pageSize: number
  totalPages: number
  activeCount: number
  stats: DashboardStats
  assignedStudents?: AssignedStudentItem[]
}

export interface LoginPayload {
  email: string
  password: string
}

export interface RegisterPayload {
  fullName: string
  email: string
  password: string
}

export interface AuthResponse {
  accessToken: string
  user: User
}

export interface CreateApplicationPayload {
  company: string
  position: string
  appliedAt: string
  notes?: string
}

export interface UpdateApplicationPayload {
  company?: string
  position?: string
  appliedAt?: string
  notes?: string | null
  status?: ApplicationStatus
}

export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'COMPLETED'

export interface SchoolRequirementChecks {
  minHoursMet: boolean
  companyEvalSigned: boolean
  meetingsCompleted: boolean
  reportFormatted: boolean
}

export interface SupervisionMeeting {
  id: number
  studentId: number
  studentName: string
  advisorId: number
  advisorName: string
  applicationId?: number
  meetingNumber: number // 1, 2, or as needed (flexible/optional)
  date: string // YYYY-MM-DD
  topic: string
  notes: string
  status: 'COMPLETED' | 'SCHEDULED'
  advisorFeedback?: string
  locationOrLink?: string
  actionItems?: string
}

export interface InternshipWorkLog {
  id: number
  studentId: number
  studentName: string
  applicationId?: number
  company: string
  weekNumber: number
  title: string
  description: string
  skills: string[]
  date: string
  status?: TaskStatus
  hoursWorked?: number
  deliverableUrl?: string
  advisorVerified?: boolean
  advisorRemark?: string
}

export type DefenseStatus =
  | 'NOT_SUBMITTED'
  | 'UNDER_REVIEW'
  | 'CLEARED_FOR_DEFENSE'
  | 'NEEDS_REVISION'

export interface InternshipReport {
  id: number
  studentId: number
  studentName: string
  advisorId: number
  advisorName: string
  applicationId?: number
  company: string
  position: string
  reportTitle: string
  reportPdfName: string
  executiveSummary: string
  submittedAt: string
  defenseStatus: DefenseStatus
  defenseDate?: string | null
  advisorGrade?: 'PASS' | 'EXCELLENT' | 'REVISION_NEEDED' | null
  advisorComments?: string | null
  reviewedAt?: string | null
  totalHoursCompleted?: number
  schoolRequirementChecks?: SchoolRequirementChecks
  juryRoom?: string
  juryCommittee?: string
}
