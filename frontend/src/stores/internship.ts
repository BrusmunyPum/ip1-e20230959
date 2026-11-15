import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type {
  InternshipReport,
  InternshipWorkLog,
  SchoolRequirementChecks,
  SupervisionMeeting,
  TaskStatus,
} from '../types/models'
import { useAuthStore } from './auth'

const STORAGE_KEY_MEETINGS = 'itc_internship_meetings_v2'
const STORAGE_KEY_WORKLOGS = 'itc_internship_worklogs_v2'
const STORAGE_KEY_REPORTS = 'itc_internship_reports_v2'

const DEFAULT_MEETINGS: SupervisionMeeting[] = [
  {
    id: 1,
    studentId: 2,
    studentName: 'PUM Brusmuny',
    advisorId: 1,
    advisorName: 'Mr. CHUN Thavorac',
    applicationId: 13,
    meetingNumber: 1,
    date: '2026-10-25',
    topic: 'Orientation & Tech Stack Agreement (Spring Boot & PostgreSQL)',
    notes: 'Discussed company security guidelines, team structure, and REST API standards.',
    status: 'COMPLETED',
    advisorFeedback: 'Good foundation. Ensure API integration follows ITC software design principles.',
    locationOrLink: 'Room I4-203, ITC Building B',
    actionItems: 'Submit architecture diagram and weekly sprint log by Week 2.',
  },
  {
    id: 2,
    studentId: 2,
    studentName: 'PUM Brusmuny',
    advisorId: 1,
    advisorName: 'Mr. CHUN Thavorac',
    applicationId: 13,
    meetingNumber: 2,
    date: '2026-11-10',
    topic: 'Midterm Evaluation & Payment Gateway Service',
    notes: 'Demonstrated QR transaction microservice implementation and unit tests.',
    status: 'COMPLETED',
    advisorFeedback: 'Very solid technical progress. Document edge cases for the final report.',
    locationOrLink: 'Google Meet (meet.google.com/itc-gic-supervision)',
    actionItems: 'Finalize JUnit 5 test coverage metrics and prepare final report draft.',
  },
  {
    id: 3,
    studentId: 3,
    studentName: 'SOK Dara',
    advisorId: 1,
    advisorName: 'Mr. CHUN Thavorac',
    applicationId: 2,
    meetingNumber: 1,
    date: '2026-11-05',
    topic: 'Frontend Workflow & Analytics Dashboard Setup',
    notes: 'Set up Pinia store architecture and SQL analytics widget prototype.',
    status: 'COMPLETED',
    advisorFeedback: 'Good start. Schedule meeting 2 before submitting the final report.',
    locationOrLink: 'Room I4-205, ITC Building B',
    actionItems: 'Complete data visualization components and request company supervisor evaluation.',
  },
]

const DEFAULT_WORKLOGS: InternshipWorkLog[] = [
  {
    id: 1,
    studentId: 2,
    studentName: 'PUM Brusmuny',
    applicationId: 13,
    company: 'ABA Bank',
    weekNumber: 1,
    title: 'Development Environment & Core Bank API Setup',
    description: 'Configured local Docker containers with PostgreSQL 16, Java 21, and Spring Boot 3.3. Tested internal mock authentication services.',
    skills: ['Spring Boot', 'Docker', 'PostgreSQL'],
    date: '2026-10-20',
    status: 'COMPLETED',
    hoursWorked: 40,
    deliverableUrl: 'https://git.aba.com.kh/interns/core-auth-setup',
    advisorVerified: true,
    advisorRemark: 'Verified environment setup and Docker compose structure.',
  },
  {
    id: 2,
    studentId: 2,
    studentName: 'PUM Brusmuny',
    applicationId: 13,
    company: 'ABA Bank',
    weekNumber: 2,
    title: 'QR Code Payment Webhook Integration',
    description: 'Implemented idempotency keys on incoming merchant QR callbacks. Prevented duplicate charges with Redis distributed locks.',
    skills: ['Redis', 'REST APIs', 'Spring Security'],
    date: '2026-10-27',
    status: 'COMPLETED',
    hoursWorked: 42,
    deliverableUrl: 'https://git.aba.com.kh/interns/khqr-webhook-lock',
    advisorVerified: true,
    advisorRemark: 'Excellent application of distributed locking and idempotency.',
  },
  {
    id: 3,
    studentId: 2,
    studentName: 'PUM Brusmuny',
    applicationId: 13,
    company: 'ABA Bank',
    weekNumber: 3,
    title: 'Automated Unit & Integration Testing Suite',
    description: 'Wrote Testcontainers integration tests verifying transaction rollback across database partitions. Achieved 88% test coverage.',
    skills: ['JUnit 5', 'Testcontainers', 'Mockito'],
    date: '2026-11-03',
    status: 'COMPLETED',
    hoursWorked: 40,
    deliverableUrl: 'https://git.aba.com.kh/interns/payment-test-suite',
    advisorVerified: true,
    advisorRemark: 'Approved for final report inclusion.',
  },
  {
    id: 4,
    studentId: 2,
    studentName: 'PUM Brusmuny',
    applicationId: 13,
    company: 'ABA Bank',
    weekNumber: 4,
    title: 'Settlement Batch Reconciliation & Performance Tuning',
    description: 'Optimized nightly merchant settlement SQL queries using composite indexes, cutting batch duration from 14m to 2.5m.',
    skills: ['PostgreSQL', 'Spring Batch', 'SQL Indexing'],
    date: '2026-11-10',
    status: 'IN_PROGRESS',
    hoursWorked: 38,
    deliverableUrl: 'https://git.aba.com.kh/interns/settlement-batch',
    advisorVerified: false,
  },
  {
    id: 5,
    studentId: 3,
    studentName: 'SOK Dara',
    applicationId: 2,
    company: 'Wing Bank',
    weekNumber: 1,
    title: 'Design System & Analytics Portal Components',
    description: 'Built accessible banking analytics forms and SQL metric tables with Vue 3 and TypeScript.',
    skills: ['Vue 3', 'TypeScript', 'SQL'],
    date: '2026-11-04',
    status: 'COMPLETED',
    hoursWorked: 40,
    deliverableUrl: 'https://git.wingbank.com.kh/data/analytics-ui',
    advisorVerified: true,
    advisorRemark: 'Clean component hierarchy. Add unit tests for table pagination.',
  },
  {
    id: 6,
    studentId: 3,
    studentName: 'SOK Dara',
    applicationId: 2,
    company: 'Wing Bank',
    weekNumber: 2,
    title: 'Real-Time Transaction Analytics Widget',
    description: 'Integrated ECharts time-series visualization with SQL endpoints for banking transaction metrics.',
    skills: ['ECharts', 'Pinia', 'REST API'],
    date: '2026-11-11',
    status: 'IN_PROGRESS',
    hoursWorked: 36,
    deliverableUrl: 'https://git.wingbank.com.kh/data/usage-analytics',
    advisorVerified: false,
  },
]

const DEFAULT_REPORTS: InternshipReport[] = [
  {
    id: 1,
    studentId: 2,
    studentName: 'PUM Brusmuny',
    advisorId: 1,
    advisorName: 'Mr. CHUN Thavorac',
    applicationId: 13,
    company: 'ABA Bank',
    position: 'Backend Engineering Intern',
    reportTitle: 'Design and Implementation of High-Throughput Payment Microservices at ABA Bank',
    reportPdfName: 'ITC-I4-Internship-Report-PumBrusmuny.pdf',
    executiveSummary: 'This 3-month internship focused on modernizing merchant payment dispatchers into containerized Spring Boot microservices, optimizing query performance and achieving 99.9% uptime across Cambodia QR transactions.',
    submittedAt: '2026-11-12',
    defenseStatus: 'CLEARED_FOR_DEFENSE',
    defenseDate: '2026-11-28',
    advisorGrade: 'EXCELLENT',
    advisorComments: 'Exemplary work meeting all ITC I4 engineering requirements. The student completed supervision meetings, submitted verified company evaluations, and demonstrated robust software engineering practices. Officially cleared for final school defense.',
    reviewedAt: '2026-11-13',
    totalHoursCompleted: 360,
    schoolRequirementChecks: {
      minHoursMet: true,
      companyEvalSigned: true,
      meetingsCompleted: true,
      reportFormatted: true,
    },
    juryRoom: 'Room I4-301, ITC Building B',
    juryCommittee: 'Dr. SOKha (Chair), Mr. CHUN Thavorac (Advisor), Ms. KEO Rachana (Examiner)',
  },
  {
    id: 2,
    studentId: 3,
    studentName: 'SOK Dara',
    advisorId: 1,
    advisorName: 'Mr. CHUN Thavorac',
    applicationId: 2,
    company: 'Wing Bank',
    position: 'Data Analyst Intern',
    reportTitle: 'Enterprise Banking Analytics Dashboard with Vue 3 and SQL',
    reportPdfName: 'WingBank-InternshipReport-SokDara.pdf',
    executiveSummary: 'Modernized internal merchant analytics dashboards using Vue 3 Composition API and SQL aggregations, cutting reporting latency by 40% for banking operations.',
    submittedAt: '2026-11-14',
    defenseStatus: 'UNDER_REVIEW',
    advisorComments: 'Report submitted. Pending advisor review of company verification letter and task hours.',
    totalHoursCompleted: 280,
    schoolRequirementChecks: {
      minHoursMet: true,
      companyEvalSigned: false,
      meetingsCompleted: true,
      reportFormatted: true,
    },
  },
]

function loadStored<T>(key: string, defaults: T): T {
  if (typeof localStorage === 'undefined') return defaults
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : defaults
  } catch {
    return defaults
  }
}

function saveStored<T>(key: string, data: T): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(key, JSON.stringify(data))
  } catch {
    // Ignore storage quota errors in test environments
  }
}

export const useInternshipStore = defineStore('internship', () => {
  const auth = useAuthStore()

  const meetings = ref<SupervisionMeeting[]>(loadStored(STORAGE_KEY_MEETINGS, DEFAULT_MEETINGS))
  const workLogs = ref<InternshipWorkLog[]>(loadStored(STORAGE_KEY_WORKLOGS, DEFAULT_WORKLOGS))
  const reports = ref<InternshipReport[]>(loadStored(STORAGE_KEY_REPORTS, DEFAULT_REPORTS))

  // Current student records
  const myMeetings = computed(() => {
    const userId = auth.user?.id
    if (!userId) return []
    return meetings.value.filter((m) => m.studentId === userId)
  })

  const myWorkLogs = computed(() => {
    const userId = auth.user?.id
    if (!userId) return []
    return workLogs.value.filter((w) => w.studentId === userId)
  })

  const myReport = computed(() => {
    const userId = auth.user?.id
    if (!userId) return null
    return reports.value.find((r) => r.studentId === userId) ?? null
  })

  // Advisor supervised records
  const advisorSupervisedReports = computed(() => {
    const advisorId = auth.user?.id
    if (!advisorId) return []
    return reports.value.filter((r) => r.advisorId === advisorId)
  })

  const advisorSupervisedMeetings = computed(() => {
    const advisorId = auth.user?.id
    if (!advisorId) return []
    return meetings.value.filter((m) => m.advisorId === advisorId)
  })

  // Actions: Add or Log a Supervision Meeting (Flexible/Optional 1 or 2+ times)
  function logMeeting(payload: {
    studentId: number
    studentName: string
    advisorId?: number
    advisorName?: string
    applicationId?: number
    meetingNumber: number
    date: string
    topic: string
    notes: string
    advisorFeedback?: string
    status?: 'COMPLETED' | 'SCHEDULED'
    locationOrLink?: string
    actionItems?: string
  }): SupervisionMeeting {
    const isAdvisor = auth.user?.role === 'ADVISOR'
    const advisorId =
      payload.advisorId ?? (isAdvisor ? (auth.user?.id ?? 1) : (auth.user?.advisorId ?? 1))
    const advisorName =
      payload.advisorName ??
      (isAdvisor
        ? (auth.user?.fullName ?? 'Faculty Advisor')
        : (auth.user?.advisorName ?? 'Faculty Advisor'))

    const newMeeting: SupervisionMeeting = {
      id: Date.now(),
      studentId: payload.studentId,
      studentName: payload.studentName,
      advisorId,
      advisorName,
      applicationId: payload.applicationId,
      meetingNumber: payload.meetingNumber,
      date: payload.date,
      topic: payload.topic,
      notes: payload.notes,
      status: payload.status ?? 'COMPLETED',
      advisorFeedback: payload.advisorFeedback,
      locationOrLink: payload.locationOrLink ?? 'Room I4-203, ITC Building B',
      actionItems: payload.actionItems,
    }
    meetings.value.unshift(newMeeting)
    saveStored(STORAGE_KEY_MEETINGS, meetings.value)
    return newMeeting
  }

  function updateMeetingFeedback(
    meetingId: number,
    feedback: string,
    status?: 'COMPLETED' | 'SCHEDULED',
  ): void {
    const meeting = meetings.value.find((m) => m.id === meetingId)
    if (!meeting) return
    meeting.advisorFeedback = feedback.trim()
    if (status) {
      meeting.status = status
    }
    saveStored(STORAGE_KEY_MEETINGS, meetings.value)
  }

  // Action: Add Student Work Log
  function addWorkLog(payload: {
    company: string
    weekNumber: number
    title: string
    description: string
    skills: string[]
    applicationId?: number
    status?: TaskStatus
    hoursWorked?: number
    deliverableUrl?: string
  }): InternshipWorkLog {
    const newLog: InternshipWorkLog = {
      id: Date.now(),
      studentId: auth.user?.id ?? 2,
      studentName: auth.user?.fullName ?? 'Student',
      applicationId: payload.applicationId,
      company: payload.company,
      weekNumber: payload.weekNumber,
      title: payload.title,
      description: payload.description,
      skills: payload.skills,
      date: new Date().toISOString().split('T')[0] ?? '2026-11-15',
      status: payload.status ?? 'COMPLETED',
      hoursWorked: payload.hoursWorked ?? 40,
      deliverableUrl: payload.deliverableUrl,
      advisorVerified: false,
    }
    workLogs.value.unshift(newLog)
    saveStored(STORAGE_KEY_WORKLOGS, workLogs.value)
    return newLog
  }

  function updateWorkLogStatus(logId: number, status: TaskStatus): void {
    const log = workLogs.value.find((w) => w.id === logId)
    if (!log) return
    log.status = status
    saveStored(STORAGE_KEY_WORKLOGS, workLogs.value)
  }

  function verifyWorkLog(logId: number, remark: string, verified = true): void {
    const log = workLogs.value.find((w) => w.id === logId)
    if (!log) return
    log.advisorRemark = remark.trim()
    log.advisorVerified = verified
    if (verified && log.status !== 'COMPLETED') {
      log.status = 'COMPLETED'
    }
    saveStored(STORAGE_KEY_WORKLOGS, workLogs.value)
  }

  // Action: Submit Final Internship Report (Student)
  function submitReport(payload: {
    company: string
    position: string
    reportTitle: string
    reportPdfName: string
    executiveSummary: string
    applicationId?: number
    totalHoursCompleted?: number
    schoolRequirementChecks?: SchoolRequirementChecks
  }): InternshipReport {
    const studentId = auth.user?.id ?? 2
    const studentName = auth.user?.fullName ?? 'Student'
    const advisorId = auth.user?.advisorId ?? 1
    const advisorName = auth.user?.advisorName ?? 'Faculty Advisor'

    const existingIdx = reports.value.findIndex((r) => r.studentId === studentId)
    const existing = existingIdx >= 0 ? reports.value[existingIdx] : undefined
    const reportData: InternshipReport = {
      id: existing ? existing.id : Date.now(),
      studentId,
      studentName,
      advisorId,
      advisorName,
      applicationId: payload.applicationId ?? existing?.applicationId,
      company: payload.company,
      position: payload.position,
      reportTitle: payload.reportTitle,
      reportPdfName: payload.reportPdfName,
      executiveSummary: payload.executiveSummary,
      submittedAt: new Date().toISOString().split('T')[0] ?? '2026-11-15',
      defenseStatus: 'UNDER_REVIEW',
      totalHoursCompleted: payload.totalHoursCompleted ?? existing?.totalHoursCompleted ?? 320,
      schoolRequirementChecks: payload.schoolRequirementChecks ??
        existing?.schoolRequirementChecks ?? {
          minHoursMet: true,
          companyEvalSigned: true,
          meetingsCompleted: true,
          reportFormatted: true,
        },
    }

    if (existingIdx >= 0) {
      reports.value[existingIdx] = reportData
    } else {
      reports.value.unshift(reportData)
    }

    saveStored(STORAGE_KEY_REPORTS, reports.value)
    return reportData
  }

  // Action: Review & Clear for Defense (Advisor Gatekeeping)
  function evaluateDefenseClearance(payload: {
    reportId: number
    decision: 'CLEAR_DEFENSE' | 'REQUEST_REVISION'
    grade?: 'PASS' | 'EXCELLENT' | 'REVISION_NEEDED'
    comments: string
    defenseDate?: string
    juryRoom?: string
    juryCommittee?: string
    schoolRequirementChecks?: SchoolRequirementChecks
  }): void {
    const report = reports.value.find((r) => r.id === payload.reportId)
    if (!report) return

    if (payload.decision === 'CLEAR_DEFENSE') {
      report.defenseStatus = 'CLEARED_FOR_DEFENSE'
      report.advisorGrade = payload.grade ?? 'PASS'
      report.defenseDate = payload.defenseDate ?? '2026-11-28'
      report.juryRoom = payload.juryRoom ?? report.juryRoom ?? 'Room I4-301, ITC Building B'
      report.juryCommittee =
        payload.juryCommittee ??
        report.juryCommittee ??
        'Dr. SOKha (Chair), Mr. CHUN Thavorac (Advisor)'
    } else {
      report.defenseStatus = 'NEEDS_REVISION'
      report.advisorGrade = 'REVISION_NEEDED'
      report.defenseDate = null
      report.juryRoom = undefined
      report.juryCommittee = undefined
    }

    if (payload.schoolRequirementChecks) {
      report.schoolRequirementChecks = { ...payload.schoolRequirementChecks }
    }

    report.advisorComments = payload.comments
    report.reviewedAt = new Date().toISOString().split('T')[0] ?? '2026-11-15'
    saveStored(STORAGE_KEY_REPORTS, reports.value)
  }

  function getMeetingsForStudent(studentId: number): SupervisionMeeting[] {
    return meetings.value.filter((m) => m.studentId === studentId)
  }

  function getWorkLogsForStudent(studentId: number): InternshipWorkLog[] {
    return workLogs.value.filter((w) => w.studentId === studentId)
  }

  return {
    meetings,
    workLogs,
    reports,
    myMeetings,
    myWorkLogs,
    myReport,
    advisorSupervisedReports,
    advisorSupervisedMeetings,
    logMeeting,
    updateMeetingFeedback,
    addWorkLog,
    updateWorkLogStatus,
    verifyWorkLog,
    submitReport,
    evaluateDefenseClearance,
    getMeetingsForStudent,
    getWorkLogsForStudent,
  }
})
