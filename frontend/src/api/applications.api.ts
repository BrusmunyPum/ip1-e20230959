import type {
  Application,
  ApplicationDetail,
  ApplicationQuery,
  ApplicationStatus,
  AssignedStudentItem,
  CommentItem,
  CreateApplicationPayload,
  DashboardStats,
  PaginatedApplications,
  UpdateApplicationPayload,
  User,
} from '../types/models'
import { getUserFromToken } from './auth.api'
import { ApiError, withMockDelay } from './client'
import { getMockDb, saveMockDb } from './mockDb'

const ACTIVE_STATUSES: ApplicationStatus[] = ['APPLIED', 'INTERVIEW', 'OFFER']
const STATUS_ORDER: Record<ApplicationStatus, number> = {
  APPLIED: 0,
  INTERVIEW: 1,
  OFFER: 2,
  ACCEPTED: 3,
  REJECTED: 3,
}

function isFutureDate(dateStr: string): boolean {
  const today = new Date()
  const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  return dateStr > todayIso
}

function getVisibleApplications(user: User): Application[] {
  const db = getMockDb()
  if (user.role === 'STUDENT') {
    return db.applications.filter((app) => app.studentId === user.id)
  }
  const assignedStudentIds = new Set(
    db.users.filter((u) => u.role === 'STUDENT' && u.advisorId === user.id).map((u) => u.id),
  )
  return db.applications.filter((app) => assignedStudentIds.has(app.studentId))
}

function findAuthorizedApplication(user: User, id: number): Application {
  const visible = getVisibleApplications(user)
  const found = visible.find((app) => app.id === id)
  if (!found) {
    throw new ApiError(404, 'Application not found')
  }
  return found
}

function assertStudentOwner(user: User): void {
  if (user.role !== 'STUDENT') {
    throw new ApiError(403, 'Advisors cannot create, edit, or delete applications')
  }
}

export const applicationsApi = {
  list(token: string | null, query: ApplicationQuery = {}): Promise<PaginatedApplications> {
    return withMockDelay(() => {
      const user = getUserFromToken(token)
      const db = getMockDb()
      const allVisible = getVisibleApplications(user)
        .slice()
        .sort((a, b) => b.appliedAt.localeCompare(a.appliedAt) || b.id - a.id)

      const activeCount = allVisible.filter((app) => ACTIVE_STATUSES.includes(app.status)).length

      const stats: DashboardStats = {
        total: allVisible.length,
        applied: allVisible.filter((app) => app.status === 'APPLIED').length,
        interview: allVisible.filter((app) => app.status === 'INTERVIEW').length,
        offer: allVisible.filter((app) => app.status === 'OFFER').length,
        accepted: allVisible.filter((app) => app.status === 'ACCEPTED').length,
        rejected: allVisible.filter((app) => app.status === 'REJECTED').length,
        activeCount,
        pendingApprovalCount: allVisible.filter(
          (app) => app.status === 'OFFER' && app.approvedById === null,
        ).length,
      }

      let assignedStudents: AssignedStudentItem[] | undefined
      if (user.role === 'ADVISOR') {
        const studentUsers = db.users.filter((u) => u.role === 'STUDENT' && u.advisorId === user.id)
        assignedStudents = studentUsers.map((stu) => {
          const studentApps = db.applications.filter((a) => a.studentId === stu.id)
          const hasPendingOffer = studentApps.some(
            (a) => a.status === 'OFFER' && a.approvedById === null,
          )
          const active = studentApps.filter((a) => ACTIVE_STATUSES.includes(a.status)).length
          let highest: ApplicationStatus | 'NONE' = 'NONE'
          if (studentApps.some((a) => a.status === 'ACCEPTED')) highest = 'ACCEPTED'
          else if (studentApps.some((a) => a.status === 'OFFER')) highest = 'OFFER'
          else if (studentApps.some((a) => a.status === 'INTERVIEW')) highest = 'INTERVIEW'
          else if (studentApps.some((a) => a.status === 'APPLIED')) highest = 'APPLIED'
          else if (studentApps.length > 0) highest = 'REJECTED'

          return {
            id: stu.id,
            fullName: stu.fullName,
            email: stu.email,
            totalApplications: studentApps.length,
            activeApplications: active,
            hasPendingOffer,
            highestStatus: highest,
          }
        })
      }

      const search = (query.search ?? '').trim().toLowerCase()
      const status = query.status ?? ''
      const studentId = query.studentId ?? null
      const pageSize = query.pageSize ?? 10

      const filtered = allVisible.filter((app) => {
        const matchesStatus = !status || app.status === status
        const matchesStudent = !studentId || app.studentId === studentId
        const matchesSearch =
          !search ||
          app.company.toLowerCase().includes(search) ||
          app.position.toLowerCase().includes(search) ||
          (user.role === 'ADVISOR' && app.studentName.toLowerCase().includes(search))
        return matchesStatus && matchesStudent && matchesSearch
      })

      const total = filtered.length
      const totalPages = Math.max(1, Math.ceil(total / pageSize))
      const page = Math.min(Math.max(1, query.page ?? 1), totalPages)
      const start = (page - 1) * pageSize
      const commentCountMap = new Map<number, number>()
      for (const c of db.comments) {
        commentCountMap.set(c.applicationId, (commentCountMap.get(c.applicationId) ?? 0) + 1)
      }

      const items = filtered.slice(start, start + pageSize).map((item) => ({
        ...item,
        commentsCount: commentCountMap.get(item.id) ?? 0,
      }))

      const allItems = allVisible.map((item) => ({
        ...item,
        commentsCount: commentCountMap.get(item.id) ?? 0,
      }))

      return {
        items,
        allItems,
        total,
        page,
        pageSize,
        totalPages,
        activeCount,
        stats,
        assignedStudents,
      }
    })
  },

  getById(token: string | null, id: number): Promise<ApplicationDetail> {
    return withMockDelay(() => {
      const user = getUserFromToken(token)
      const app = findAuthorizedApplication(user, id)
      const db = getMockDb()
      const comments = db.comments
        .filter((c) => c.applicationId === app.id)
        .slice()
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id - b.id)
        .map((c) => ({ ...c }))
      return { ...app, comments }
    })
  },

  create(token: string | null, payload: CreateApplicationPayload): Promise<Application> {
    return withMockDelay(() => {
      const user = getUserFromToken(token)
      assertStudentOwner(user)

      const db = getMockDb()
      const company = payload.company.trim()
      const position = payload.position.trim()
      const appliedAt = payload.appliedAt.trim()
      const notes = payload.notes?.trim() ? payload.notes.trim() : null

      if (!company) throw new ApiError(400, 'Company is required')
      if (!position) throw new ApiError(400, 'Position is required')
      if (!appliedAt) throw new ApiError(400, 'Date applied is required')
      if (isFutureDate(appliedAt)) {
        throw new ApiError(400, 'Date applied cannot be in the future')
      }

      const activeCount = db.applications.filter(
        (app) => app.studentId === user.id && ACTIVE_STATUSES.includes(app.status),
      ).length
      if (activeCount >= 5) {
        throw new ApiError(400, 'You already have 5 active applications')
      }

      const now = new Date().toISOString()
      const created: Application = {
        id: db.nextApplicationId++,
        studentId: user.id,
        studentName: user.fullName,
        company,
        position,
        appliedAt,
        status: 'APPLIED',
        notes,
        cvFileName: null,
        approvedById: null,
        approvedByName: null,
        approvedAt: null,
        createdAt: now,
        updatedAt: now,
      }

      db.applications.push(created)
      saveMockDb()
      return { ...created }
    })
  },

  update(token: string | null, id: number, payload: UpdateApplicationPayload): Promise<Application> {
    return withMockDelay(() => {
      const user = getUserFromToken(token)
      assertStudentOwner(user)

      const app = findAuthorizedApplication(user, id)

      if (app.status === 'ACCEPTED' || app.status === 'REJECTED') {
        throw new ApiError(403, 'This application is locked')
      }

      if (app.approvedById !== null) {
        const onlyReject =
          payload.status === 'REJECTED' &&
          payload.company === undefined &&
          payload.position === undefined &&
          payload.appliedAt === undefined &&
          payload.notes === undefined
        if (!onlyReject) {
          throw new ApiError(403, 'This application is locked')
        }
      }

      if (payload.company !== undefined) {
        const company = payload.company.trim()
        if (!company) throw new ApiError(400, 'Company is required')
        app.company = company
      }

      if (payload.position !== undefined) {
        const position = payload.position.trim()
        if (!position) throw new ApiError(400, 'Position is required')
        app.position = position
      }

      if (payload.appliedAt !== undefined) {
        const appliedAt = payload.appliedAt.trim()
        if (!appliedAt) throw new ApiError(400, 'Date applied is required')
        if (isFutureDate(appliedAt)) {
          throw new ApiError(400, 'Date applied cannot be in the future')
        }
        app.appliedAt = appliedAt
      }

      if (payload.notes !== undefined) {
        app.notes = payload.notes?.trim() ? payload.notes.trim() : null
      }

      if (payload.status !== undefined && payload.status !== app.status) {
        if (payload.status === 'ACCEPTED') {
          throw new ApiError(403, 'Your advisor must approve this offer first')
        }
        if (payload.status !== 'REJECTED') {
          const currentRank = STATUS_ORDER[app.status]
          const nextRank = STATUS_ORDER[payload.status]
          if (nextRank !== currentRank + 1) {
            throw new ApiError(400, 'Status can only move forward')
          }
        }
        app.status = payload.status
      }

      app.updatedAt = new Date().toISOString()
      saveMockDb()
      return { ...app }
    })
  },

  remove(token: string | null, id: number): Promise<void> {
    return withMockDelay(() => {
      const user = getUserFromToken(token)
      assertStudentOwner(user)

      const app = findAuthorizedApplication(user, id)
      if (app.status === 'ACCEPTED' || app.status === 'REJECTED' || app.approvedById !== null) {
        throw new ApiError(403, 'This application is locked')
      }

      const db = getMockDb()
      db.applications = db.applications.filter((item) => item.id !== id)
      db.comments = db.comments.filter((comment) => comment.applicationId !== id)
      saveMockDb()
    })
  },

  uploadCv(token: string | null, id: number, file: File): Promise<Application> {
    return withMockDelay(() => {
      const user = getUserFromToken(token)
      assertStudentOwner(user)

      const app = findAuthorizedApplication(user, id)
      if (app.status === 'ACCEPTED' || app.status === 'REJECTED' || app.approvedById !== null) {
        throw new ApiError(403, 'This application is locked')
      }

      const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
      if (!isPdf) {
        throw new ApiError(400, 'Only PDF files are allowed')
      }
      if (file.size > 2 * 1024 * 1024) {
        throw new ApiError(400, 'File must be 2 MB or smaller')
      }

      app.cvFileName = file.name
      app.updatedAt = new Date().toISOString()
      saveMockDb()
      return { ...app }
    })
  },

  approveOffer(token: string | null, id: number): Promise<Application> {
    return withMockDelay(() => {
      const user = getUserFromToken(token)
      if (user.role !== 'ADVISOR') {
        throw new ApiError(403, 'Only advisors can approve offers')
      }

      const app = findAuthorizedApplication(user, id)
      if (app.status !== 'OFFER') {
        throw new ApiError(400, 'Only applications in OFFER status can be approved')
      }

      const now = new Date().toISOString()
      app.approvedById = user.id
      app.approvedByName = user.fullName
      app.approvedAt = now
      app.updatedAt = now
      saveMockDb()
      return { ...app }
    })
  },

  acceptOffer(token: string | null, id: number): Promise<Application> {
    return withMockDelay(() => {
      const user = getUserFromToken(token)
      assertStudentOwner(user)

      const app = findAuthorizedApplication(user, id)
      if (app.status !== 'OFFER') {
        throw new ApiError(400, 'Only applications in OFFER status can be accepted')
      }
      if (app.approvedById === null) {
        throw new ApiError(403, 'Your advisor must approve this offer first')
      }

      app.status = 'ACCEPTED'
      app.updatedAt = new Date().toISOString()
      saveMockDb()
      return { ...app }
    })
  },

  addComment(token: string | null, id: number, body: string): Promise<CommentItem> {
    return withMockDelay(() => {
      const user = getUserFromToken(token)
      const app = findAuthorizedApplication(user, id)
      const trimmed = body.trim()

      if (!trimmed) {
        throw new ApiError(400, 'Comment cannot be empty')
      }
      if (trimmed.length > 500) {
        throw new ApiError(400, 'Comment must be 500 characters or fewer')
      }

      const db = getMockDb()
      const comment: CommentItem = {
        id: db.nextCommentId++,
        applicationId: app.id,
        authorId: user.id,
        authorName: user.fullName,
        authorRole: user.role,
        body: trimmed,
        createdAt: new Date().toISOString(),
      }

      db.comments.push(comment)
      saveMockDb()
      return { ...comment }
    })
  },
}
