<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { ApiError } from '../../api/client'
import AppIcon from '../../components/AppIcon.vue'
import StatusBadge from '../../components/StatusBadge.vue'
import { useApplicationsStore } from '../../stores/applications'
import { useInternshipStore } from '../../stores/internship'
import type {
  Application,
  AssignedStudentItem,
  DefenseStatus,
  InternshipReport,
  InternshipWorkLog,
  SupervisionMeeting,
} from '../../types/models'

const appStore = useApplicationsStore()
const internshipStore = useInternshipStore()
const route = useRoute()
const router = useRouter()

type StageFilter = 'ALL' | 'PLACED' | 'PENDING_APPROVAL' | 'AT_RISK' | 'CLEARED_DEFENSE'
type ViewMode = 'table' | 'cards'
type LifecycleTab = 'applications' | 'tasks' | 'meetings' | 'report'

const viewMode = ref<ViewMode>('table')
const stageFilter = ref<StageFilter>('ALL')
const searchQuery = ref('')

// Detail mode is driven by /advisor/students/:id (list view shows roster only)
const isDetailRoute = computed(() => route.params.id !== undefined)
const studentIdFromRoute = computed<number | null>(() => {
  const raw = route.params.id
  if (typeof raw !== 'string' || !raw.trim()) return null
  const parsed = Number(raw)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null
})
const activeTab = ref<LifecycleTab>('applications')
const initialLoading = ref((appStore.assignedStudents?.length ?? 0) === 0)
const actionError = ref('')
const actionNotice = ref('')

// Inline task verification state
const editingTaskId = ref<number | null>(null)
const taskRemarkInput = ref('')

// Inline meeting feedback state
const editingMeetingId = ref<number | null>(null)
const meetingFeedbackInput = ref('')

// Quick add meeting state inside drawer
const showNewMeetingForm = ref(false)
const newMeetingForm = ref({
  date: new Date().toISOString().split('T')[0] ?? '2026-11-15',
  topic: 'Midterm Technical Progress & Deliverables Review',
  locationOrLink: 'Room I4-203, ITC Building B',
  notes: 'Reviewed API architecture, sprint backlog, and testing progress.',
  actionItems: 'Complete unit test suite and prepare draft report chapters.',
  advisorFeedback: 'Solid progress. Continue documenting technical challenges.',
  status: 'COMPLETED' as 'COMPLETED' | 'SCHEDULED',
})

async function loadCohort(): Promise<void> {
  appStore.resetFilters()
  try {
    await appStore.fetchList()
  } finally {
    initialLoading.value = false
  }
}

onMounted(async () => {
  await loadCohort()
})

watch(
  [() => route.params.id, () => route.query.tab],
  ([idParam, qTab]) => {
    editingTaskId.value = null
    editingMeetingId.value = null
    showNewMeetingForm.value = false
    actionError.value = ''
    actionNotice.value = ''
    if (
      qTab === 'applications' ||
      qTab === 'tasks' ||
      qTab === 'meetings' ||
      qTab === 'report'
    ) {
      activeTab.value = qTab
    } else {
      activeTab.value = 'applications'
    }
    if (idParam !== undefined) {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  },
  { immediate: true },
)

interface EnrichedStudentRow {
  student: AssignedStudentItem
  applications: Application[]
  activePlacement: Application | null
  hasApprovedOffer: boolean
  workLogs: InternshipWorkLog[]
  verifiedTasksCount: number
  totalHours: number
  meetings: SupervisionMeeting[]
  completedMeetingsCount: number
  report: InternshipReport | null
  defenseStatus: DefenseStatus
}

const enrichedStudents = computed<EnrichedStudentRow[]>(() => {
  const sourceApps = appStore.allItems.length > 0 ? appStore.allItems : appStore.items
  return (appStore.assignedStudents ?? []).map((student) => {
    const applications = sourceApps.filter((a) => a.studentId === student.id)
    const activePlacement =
      applications.find((a) => a.status === 'ACCEPTED') ??
      applications.find((a) => a.status === 'OFFER' && a.approvedById !== null) ??
      applications.find((a) => a.status === 'OFFER') ??
      applications[0] ??
      null

    const hasApprovedOffer = applications.some(
      (a) => a.status === 'ACCEPTED' || (a.status === 'OFFER' && a.approvedById !== null),
    )

    const workLogs = internshipStore.getWorkLogsForStudent(student.id)
    const verifiedTasksCount = workLogs.filter((w) => w.advisorVerified || Boolean(w.advisorRemark)).length
    const totalHours = workLogs.reduce((acc, w) => acc + (w.hoursWorked ?? 40), 0)

    const meetings = internshipStore.getMeetingsForStudent(student.id)
    const completedMeetingsCount = meetings.filter((m) => m.status === 'COMPLETED').length

    const report = internshipStore.reports.find((r) => r.studentId === student.id) ?? null
    const defenseStatus: DefenseStatus = report?.defenseStatus ?? 'NOT_SUBMITTED'

    return {
      student,
      applications,
      activePlacement,
      hasApprovedOffer,
      workLogs,
      verifiedTasksCount,
      totalHours,
      meetings,
      completedMeetingsCount,
      report,
      defenseStatus,
    }
  })
})

// KPI computations
const totalStudentsCount = computed(() => enrichedStudents.value.length)
const placedInternsCount = computed(
  () =>
    enrichedStudents.value.filter(
      (r) => r.student.highestStatus === 'ACCEPTED' || r.hasApprovedOffer,
    ).length,
)
const pendingApprovalStudentsCount = computed(
  () => enrichedStudents.value.filter((r) => r.student.hasPendingOffer).length,
)
const atRiskStudentsCount = computed(
  () => enrichedStudents.value.filter((r) => r.student.totalApplications === 0).length,
)
const clearedDefenseCount = computed(
  () => enrichedStudents.value.filter((r) => r.defenseStatus === 'CLEARED_FOR_DEFENSE').length,
)

const filteredStudents = computed<EnrichedStudentRow[]>(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return enrichedStudents.value.filter((row) => {
    if (stageFilter.value === 'PLACED') {
      if (row.student.highestStatus !== 'ACCEPTED' && !row.hasApprovedOffer) return false
    } else if (stageFilter.value === 'PENDING_APPROVAL') {
      if (!row.student.hasPendingOffer) return false
    } else if (stageFilter.value === 'AT_RISK') {
      if (row.student.totalApplications > 0) return false
    } else if (stageFilter.value === 'CLEARED_DEFENSE') {
      if (row.defenseStatus !== 'CLEARED_FOR_DEFENSE') return false
    }

    if (!q) return true
    const matchesStudent =
      row.student.fullName.toLowerCase().includes(q) ||
      row.student.email.toLowerCase().includes(q) ||
      String(row.student.id).includes(q)
    const matchesCompany =
      row.activePlacement?.company.toLowerCase().includes(q) ||
      row.activePlacement?.position.toLowerCase().includes(q)
    return Boolean(matchesStudent || matchesCompany)
  })
})

const inspectedRow = computed<EnrichedStudentRow | null>(() => {
  if (studentIdFromRoute.value === null) return null
  return enrichedStudents.value.find((r) => r.student.id === studentIdFromRoute.value) ?? null
})

function openStudentDetail(studentId: number, initialTab: LifecycleTab = 'applications'): void {
  void router.push({
    name: 'advisor-student-detail',
    params: { id: String(studentId) },
    query: initialTab !== 'applications' ? { tab: initialTab } : undefined,
  })
}

function goToStudentApplications(studentId: number): void {
  appStore.selectedStudentId = studentId
  appStore.statusFilter = ''
  appStore.page = 1
  void router.push('/advisor/applications')
}

function goToStudentReport(studentId: number): void {
  void router.push({ path: '/advisor/reports', query: { studentId: String(studentId) } })
}

async function handleApproveStudentOffer(appId: number): Promise<void> {
  actionError.value = ''
  actionNotice.value = ''
  try {
    await appStore.approveOffer(appId)
    await appStore.fetchList()
    actionNotice.value = 'Internship offer approved. Student can now begin weekly company tasks.'
  } catch (err) {
    actionError.value = err instanceof ApiError ? err.message : 'Unable to approve internship offer'
  }
}

function startVerifyTask(log: InternshipWorkLog): void {
  editingTaskId.value = log.id
  taskRemarkInput.value = log.advisorRemark ?? 'Verified technical implementation and deliverables.'
}

function saveVerifyTask(logId: number): void {
  internshipStore.verifyWorkLog(logId, taskRemarkInput.value, true)
  editingTaskId.value = null
}

function startEditMeetingFeedback(meeting: SupervisionMeeting): void {
  editingMeetingId.value = meeting.id
  meetingFeedbackInput.value = meeting.advisorFeedback ?? ''
}

function saveMeetingFeedback(meetingId: number): void {
  internshipStore.updateMeetingFeedback(meetingId, meetingFeedbackInput.value, 'COMPLETED')
  editingMeetingId.value = null
}

function submitNewMeeting(): void {
  if (!inspectedRow.value || !newMeetingForm.value.topic.trim()) return
  const count = inspectedRow.value.meetings.length
  internshipStore.logMeeting({
    studentId: inspectedRow.value.student.id,
    studentName: inspectedRow.value.student.fullName,
    applicationId: inspectedRow.value.activePlacement?.id,
    meetingNumber: count + 1,
    date: newMeetingForm.value.date,
    topic: newMeetingForm.value.topic,
    locationOrLink: newMeetingForm.value.locationOrLink,
    notes: newMeetingForm.value.notes,
    actionItems: newMeetingForm.value.actionItems,
    advisorFeedback: newMeetingForm.value.advisorFeedback,
    status: newMeetingForm.value.status,
  })
  showNewMeetingForm.value = false
}

function defenseBadgeStyle(status: DefenseStatus): Record<string, string> {
  if (status === 'CLEARED_FOR_DEFENSE') {
    return { background: '#f0fdf4', color: '#15803d', borderColor: '#86efac' }
  }
  if (status === 'UNDER_REVIEW') {
    return { background: '#fefce8', color: '#b45309', borderColor: '#fde047' }
  }
  if (status === 'NEEDS_REVISION') {
    return { background: '#fef2f2', color: '#dc2626', borderColor: '#fecaca' }
  }
  return { background: '#f1f5f9', color: '#64748b', borderColor: '#cbd5e1' }
}

function defenseStatusLabel(status: DefenseStatus): string {
  if (status === 'CLEARED_FOR_DEFENSE') return 'Cleared for Defense'
  if (status === 'UNDER_REVIEW') return 'Report Under Review'
  if (status === 'NEEDS_REVISION') return 'Revisions Requested'
  return 'Report Not Submitted'
}
</script>

<template>
  <div class="pms-dashboard-wrapper">
    <!-- Top Unified PMS Supervision Card -->
    <div class="pms-dashboard-card">
      <template v-if="!isDetailRoute">
        <!-- Top Action Controls -->
        <div class="pms-card-actions-bar">
          <div class="pms-top-actions">
            <div class="view-mode-toggle" role="group" aria-label="View mode">
              <button
                type="button"
                class="mode-btn"
                :class="{ active: viewMode === 'table' }"
                @click="viewMode = 'table'"
              >
                <AppIcon name="clipboard-text" :size="15" />
                <span>Roster Table</span>
              </button>
              <button
                type="button"
                class="mode-btn"
                :class="{ active: viewMode === 'cards' }"
                @click="viewMode = 'cards'"
              >
                <AppIcon name="apps" :size="15" />
                <span>Student Cards</span>
              </button>
            </div>

            <button
              type="button"
              class="pms-action-icon-btn"
              title="Refresh student roster"
              @click="appStore.fetchList()"
            >
              <AppIcon name="refresh" :size="16" />
            </button>
          </div>
        </div>

      <!-- KPI Summary Cards (Read-only cohort metrics) -->
      <div class="kpi-grid-5">
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Supervised Cohort</span>
            <span class="kpi-icon" style="background: #eef2ff; color: #1e2974">
              <AppIcon name="account-group" :size="17" />
            </span>
          </div>
          <div class="kpi-val">{{ totalStudentsCount }}</div>
          <div class="kpi-sub">Assigned I4-GIC students</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Active / Placed Interns</span>
            <span class="kpi-icon" style="background: #f0fdf4; color: #15803d">
              <AppIcon name="briefcase" :size="17" />
            </span>
          </div>
          <div class="kpi-val" style="color: #15803d">{{ placedInternsCount }}</div>
          <div class="kpi-sub">Approved offer or accepted</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Pending Offer Approval</span>
            <span class="kpi-icon" style="background: #fefce8; color: #b45309">
              <AppIcon name="alert-circle" :size="17" />
            </span>
          </div>
          <div class="kpi-val" :style="{ color: pendingApprovalStudentsCount > 0 ? '#d97706' : '#0f172a' }">
            {{ pendingApprovalStudentsCount }}
          </div>
          <div class="kpi-sub">Awaiting advisor sign-off</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Cleared for Defense</span>
            <span class="kpi-icon" style="background: #ecfdf5; color: #047857">
              <AppIcon name="shield-check" :size="17" />
            </span>
          </div>
          <div class="kpi-val" style="color: #047857">
            {{ clearedDefenseCount }} / {{ totalStudentsCount }}
          </div>
          <div class="kpi-sub">Ready for ITC jury defense</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">At-Risk (0 Apps)</span>
            <span class="kpi-icon" style="background: #fef2f2; color: #dc2626">
              <AppIcon name="alert-circle" :size="17" />
            </span>
          </div>
          <div class="kpi-val" :style="{ color: atRiskStudentsCount > 0 ? '#dc2626' : '#15803d' }">
            {{ atRiskStudentsCount }}
          </div>
          <div class="kpi-sub">Needs faculty intervention</div>
        </div>
      </div>

      <!-- Unified Roster Panel: Filter Toolbar + Table / Cards -->
      <div class="pms-panel" style="box-shadow: none">
        <div class="pms-panel-toolbar">
          <div class="pms-tabs">
            <button
              type="button"
              class="pms-tab-btn"
              :class="{ active: stageFilter === 'ALL' }"
              @click="stageFilter = 'ALL'"
            >
              <span>All Students</span>
              <span class="pms-tab-badge">{{ totalStudentsCount }}</span>
            </button>
            <button
              type="button"
              class="pms-tab-btn"
              :class="{ active: stageFilter === 'PLACED' }"
              @click="stageFilter = 'PLACED'"
            >
              <span>Placed / Approved</span>
              <span class="pms-tab-badge">{{ placedInternsCount }}</span>
            </button>
            <button
              type="button"
              class="pms-tab-btn"
              :class="{ active: stageFilter === 'PENDING_APPROVAL' }"
              @click="stageFilter = 'PENDING_APPROVAL'"
            >
              <span>Needs Approval</span>
              <span class="pms-tab-badge">{{ pendingApprovalStudentsCount }}</span>
            </button>
            <button
              type="button"
              class="pms-tab-btn"
              :class="{ active: stageFilter === 'CLEARED_DEFENSE' }"
              @click="stageFilter = 'CLEARED_DEFENSE'"
            >
              <span>Cleared for Defense</span>
              <span class="pms-tab-badge">{{ clearedDefenseCount }}</span>
            </button>
            <button
              type="button"
              class="pms-tab-btn"
              :class="{ active: stageFilter === 'AT_RISK' }"
              @click="stageFilter = 'AT_RISK'"
            >
              <span>At-Risk</span>
              <span class="pms-tab-badge">{{ atRiskStudentsCount }}</span>
            </button>
          </div>

          <div class="pms-search-row">
            <div class="pms-search-input-wrap">
              <span class="pms-search-icon">
                <AppIcon name="magnify" :size="16" />
              </span>
              <input
                v-model="searchQuery"
                type="text"
                class="pms-search-input"
                placeholder="Search name, email, or company..."
                aria-label="Search supervised student"
              />
              <button
                v-if="searchQuery"
                type="button"
                class="pms-search-clear"
                @click="searchQuery = ''"
              >
                <AppIcon name="close" :size="14" />
              </button>
            </div>
          </div>
        </div>

        <!-- VIEW MODE 1: TABLE ROSTER VIEW -->
        <div
          v-if="(initialLoading || appStore.loading) && enrichedStudents.length === 0"
          class="state-box"
          style="border: none"
        >
          Loading supervised students...
        </div>

        <div
          v-else-if="appStore.error && enrichedStudents.length === 0"
          class="alert alert-error"
          style="margin: 1rem"
          role="alert"
        >
          <p class="m-0">{{ appStore.error }}</p>
          <button type="button" class="btn btn-sm mt-2" @click="loadCohort">Retry</button>
        </div>

        <div v-else-if="viewMode === 'table'" class="pms-table-wrap">
          <table class="pms-table">
            <thead>
              <tr>
                <th>Student Member</th>
                <th>Active Company & Role</th>
                <th>Application Pipeline</th>
                <th>Company Tasks Logged</th>
                <th>Supervision Meetings</th>
                <th>Report & Defense Status</th>
                <th style="text-align: right">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="filteredStudents.length === 0">
                <td colspan="7" style="text-align: center; padding: 2rem 1rem; color: #64748b">
                  No students match the selected filter or search query.
                </td>
              </tr>
              <tr
                v-for="row in filteredStudents"
                :key="row.student.id"
                class="clickable"
                @click="openStudentDetail(row.student.id)"
              >
                <td>
                  <div class="entity-cell">
                    <div class="avatar-bubble" style="background: #1e2974; width: 36px; height: 36px">
                      {{ row.student.fullName.charAt(0) }}
                    </div>
                    <div>
                      <div class="flex items-center gap-1.5 flex-wrap">
                        <span class="font-semibold text-slate-900 whitespace-nowrap">{{ row.student.fullName }}</span>
                        <span
                          v-if="row.student.hasPendingOffer"
                          class="meta-pill"
                          style="background: #fefce8; color: #b45309; border-color: #fde047; font-size: 0.68rem"
                        >
                          Offer Pending
                        </span>
                      </div>
                      <div style="font-size: 0.75rem; color: #64748b; margin-top: 0.1rem">
                        {{ row.student.email }} · ID #{{ row.student.id }}
                      </div>
                    </div>
                  </div>
                </td>

                <td>
                  <div v-if="row.activePlacement">
                    <div class="font-semibold text-slate-900 whitespace-nowrap">{{ row.activePlacement.company }}</div>
                    <div style="font-size: 0.75rem; color: #64748b">{{ row.activePlacement.position }}</div>
                  </div>
                  <span v-else class="text-xs text-slate-400">No active placement yet</span>
                </td>

                <td>
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <StatusBadge
                      v-if="row.student.highestStatus !== 'NONE'"
                      :status="row.student.highestStatus"
                    />
                    <span class="whitespace-nowrap" style="font-size: 0.75rem; color: #475569; font-weight: 600">
                      {{ row.student.totalApplications }} {{ row.student.totalApplications === 1 ? 'app' : 'apps' }}
                    </span>
                    <span
                      v-if="row.hasApprovedOffer"
                      class="meta-pill"
                      style="background: #f0fdf4; color: #15803d; border-color: #86efac"
                    >
                      <AppIcon name="check" :size="11" /> Approved
                    </span>
                  </div>
                </td>

              <td>
                <div style="font-weight: 600; color: #0f172a; font-size: 0.8125rem">
                  {{ row.workLogs.length }} task(s) · {{ row.totalHours }} hrs
                </div>
                <div style="font-size: 0.72rem; color: #15803d">
                  {{ row.verifiedTasksCount }}/{{ row.workLogs.length }} verified by advisor
                </div>
              </td>

              <td>
                <div style="font-weight: 600; color: #0f172a; font-size: 0.8125rem">
                  {{ row.completedMeetingsCount }} completed
                </div>
                <div style="font-size: 0.72rem; color: #64748b">
                  {{ row.meetings.length >= 1 ? 'Meets 1+ meeting rule' : 'Schedule 1st meeting' }}
                </div>
              </td>

              <td>
                <span
                  class="meta-pill"
                  :style="defenseBadgeStyle(row.defenseStatus)"
                  style="font-weight: 700; padding: 0.2rem 0.55rem"
                >
                  {{ defenseStatusLabel(row.defenseStatus) }}
                </span>
                <div
                  v-if="row.defenseStatus === 'CLEARED_FOR_DEFENSE' && row.report?.defenseDate"
                  style="font-size: 0.7rem; color: #64748b; margin-top: 0.2rem"
                >
                  Defense: {{ row.report.defenseDate }}
                </div>
              </td>

              <td style="text-align: right">
                <div class="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    class="btn btn-sm btn-primary"
                    @click.stop="openStudentDetail(row.student.id)"
                  >
                    <span>View Detail</span>
                    <AppIcon name="arrow-right" :size="14" />
                  </button>
                  <button
                    type="button"
                    class="btn btn-sm"
                    title="Open Final Report & Defense Evaluation"
                    @click.stop="goToStudentReport(row.student.id)"
                  >
                    <AppIcon name="school" :size="14" />
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- VIEW MODE 2: STUDENT CARDS VIEW (like PMS 3-member Team Cards) -->
      <div v-else-if="filteredStudents.length === 0" class="state-box">
        No students match the selected filter or search query.
      </div>
      <div v-else class="student-cards-grid">
        <div
          v-for="row in filteredStudents"
          :key="row.student.id"
          class="student-member-card"
          @click="openStudentDetail(row.student.id)"
        >
          <div class="member-card-header">
            <div class="entity-cell">
              <div class="avatar-bubble" style="background: #1e2974; width: 42px; height: 42px; font-size: 1rem">
                {{ row.student.fullName.charAt(0) }}
              </div>
              <div>
                <h3 class="m-0 text-sm font-bold text-slate-900">{{ row.student.fullName }}</h3>
                <div class="text-xs text-slate-500">{{ row.student.email }} · ID #{{ row.student.id }}</div>
              </div>
            </div>
            <StatusBadge
              v-if="row.student.highestStatus !== 'NONE'"
              :status="row.student.highestStatus"
            />
          </div>

          <div class="member-placement-box">
            <div class="text-xs font-semibold text-slate-500 uppercase">Current Company Placement</div>
            <div v-if="row.activePlacement" class="mt-1">
              <div class="text-sm font-bold text-slate-900">
                {{ row.activePlacement.company }} — {{ row.activePlacement.position }}
              </div>
              <div class="text-xs text-slate-600 mt-0.5 flex items-center gap-2">
                <span>Applied: {{ row.activePlacement.appliedAt }}</span>
                <span v-if="row.hasApprovedOffer" class="text-emerald-700 font-semibold">
                  • Advisor Approved
                </span>
              </div>
            </div>
            <div v-else class="text-xs text-slate-400 mt-1">No active internship application yet</div>
          </div>

          <div class="member-metrics-row">
            <div class="mini-stat">
              <span class="mini-stat-label">Applications</span>
              <span class="mini-stat-val">{{ row.student.totalApplications }}</span>
            </div>
            <div class="mini-stat">
              <span class="mini-stat-label">Tasks & Hours</span>
              <span class="mini-stat-val">{{ row.workLogs.length }} ({{ row.totalHours }}h)</span>
            </div>
            <div class="mini-stat">
              <span class="mini-stat-label">Meetings</span>
              <span class="mini-stat-val">{{ row.completedMeetingsCount }} held</span>
            </div>
          </div>

          <div class="flex items-center justify-between pt-2 border-t border-slate-100">
            <span class="meta-pill" :style="defenseBadgeStyle(row.defenseStatus)" style="font-weight: 700">
              {{ defenseStatusLabel(row.defenseStatus) }}
            </span>
            <div class="flex items-center gap-1.5">
              <button
                type="button"
                class="btn btn-sm"
                @click.stop="goToStudentApplications(row.student.id)"
              >
                Apps
              </button>
              <button
                type="button"
                class="btn btn-sm btn-primary"
                @click.stop="openStudentDetail(row.student.id)"
              >
                <span>View Detail</span>
              </button>
            </div>
          </div>
        </div>
      </div>
      </div>
      </template>

      <!-- DETAIL MODE: SHOWN ONLY AFTER CLICKING A STUDENT (/advisor/students/:id) -->
      <template v-else>
        <div class="pms-card-topbar">
          <RouterLink to="/advisor/students" class="btn btn-sm">
            <AppIcon name="arrow-left" :size="15" />
            <span>Back to Student List</span>
          </RouterLink>

          <div v-if="inspectedRow" class="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              class="btn btn-sm"
              @click="goToStudentApplications(inspectedRow.student.id)"
            >
              <AppIcon name="briefcase" :size="14" />
              <span>All Applications ({{ inspectedRow.student.totalApplications }})</span>
            </button>
            <button
              type="button"
              class="btn btn-sm btn-primary"
              @click="goToStudentReport(inspectedRow.student.id)"
            >
              <AppIcon name="shield-check" :size="14" />
              <span>Full Defense & Grading Page</span>
            </button>
          </div>
        </div>

        <div
          v-if="(initialLoading || appStore.loading) && enrichedStudents.length === 0"
          class="state-box"
        >
          Loading student supervision details...
        </div>

        <div
          v-else-if="appStore.error && enrichedStudents.length === 0"
          class="alert alert-error"
          role="alert"
        >
          <p class="m-0">{{ appStore.error }}</p>
          <div class="flex items-center gap-2 mt-2">
            <button type="button" class="btn btn-sm btn-primary" @click="loadCohort">Retry</button>
            <RouterLink to="/advisor/students" class="btn btn-sm">
              Back to Student List
            </RouterLink>
          </div>
        </div>

        <div v-else-if="!inspectedRow" class="alert alert-error" role="alert">
          <p class="m-0">Student not found in your supervised cohort.</p>
          <RouterLink to="/advisor/students" class="btn btn-sm mt-2">
            Back to Student List
          </RouterLink>
        </div>

        <div v-else class="supervision-workspace-panel" style="margin-top: 0">
          <div class="workspace-header">
            <div class="entity-cell">
              <div class="avatar-bubble" style="background: #1e2974; width: 46px; height: 46px; font-size: 1.05rem">
                {{ inspectedRow.student.fullName.charAt(0) }}
              </div>
              <div>
                <div class="flex items-center gap-2 flex-wrap">
                  <h2 class="m-0 text-base font-bold text-slate-900">
                    {{ inspectedRow.student.fullName }}
                  </h2>
                  <StatusBadge
                    v-if="inspectedRow.student.highestStatus !== 'NONE'"
                    :status="inspectedRow.student.highestStatus"
                  />
                  <span class="meta-pill" :style="defenseBadgeStyle(inspectedRow.defenseStatus)" style="font-weight: 700">
                    {{ defenseStatusLabel(inspectedRow.defenseStatus) }}
                  </span>
                </div>
                <p class="m-0 text-xs text-slate-500 mt-0.5">
                  {{ inspectedRow.student.email }} · ID #{{ inspectedRow.student.id }} ·
                  <template v-if="inspectedRow.activePlacement">
                    Placement: <strong>{{ inspectedRow.activePlacement.company }}</strong> ({{ inspectedRow.activePlacement.position }})
                  </template>
                  <template v-else>
                    No active company placement yet
                  </template>
                </p>
              </div>
            </div>

            <div class="flex items-center gap-2 flex-wrap text-xs">
              <span class="meta-pill">
                <strong>{{ inspectedRow.workLogs.length }}</strong>&nbsp;tasks ({{ inspectedRow.totalHours }}h)
              </span>
              <span class="meta-pill">
                <strong>{{ inspectedRow.completedMeetingsCount }}</strong>&nbsp;completed meeting(s)
              </span>
              <span class="meta-pill">
                <strong>{{ inspectedRow.verifiedTasksCount }}/{{ inspectedRow.workLogs.length }}</strong>&nbsp;tasks verified
              </span>
            </div>
          </div>

            <div v-if="actionError" class="alert alert-error" style="margin: 0.75rem 1rem 0" role="alert">
              {{ actionError }}
            </div>
            <div v-if="actionNotice" class="alert alert-success" style="margin: 0.75rem 1rem 0">
              {{ actionNotice }}
            </div>

            <!-- Lifecycle Stage Tabs -->
            <div class="workspace-tabs">
          <button
            type="button"
            class="ws-tab-btn"
            :class="{ active: activeTab === 'applications' }"
            @click="activeTab = 'applications'"
          >
            <AppIcon name="briefcase" :size="15" />
            <span>1. Applications & Offer Approval ({{ inspectedRow.applications.length }})</span>
          </button>
          <button
            type="button"
            class="ws-tab-btn"
            :class="{ active: activeTab === 'tasks' }"
            @click="activeTab = 'tasks'"
          >
            <AppIcon name="clipboard-text" :size="15" />
            <span>2. Company Tasks & Work Logs ({{ inspectedRow.workLogs.length }})</span>
          </button>
          <button
            type="button"
            class="ws-tab-btn"
            :class="{ active: activeTab === 'meetings' }"
            @click="activeTab = 'meetings'"
          >
            <AppIcon name="calendar" :size="15" />
            <span>3. Supervision Meetings ({{ inspectedRow.meetings.length }})</span>
          </button>
          <button
            type="button"
            class="ws-tab-btn"
            :class="{ active: activeTab === 'report' }"
            @click="activeTab = 'report'"
          >
            <AppIcon name="school" :size="15" />
            <span>4. Final Report & School Defense</span>
          </button>
        </div>

        <!-- TAB 1: APPLICATIONS & OFFER APPROVAL -->
        <div v-if="activeTab === 'applications'" class="workspace-body">
          <div v-if="inspectedRow.applications.length === 0" class="text-xs text-slate-400 py-4 text-center">
            This student has not submitted any internship applications yet.
          </div>
          <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div
              v-for="app in inspectedRow.applications"
              :key="app.id"
              class="p-3 bg-white border border-slate-200 rounded-lg flex flex-col justify-between gap-2"
            >
              <div class="flex items-start justify-between gap-2">
                <div>
                  <div class="font-bold text-slate-900 text-sm">{{ app.company }}</div>
                  <div class="text-xs text-slate-500">{{ app.position }} · Applied {{ app.appliedAt }}</div>
                </div>
                <StatusBadge :status="app.status" />
              </div>

              <p v-if="app.notes" class="text-xs text-slate-600 m-0 bg-slate-50 p-2 rounded">
                {{ app.notes }}
              </p>

              <div class="flex items-center justify-between pt-2 border-t border-slate-100">
                <div class="flex items-center gap-1.5">
                  <span
                    v-if="app.approvedById"
                    class="meta-pill"
                    style="background: #f0fdf4; color: #15803d; border-color: #86efac"
                  >
                    <AppIcon name="check" :size="12" /> Approved by {{ app.approvedByName }}
                  </span>
                  <span
                    v-else-if="app.status === 'OFFER'"
                    class="meta-pill"
                    style="background: #fefce8; color: #b45309; border-color: #fde047"
                  >
                    Awaiting Advisor Approval
                  </span>
                  <span v-if="app.cvFileName" class="meta-pill">
                    <AppIcon name="paperclip" :size="12" /> {{ app.cvFileName }}
                  </span>
                </div>

                <div class="flex items-center gap-1.5">
                  <button
                    v-if="app.status === 'OFFER' && !app.approvedById"
                    type="button"
                    class="btn btn-sm btn-primary"
                    :disabled="appStore.saving"
                    @click="handleApproveStudentOffer(app.id)"
                  >
                    <AppIcon name="check" :size="13" />
                    <span>Approve Offer</span>
                  </button>
                  <RouterLink :to="`/applications/${app.id}`" class="btn btn-sm">
                    <span>Open Detail</span>
                  </RouterLink>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- TAB 2: COMPANY TASKS & WORK LOGS (Advisor can verify & leave remark) -->
        <div v-else-if="activeTab === 'tasks'" class="workspace-body">
          <div class="flex items-center justify-between mb-3">
            <div class="text-xs text-slate-600">
              Total Logged: <strong>{{ inspectedRow.workLogs.length }} weekly tasks</strong> ·
              <strong>{{ inspectedRow.totalHours }} hours</strong> completed at company ·
              <strong>{{ inspectedRow.verifiedTasksCount }} verified</strong> by advisor
            </div>
          </div>

          <div v-if="inspectedRow.workLogs.length === 0" class="text-xs text-slate-400 py-4 text-center">
            No company work logs submitted by {{ inspectedRow.student.fullName }} yet.
          </div>

          <div v-else class="flex flex-col gap-2.5">
            <div
              v-for="task in inspectedRow.workLogs"
              :key="task.id"
              class="p-3 bg-white border border-slate-200 rounded-lg"
            >
              <div class="flex items-start justify-between gap-2 flex-wrap">
                <div>
                  <div class="flex items-center gap-2">
                    <span class="font-bold text-slate-900 text-sm">
                      Week {{ task.weekNumber }}: {{ task.title }}
                    </span>
                    <span class="meta-pill">{{ task.company }}</span>
                    <span class="meta-pill">{{ task.hoursWorked ?? 40 }} hrs</span>
                    <span
                      v-if="task.advisorVerified || task.advisorRemark"
                      class="meta-pill"
                      style="background: #f0fdf4; color: #15803d; border-color: #86efac"
                    >
                      <AppIcon name="check" :size="12" /> Verified by Advisor
                    </span>
                    <span
                      v-else
                      class="meta-pill"
                      style="background: #fefce8; color: #b45309; border-color: #fde047"
                    >
                      Pending Verification
                    </span>
                  </div>
                  <p class="text-xs text-slate-600 m-0 mt-1">{{ task.description }}</p>
                </div>

                <button
                  type="button"
                  class="btn btn-sm"
                  @click="startVerifyTask(task)"
                >
                  <AppIcon name="check-circle" :size="14" />
                  <span>{{ task.advisorRemark ? 'Edit Remark' : 'Verify & Remark' }}</span>
                </button>
              </div>

              <div class="flex items-center gap-1.5 mt-2 flex-wrap">
                <span
                  v-for="skill in task.skills"
                  :key="skill"
                  class="meta-pill"
                  style="background: #f8fafc; font-size: 0.7rem"
                >
                  {{ skill }}
                </span>
                <span v-if="task.deliverableUrl" class="text-xs text-indigo-700 ml-2">
                  Deliverable: {{ task.deliverableUrl }}
                </span>
              </div>

              <div
                v-if="task.advisorRemark && editingTaskId !== task.id"
                class="mt-2 p-2 bg-emerald-50 border border-emerald-200 rounded text-xs text-emerald-900"
              >
                <strong>Advisor Verification Remark:</strong> {{ task.advisorRemark }}
              </div>

              <!-- Inline Verification Editor -->
              <div v-if="editingTaskId === task.id" class="mt-2.5 pt-2.5 border-t border-slate-100 flex items-center gap-2">
                <input
                  v-model="taskRemarkInput"
                  type="text"
                  class="input text-xs flex-1"
                  placeholder="Enter advisor verification note for this company task..."
                />
                <button
                  type="button"
                  class="btn btn-sm btn-primary"
                  @click="saveVerifyTask(task.id)"
                >
                  Save & Verify
                </button>
                <button
                  type="button"
                  class="btn btn-sm"
                  @click="editingTaskId = null"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- TAB 3: SUPERVISION MEETINGS (1 or more times) -->
        <div v-else-if="activeTab === 'meetings'" class="workspace-body">
          <div class="flex items-center justify-between mb-3">
            <div class="text-xs text-slate-600">
              ITC Supervision Policy: Students and advisors meet <strong>1, 2, or more times</strong> during the internship to verify progress before final defense.
            </div>
            <button
              type="button"
              class="btn btn-sm btn-primary"
              @click="showNewMeetingForm = !showNewMeetingForm"
            >
              <AppIcon name="plus" :size="14" />
              <span>{{ showNewMeetingForm ? 'Close Form' : 'Log Supervision Meeting' }}</span>
            </button>
          </div>

          <!-- Inline Add Meeting Form -->
          <form
            v-if="showNewMeetingForm"
            class="p-3 mb-3 bg-white border border-indigo-200 rounded-lg grid grid-cols-1 md:grid-cols-2 gap-2.5"
            @submit.prevent="submitNewMeeting"
          >
            <div>
              <label class="text-xs font-semibold text-slate-700 block mb-1">Meeting Date</label>
              <input v-model="newMeetingForm.date" type="date" class="input text-xs" required />
            </div>
            <div>
              <label class="text-xs font-semibold text-slate-700 block mb-1">Location or Meeting Link</label>
              <input v-model="newMeetingForm.locationOrLink" type="text" class="input text-xs" placeholder="Room I4-203 or Google Meet" />
            </div>
            <div class="md:col-span-2">
              <label class="text-xs font-semibold text-slate-700 block mb-1">Topic *</label>
              <input v-model="newMeetingForm.topic" type="text" class="input text-xs" required />
            </div>
            <div>
              <label class="text-xs font-semibold text-slate-700 block mb-1">Discussion Notes</label>
              <textarea v-model="newMeetingForm.notes" rows="2" class="input text-xs"></textarea>
            </div>
            <div>
              <label class="text-xs font-semibold text-slate-700 block mb-1">Advisor Feedback & Action Items</label>
              <textarea v-model="newMeetingForm.advisorFeedback" rows="2" class="input text-xs"></textarea>
            </div>
            <div class="md:col-span-2 flex justify-end gap-2">
              <button type="button" class="btn btn-sm" @click="showNewMeetingForm = false">Cancel</button>
              <button type="submit" class="btn btn-sm btn-primary">Save Supervision Meeting</button>
            </div>
          </form>

          <div v-if="inspectedRow.meetings.length === 0" class="text-xs text-slate-400 py-4 text-center">
            No supervision meetings logged yet. Click &ldquo;Log Supervision Meeting&rdquo; to record the first session.
          </div>

          <div v-else class="flex flex-col gap-2.5">
            <div
              v-for="m in inspectedRow.meetings"
              :key="m.id"
              class="p-3 bg-white border border-slate-200 rounded-lg"
            >
              <div class="flex items-start justify-between gap-2">
                <div>
                  <div class="font-bold text-slate-900 text-sm">
                    Meeting #{{ m.meetingNumber }}: {{ m.topic }}
                  </div>
                  <div class="text-xs text-slate-500 mt-0.5">
                    Date: {{ m.date }} · Location: {{ m.locationOrLink ?? 'ITC GIC Department' }} · Status: {{ m.status }}
                  </div>
                </div>
                <button
                  type="button"
                  class="btn btn-sm"
                  @click="startEditMeetingFeedback(m)"
                >
                  <AppIcon name="pencil" :size="13" />
                  <span>Update Feedback</span>
                </button>
              </div>
              <p class="text-xs text-slate-600 m-0 mt-1.5">{{ m.notes }}</p>
              <div v-if="m.actionItems" class="text-xs text-slate-700 mt-1">
                <strong>Action Items:</strong> {{ m.actionItems }}
              </div>
              <div
                v-if="m.advisorFeedback && editingMeetingId !== m.id"
                class="mt-2 p-2 bg-indigo-50 border border-indigo-200 rounded text-xs text-indigo-900"
              >
                <strong>Advisor Feedback:</strong> {{ m.advisorFeedback }}
              </div>

              <div v-if="editingMeetingId === m.id" class="mt-2 pt-2 border-t border-slate-100 flex items-center gap-2">
                <input
                  v-model="meetingFeedbackInput"
                  type="text"
                  class="input text-xs flex-1"
                  placeholder="Enter advisor feedback..."
                />
                <button type="button" class="btn btn-sm btn-primary" @click="saveMeetingFeedback(m.id)">
                  Save Feedback
                </button>
                <button type="button" class="btn btn-sm" @click="editingMeetingId = null">
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- TAB 4: FINAL REPORT & SCHOOL DEFENSE REVIEW -->
        <div v-else class="workspace-body">
          <div v-if="inspectedRow.report" class="p-3.5 bg-white border border-slate-200 rounded-lg flex flex-col gap-3">
            <div class="flex items-start justify-between gap-2 flex-wrap">
              <div>
                <h4 class="m-0 text-sm font-bold text-slate-900">{{ inspectedRow.report.reportTitle }}</h4>
                <div class="text-xs text-slate-500 mt-0.5">
                  {{ inspectedRow.report.company }} ({{ inspectedRow.report.position }}) · Submitted {{ inspectedRow.report.submittedAt }} · PDF: <strong>{{ inspectedRow.report.reportPdfName }}</strong>
                </div>
              </div>
              <span class="meta-pill" :style="defenseBadgeStyle(inspectedRow.defenseStatus)" style="font-weight: 700">
                {{ defenseStatusLabel(inspectedRow.defenseStatus) }}
              </span>
            </div>

            <div class="p-2.5 bg-slate-50 border border-slate-200 rounded text-xs text-slate-700">
              <strong>Executive Summary:</strong> {{ inspectedRow.report.executiveSummary }}
            </div>

            <div
              v-if="
                inspectedRow.defenseStatus === 'CLEARED_FOR_DEFENSE' &&
                (inspectedRow.report.juryRoom || inspectedRow.report.defenseDate)
              "
              class="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs"
            >
              <div class="p-2 bg-emerald-50 border border-emerald-200 rounded">
                <strong>Defense Date:</strong> {{ inspectedRow.report.defenseDate ?? 'TBD' }}
              </div>
              <div class="p-2 bg-emerald-50 border border-emerald-200 rounded">
                <strong>Jury Room:</strong> {{ inspectedRow.report.juryRoom ?? 'Room I4-301, ITC' }}
              </div>
              <div class="p-2 bg-emerald-50 border border-emerald-200 rounded">
                <strong>Advisor Grade:</strong> {{ inspectedRow.report.advisorGrade ?? 'Pending' }}
              </div>
            </div>

            <div class="flex justify-end">
              <button
                type="button"
                class="btn btn-sm btn-primary"
                @click="goToStudentReport(inspectedRow.student.id)"
              >
                <AppIcon name="shield-check" :size="14" />
                <span>Open Full Defense & School Checklist Evaluation</span>
              </button>
            </div>
          </div>

          <div v-else class="text-center py-6 text-xs text-slate-400">
            Student has not uploaded their Final Internship Report yet.
          </div>
        </div>
      </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.kpi-grid-5 {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 0.75rem;
}

@media (max-width: 1100px) {
  .kpi-grid-5 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.kpi-card {
  text-align: left;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 0.9rem 1rem;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.kpi-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 0.35rem;
}

.kpi-label {
  font-size: 0.74rem;
  font-weight: 700;
  color: #475569;
}

.kpi-icon {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.kpi-val {
  font-size: 1.4rem;
  font-weight: 800;
  color: #0f172a;
  line-height: 1.2;
}

.kpi-sub {
  font-size: 0.72rem;
  color: #64748b;
  margin-top: 0.2rem;
}

.view-mode-toggle {
  display: inline-flex;
  background: #f1f5f9;
  padding: 0.2rem;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
}

.mode-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.3rem 0.65rem;
  font-size: 0.75rem;
  font-weight: 600;
  color: #475569;
  border: none;
  background: transparent;
  border-radius: 6px;
  cursor: pointer;
  white-space: nowrap;
}

.mode-btn.active {
  background: #ffffff;
  color: #1e2974;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
}

.student-cards-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 0.9rem;
  padding: 1.15rem;
}

.student-member-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
  cursor: pointer;
  transition: all 0.15s ease;
}

.student-member-card:hover {
  border-color: #94a3b8;
  box-shadow: 0 4px 12px rgba(15, 23, 42, 0.05);
}

.member-card-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.5rem;
}

.member-placement-box {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 0.65rem 0.75rem;
}

.member-metrics-row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.5rem;
}

.mini-stat {
  background: #f8fafc;
  border-radius: 6px;
  padding: 0.45rem 0.6rem;
  display: flex;
  flex-direction: column;
}

.mini-stat-label {
  font-size: 0.68rem;
  color: #64748b;
  font-weight: 600;
}

.mini-stat-val {
  font-size: 0.82rem;
  font-weight: 700;
  color: #0f172a;
}

.supervision-workspace-panel {
  margin-top: 0.5rem;
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  border-radius: 12px;
  overflow: hidden;
}

.workspace-header {
  padding: 0.9rem 1.1rem;
  background: #ffffff;
  border-bottom: 1px solid #e2e8f0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
}

.workspace-tabs {
  display: flex;
  gap: 0.25rem;
  padding: 0.5rem 1rem 0;
  background: #ffffff;
  border-bottom: 1px solid #e2e8f0;
  overflow-x: auto;
}

.ws-tab-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.55rem 0.85rem;
  font-size: 0.78rem;
  font-weight: 700;
  color: #475569;
  background: transparent;
  border: none;
  border-bottom: 2px solid transparent;
  cursor: pointer;
  white-space: nowrap;
}

.ws-tab-btn:hover {
  color: #0f172a;
}

.ws-tab-btn.active {
  color: #1e2974;
  border-bottom-color: #1e2974;
}

.workspace-body {
  padding: 1rem;
}
</style>
