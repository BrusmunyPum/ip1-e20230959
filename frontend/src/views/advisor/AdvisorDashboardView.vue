<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import AppIcon from '../../components/AppIcon.vue'
import StatusDonutChart, { type DonutSlice } from '../../components/charts/StatusDonutChart.vue'
import TrendLineChart, { type SeriesData } from '../../components/charts/TrendLineChart.vue'
import StatusBadge from '../../components/StatusBadge.vue'
import { useApplicationsStore } from '../../stores/applications'
import { useInternshipStore } from '../../stores/internship'
import type { ApplicationStatus, DefenseStatus } from '../../types/models'

const store = useApplicationsStore()
const internshipStore = useInternshipStore()
const router = useRouter()

const activeChartTab = ref<'velocity' | 'donut'>('velocity')

onMounted(async () => {
  store.resetFilters()
  await store.fetchList()
})

const totalStudents = computed(() => store.assignedStudents?.length ?? 0)
const placedStudents = computed(
  () =>
    store.assignedStudents?.filter(
      (s) => s.highestStatus === 'ACCEPTED' || s.highestStatus === 'OFFER',
    ).length ?? 0,
)
const atRiskStudents = computed(
  () => store.assignedStudents?.filter((s) => s.totalApplications === 0).length ?? 0,
)
const placementPercent = computed(() => {
  if (totalStudents.value === 0) return 0
  return Math.round((placedStudents.value / totalStudents.value) * 100)
})

const supervisedStudentIds = computed(
  () => new Set((store.assignedStudents ?? []).map((s) => s.id)),
)
const cohortWorkLogsCount = computed(
  () =>
    internshipStore.workLogs.filter((w) => supervisedStudentIds.value.has(w.studentId)).length,
)
const cohortMeetingsCount = computed(
  () =>
    internshipStore.meetings.filter((m) => supervisedStudentIds.value.has(m.studentId)).length,
)
const cohortReportsCount = computed(
  () =>
    internshipStore.reports.filter((r) => supervisedStudentIds.value.has(r.studentId)).length,
)
const clearedStudentsCount = computed(
  () =>
    internshipStore.reports.filter(
      (r) =>
        supervisedStudentIds.value.has(r.studentId) &&
        r.defenseStatus === 'CLEARED_FOR_DEFENSE',
    ).length,
)

const todayFormatted = computed(() => {
  const now = new Date()
  return now.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
})

// Segment percentages for multi-segmented bar
const total = computed(() => store.stats.total)
const pctApplied = computed(() =>
  total.value > 0 ? Math.round((store.stats.applied / total.value) * 100) : 0,
)
const pctInterview = computed(() =>
  total.value > 0 ? Math.round((store.stats.interview / total.value) * 100) : 0,
)
const pctOffer = computed(() =>
  total.value > 0 ? Math.round((store.stats.offer / total.value) * 100) : 0,
)
const pctAccepted = computed(() =>
  total.value > 0 ? Math.round((store.stats.accepted / total.value) * 100) : 0,
)
const pctRejected = computed(() => {
  if (!total.value || store.stats.rejected === 0) return 0
  return Math.max(
    0,
    100 - (pctApplied.value + pctInterview.value + pctOffer.value + pctAccepted.value),
  )
})

// Cohort Progression Trend Chart
const trendCategories = ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov']
const trendSeries = computed<SeriesData[]>(() => {
  const totalSubmissions = store.stats.total
  const totalAccepted = store.stats.accepted
  const totalInterviews = store.stats.interview

  return [
    {
      name: 'Cohort Submissions',
      color: '#3b82f6',
      data: [1, 3, 5, 8, 12, totalSubmissions],
    },
    {
      name: 'Interviews Ongoing',
      color: '#f59e0b',
      data: [0, 1, 2, 3, 4, totalInterviews],
    },
    {
      name: 'Confirmed Placed',
      color: '#10b981',
      data: [0, 0, 0, 1, 1, totalAccepted],
    },
  ]
})

// Cohort Status Distribution Donut Chart
const donutData = computed<DonutSlice[]>(() => [
  { name: 'Applied', value: store.stats.applied, color: '#64748b' },
  { name: 'Interview', value: store.stats.interview, color: '#3b82f6' },
  { name: 'Offer', value: store.stats.offer, color: '#f59e0b' },
  { name: 'Accepted', value: store.stats.accepted, color: '#10b981' },
  { name: 'Rejected', value: store.stats.rejected, color: '#ef4444' },
])

function getStudentWorkLogCount(studentId: number): number {
  return internshipStore.getWorkLogsForStudent(studentId).length
}

function getStudentMeetingCount(studentId: number): number {
  return internshipStore.getMeetingsForStudent(studentId).length
}

function getStudentDefenseStatus(studentId: number): DefenseStatus {
  const report = internshipStore.reports.find((r) => r.studentId === studentId)
  return report?.defenseStatus ?? 'NOT_SUBMITTED'
}

function defenseLabel(status: DefenseStatus): string {
  if (status === 'CLEARED_FOR_DEFENSE') return 'Cleared for Defense'
  if (status === 'UNDER_REVIEW') return 'Report Under Review'
  if (status === 'NEEDS_REVISION') return 'Needs Revision'
  return 'Not Submitted'
}

function defenseStyle(status: DefenseStatus): Record<string, string> {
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

function handleReviewOffers(): void {
  void router.push('/advisor/approvals')
}

function handleFilterStatus(status: ApplicationStatus): void {
  store.selectedStudentId = null
  store.statusFilter = status
  store.page = 1
  void router.push('/advisor/applications')
}

function handleInspectStudent(studentId: number): void {
  void router.push({ path: '/advisor/reports', query: { studentId: String(studentId) } })
}
</script>

<template>
  <div class="pms-dashboard-wrapper">
    <div v-if="store.loading" class="state-box mb-3">
      Loading cohort dashboard summary...
    </div>

    <div v-else-if="store.error" class="alert alert-error mb-3" role="alert">
      <p>{{ store.error }}</p>
      <button class="btn btn-sm" type="button" @click="store.fetchList()">Retry</button>
    </div>

    <!-- Action Required Alert Banner (if pending offers exist) -->
    <div v-if="store.stats.pendingApprovalCount > 0" class="action-banner mb-3">
      <div class="action-banner-content">
        <h3>
          <AppIcon name="alert-circle" :size="18" />
          <span>Action Required: {{ store.stats.pendingApprovalCount }} Offer(s) Awaiting Review</span>
        </h3>
        <p>
          Students have received formal internship offers. Review company terms and verify engineering duties before validation.
        </p>
      </div>
      <button
        class="btn btn-sm btn-primary"
        type="button"
        @click="handleReviewOffers"
      >
        Review Pending Offers
      </button>
    </div>

    <!-- ONE SINGLE UNIFIED PMS DASHBOARD CARD (NOT SPLIT) -->
    <div class="pms-dashboard-card">
      <!-- Top Action Controls -->
      <div class="pms-card-actions-bar">
        <div class="pms-top-actions">
          <button
            v-if="store.stats.pendingApprovalCount > 0"
            type="button"
            class="pms-action-primary-btn"
            title="Review pending student offers"
            @click="handleReviewOffers"
          >
            <AppIcon name="shield-check" :size="16" />
            <span>Review Offers ({{ store.stats.pendingApprovalCount }})</span>
          </button>

          <RouterLink
            to="/advisor/students"
            class="btn btn-sm"
            title="Open Supervised Students Directory"
          >
            <AppIcon name="account-group" :size="15" />
            <span>Students ({{ totalStudents }})</span>
          </RouterLink>

          <div class="pms-action-icon-btn" :title="`Today: ${todayFormatted}`">
            <AppIcon name="calendar" :size="16" />
          </div>

          <button
            type="button"
            class="pms-action-icon-btn"
            title="Refresh cohort statistics"
            @click="store.fetchList()"
          >
            <AppIcon name="refresh" :size="16" />
          </button>
        </div>
      </div>

      <!-- Supervision & Defense Lifecycle Summary Row (Read-only KPIs) -->
      <div class="lifecycle-kpi-row">
        <div class="lifecycle-kpi-card">
          <div>
            <div class="lifecycle-kpi-label">Pending Offer Approvals</div>
            <div
              class="lifecycle-kpi-val"
              :style="{ color: store.stats.pendingApprovalCount > 0 ? '#d97706' : '#0f172a' }"
            >
              {{ store.stats.pendingApprovalCount }}
            </div>
            <div class="lifecycle-kpi-sub">{{ store.stats.offer }} total offer(s) received</div>
          </div>
          <span class="lifecycle-kpi-icon" style="background: #fefce8; color: #b45309">
            <AppIcon name="handshake" :size="18" />
          </span>
        </div>

        <div class="lifecycle-kpi-card">
          <div>
            <div class="lifecycle-kpi-label">Company Tasks Logged</div>
            <div class="lifecycle-kpi-val">{{ cohortWorkLogsCount }}</div>
            <div class="lifecycle-kpi-sub">Weekly engineering deliverables</div>
          </div>
          <span class="lifecycle-kpi-icon" style="background: #eff6ff; color: #2563eb">
            <AppIcon name="clipboard-text" :size="18" />
          </span>
        </div>

        <div class="lifecycle-kpi-card">
          <div>
            <div class="lifecycle-kpi-label">Supervision Meetings Held</div>
            <div class="lifecycle-kpi-val">{{ cohortMeetingsCount }}</div>
            <div class="lifecycle-kpi-sub">1+ meetings per student policy</div>
          </div>
          <span class="lifecycle-kpi-icon" style="background: #eef2ff; color: #1e2974">
            <AppIcon name="calendar" :size="18" />
          </span>
        </div>

        <div class="lifecycle-kpi-card">
          <div>
            <div class="lifecycle-kpi-label">Defense Clearance Progress</div>
            <div class="lifecycle-kpi-val" style="color: #15803d">
              {{ clearedStudentsCount }} / {{ totalStudents }}
            </div>
            <div class="lifecycle-kpi-sub">{{ cohortReportsCount }} final reports submitted</div>
          </div>
          <span class="lifecycle-kpi-icon" style="background: #f0fdf4; color: #15803d">
            <AppIcon name="school" :size="18" />
          </span>
        </div>
      </div>

      <!-- Top Summary Grid: PMS Total Summary Widget (Left) + Chart Widget (Right) -->
      <div class="pms-summary-grid">
        <!-- LEFT: Total Cohort Applications PMS Widget -->
        <div class="pms-total-widget">
          <!-- Widget Top Header -->
          <div class="total-widget-header">
            <div class="widget-mini-tags">
              <template v-if="store.assignedStudents.length > 0">
                <span
                  v-for="(student, idx) in store.assignedStudents.slice(0, 3)"
                  :key="student.id"
                  class="mini-tag-dot"
                  :style="{ background: idx === 0 ? '#1e2974' : idx === 1 ? '#0284c7' : '#f59e0b' }"
                >
                  {{ student.fullName.charAt(0) }}
                </span>
              </template>
              <span v-else class="mini-tag-dot" style="background: #1e2974">ITC</span>
            </div>
            <div class="widget-filter-pill">
              <span>All Cohort</span>
              <AppIcon name="chevron-double-right" :size="12" />
            </div>
          </div>

          <!-- Total Headline Number & Subtitle -->
          <div class="total-headline">
            <span class="total-headline-label">Total Applications</span>
            <div class="total-headline-number">{{ store.stats.total }}</div>
            <div class="total-headline-sub">
              <span class="status-bullet" style="background: #10b981"></span>
              <span><strong>{{ store.stats.accepted }}</strong> accepted</span>
              <span>•</span>
              <span class="status-bullet" style="background: #3b82f6"></span>
              <span><strong>{{ store.stats.interview }}</strong> interviewing</span>
              <span v-if="store.stats.pendingApprovalCount > 0">
                <span>•</span>
                <span style="color: #ef4444; font-weight: 700">
                  ({{ store.stats.pendingApprovalCount }} need approval)
                </span>
              </span>
            </div>
          </div>

          <!-- Multi-segmented Progress Bar -->
          <div class="pms-segmented-bar-wrap">
            <div class="pms-segmented-bar" title="Stage distribution percentage">
              <div
                class="bar-segment seg-accepted"
                :style="{ width: `${pctAccepted}%` }"
                title="Accepted"
              ></div>
              <div
                class="bar-segment seg-offer"
                :style="{ width: `${pctOffer}%` }"
                title="Offer"
              ></div>
              <div
                class="bar-segment seg-interview"
                :style="{ width: `${pctInterview}%` }"
                title="Interview"
              ></div>
              <div
                class="bar-segment seg-applied"
                :style="{ width: `${pctApplied}%` }"
                title="Applied"
              ></div>
              <div
                class="bar-segment seg-rejected"
                :style="{ width: `${pctRejected}%` }"
                title="Rejected"
              ></div>
            </div>
            <div class="pms-bar-scale">
              <span>0%</span>
              <span>25%</span>
              <span>50%</span>
              <span>100%</span>
            </div>
          </div>

          <!-- Widget Inner Split Row: Placement Rate (Left) + Vertical Status List (Right) -->
          <div class="total-widget-body">
            <!-- Left: Placement Rate Box -->
            <div class="pms-rate-box">
              <span class="rate-box-label">Placement Rate</span>
              <div class="rate-box-val">{{ placementPercent }}%</div>
              <span class="rate-box-sub">{{ placedStudents }} of {{ totalStudents }} with offer/placed</span>
            </div>

            <!-- Right: Vertical Clickable Status Rows -->
            <div class="pms-vertical-status-list">
              <button
                type="button"
                class="status-row-item"
                title="View applied applications"
                @click="handleFilterStatus('APPLIED')"
              >
                <div class="status-row-left">
                  <span class="status-indicator-dot" style="background: #64748b"></span>
                  <span>Applied</span>
                </div>
                <div class="status-row-right">
                  <span class="status-count-badge">{{ store.stats.applied }}</span>
                  <AppIcon name="chevron-right" :size="14" />
                </div>
              </button>

              <button
                type="button"
                class="status-row-item"
                title="View interview applications"
                @click="handleFilterStatus('INTERVIEW')"
              >
                <div class="status-row-left">
                  <span class="status-indicator-dot" style="background: #3b82f6"></span>
                  <span>Interview</span>
                </div>
                <div class="status-row-right">
                  <span class="status-count-badge">{{ store.stats.interview }}</span>
                  <AppIcon name="chevron-right" :size="14" />
                </div>
              </button>

              <button
                type="button"
                class="status-row-item"
                title="View offer applications"
                @click="handleFilterStatus('OFFER')"
              >
                <div class="status-row-left">
                  <span class="status-indicator-dot" style="background: #f59e0b"></span>
                  <span>Offer</span>
                </div>
                <div class="status-row-right">
                  <span
                    class="status-count-badge"
                    :style="store.stats.pendingApprovalCount > 0 ? { color: '#dc2626' } : {}"
                  >
                    {{ store.stats.offer }}
                  </span>
                  <AppIcon name="chevron-right" :size="14" />
                </div>
              </button>

              <button
                type="button"
                class="status-row-item"
                title="View accepted applications"
                @click="handleFilterStatus('ACCEPTED')"
              >
                <div class="status-row-left">
                  <span class="status-indicator-dot" style="background: #10b981"></span>
                  <span>Accepted</span>
                </div>
                <div class="status-row-right">
                  <span class="status-count-badge">{{ store.stats.accepted }}</span>
                  <AppIcon name="chevron-right" :size="14" />
                </div>
              </button>

              <button
                type="button"
                class="status-row-item"
                title="View rejected applications"
                @click="handleFilterStatus('REJECTED')"
              >
                <div class="status-row-left">
                  <span class="status-indicator-dot" style="background: #ef4444"></span>
                  <span>Rejected</span>
                </div>
                <div class="status-row-right">
                  <span class="status-count-badge">{{ store.stats.rejected }}</span>
                  <AppIcon name="chevron-right" :size="14" />
                </div>
              </button>
            </div>
          </div>
        </div>

        <!-- RIGHT: ECharts Analytics Widget Panel -->
        <div class="pms-chart-widget">
          <div class="chart-widget-header">
            <div class="chart-tabs">
              <button
                type="button"
                class="chart-tab-btn"
                :class="{ active: activeChartTab === 'velocity' }"
                @click="activeChartTab = 'velocity'"
              >
                Cohort Velocity
              </button>
              <button
                type="button"
                class="chart-tab-btn"
                :class="{ active: activeChartTab === 'donut' }"
                @click="activeChartTab = 'donut'"
              >
                Stage Distribution
              </button>
            </div>

            <div class="widget-filter-pill">
              <span>AY 2026-2027</span>
              <AppIcon name="chevron-double-right" :size="12" />
            </div>
          </div>

          <!-- Active Chart Display -->
          <div v-if="activeChartTab === 'velocity'">
            <TrendLineChart
              :categories="trendCategories"
              :series="trendSeries"
              height="240px"
            />
          </div>
          <div v-else>
            <StatusDonutChart
              :data="donutData"
              height="240px"
            />
          </div>

          <!-- Quick Metric Footer in Chart Box -->
          <div class="pms-chart-footer">
            <span><strong>{{ totalStudents }}</strong> assigned students</span>
            <span><strong>{{ store.stats.interview }}</strong> active interview(s)</span>
            <span :style="{ color: atRiskStudents > 0 ? '#dc2626' : '#15803d', fontWeight: '600' }">
              {{ atRiskStudents }} at-risk student(s)
            </span>
          </div>
        </div>
      </div>

      <!-- Bottom Roster Section: Supervised Students Roster Matrix Table -->
      <div class="pms-roster-section">
        <div class="roster-header">
          <div>
            <h2 class="roster-title">Supervised Students Roster</h2>
            <p class="roster-desc">
              Complete lifecycle snapshot: Applications, Company Tasks, Supervision Meetings & Defense Status
            </p>
          </div>
          <RouterLink to="/advisor/students" class="roster-link">
            <span>Full Student Directory</span>
            <AppIcon name="arrow-right" :size="14" />
          </RouterLink>
        </div>

        <!-- Student Roster Table -->
        <div class="pms-table-wrap">
          <table class="pms-table">
            <thead>
              <tr>
                <th>Student</th>
                <th>Applications</th>
                <th>Highest Stage</th>
                <th>Company Tasks</th>
                <th>Meetings</th>
                <th>Defense Status</th>
                <th style="text-align: right">Action</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="student in store.assignedStudents"
                :key="student.id"
                class="clickable"
                @click="handleInspectStudent(student.id)"
              >
                <td>
                  <div class="entity-cell">
                    <div class="avatar-bubble" style="background: #1e2974; width: 34px; height: 34px">
                      {{ student.fullName.charAt(0) }}
                    </div>
                    <div>
                      <div style="font-weight: 600; color: #0f172a">{{ student.fullName }}</div>
                      <div style="font-size: 0.75rem; color: #64748b">{{ student.email }}</div>
                    </div>
                  </div>
                </td>
                <td>
                  <strong style="color: #1e293b">{{ student.totalApplications }}</strong>
                  <span style="font-size: 0.75rem; color: #64748b; margin-left: 0.25rem">
                    {{ student.totalApplications === 1 ? 'app' : 'apps' }}
                  </span>
                </td>
                <td>
                  <StatusBadge
                    v-if="student.highestStatus !== 'NONE'"
                    :status="student.highestStatus"
                  />
                  <span
                    v-else
                    class="badge"
                    style="background: #f1f5f9; color: #64748b; font-size: 0.72rem"
                  >
                    No Submissions
                  </span>
                </td>
                <td>
                  <strong style="color: #0f172a">{{ getStudentWorkLogCount(student.id) }}</strong>
                  <span style="font-size: 0.75rem; color: #64748b; margin-left: 0.25rem">logged</span>
                </td>
                <td>
                  <strong style="color: #0f172a">{{ getStudentMeetingCount(student.id) }}</strong>
                  <span style="font-size: 0.75rem; color: #64748b; margin-left: 0.25rem">held</span>
                </td>
                <td>
                  <span
                    class="meta-pill"
                    :style="defenseStyle(getStudentDefenseStatus(student.id))"
                    style="font-weight: 700"
                  >
                    {{ defenseLabel(getStudentDefenseStatus(student.id)) }}
                  </span>
                </td>
                <td style="text-align: right">
                  <button
                    class="btn btn-sm"
                    type="button"
                    @click.stop="handleInspectStudent(student.id)"
                  >
                    <span>Review</span>
                    <AppIcon name="arrow-right" :size="13" />
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Faculty Oversight Checklist -->
      <div style="padding-top: 0.75rem; border-top: 1px solid #f1f5f9">
        <h3 style="font-size: 0.875rem; font-weight: 700; color: #1e293b; margin: 0 0 0.5rem">
          Faculty Oversight Checklist
        </h3>
        <div class="pms-checklist-grid">
          <div class="pms-checklist-card">
            <div class="pms-checklist-title">
              <AppIcon name="shield-check" :size="16" />
              <span>1. Offer Approval Gatekeeping</span>
            </div>
            <p class="pms-checklist-desc">
              Inspect company contract terms and software engineering alignment before student accepts.
            </p>
          </div>
          <div class="pms-checklist-card">
            <div class="pms-checklist-title">
              <AppIcon name="calendar" :size="16" />
              <span>2. Company Tasks & Supervision Meetings</span>
            </div>
            <p class="pms-checklist-desc">
              Hold 1 or 2+ supervision meetings and verify student weekly engineering tasks.
            </p>
          </div>
          <div class="pms-checklist-card">
            <div class="pms-checklist-title">
              <AppIcon name="check-circle" :size="16" />
              <span>3. Final Report & School Defense Clearance</span>
            </div>
            <p class="pms-checklist-desc">
              Evaluate final internship report against ITC requirements and schedule jury defense.
            </p>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.mb-3 {
  margin-bottom: 0.75rem;
}

.lifecycle-kpi-row {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.75rem;
}

@media (max-width: 960px) {
  .lifecycle-kpi-row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.lifecycle-kpi-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.9rem 1rem;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
}

.lifecycle-kpi-label {
  font-size: 0.74rem;
  font-weight: 700;
  color: #475569;
}

.lifecycle-kpi-val {
  font-size: 1.35rem;
  font-weight: 800;
  color: #0f172a;
  margin-top: 0.1rem;
}

.lifecycle-kpi-sub {
  font-size: 0.7rem;
  color: #64748b;
}

.lifecycle-kpi-icon {
  width: 36px;
  height: 36px;
  border-radius: 9px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
</style>
