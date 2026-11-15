<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import AppIcon from '../../components/AppIcon.vue'
import StatusBadge from '../../components/StatusBadge.vue'
import { useApplicationList } from '../../composables/useApplicationList'

const {
  store,
  statusOptions,
  setStatusFilter,
  setStudentFilter,
  goToPage,
  openDetail,
} = useApplicationList()

const approvingId = ref<number | null>(null)
const approvalSuccessMsg = ref<string | null>(null)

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

const pendingOfferItems = computed(() => {
  const source = store.allItems.length > 0 ? store.allItems : store.items
  return source.filter((app) => app.status === 'OFFER' && app.approvedById === null)
})

async function handleQuickApproveOffer(id: number, company: string, studentName: string): Promise<void> {
  approvingId.value = id
  approvalSuccessMsg.value = null
  try {
    await store.approveOffer(id)
    await store.fetchList()
    approvalSuccessMsg.value = `Approved internship offer at ${company} for ${studentName}. Student can now accept and log tasks.`
  } finally {
    approvingId.value = null
  }
}

function getStudentInitial(name: string): string {
  return name.trim().charAt(0).toUpperCase() || 'S'
}

function formatRelativeDate(dateStr: string): string {
  const target = new Date(dateStr)
  if (Number.isNaN(target.getTime())) return dateStr
  const now = new Date()
  const diffDays = Math.floor((now.getTime() - target.getTime()) / (1000 * 60 * 60 * 24))
  if (diffDays <= 0) return 'Today'
  if (diffDays === 1) return 'Yesterday'
  if (diffDays < 7) return `${diffDays}d ago`
  if (diffDays < 30) return `${Math.floor(diffDays / 7)}w ago`
  return `${Math.floor(diffDays / 30)}mo ago`
}
</script>

<template>
  <div class="page">
    <!-- Page Actions -->
    <div class="page-actions-bar">
      <RouterLink to="/advisor/students" class="btn btn-sm">
        <AppIcon name="account-group" :size="15" />
        <span>Students Directory</span>
      </RouterLink>
      <button class="btn btn-sm" type="button" @click="store.fetchList()">
        <AppIcon name="refresh" :size="15" />
        <span>Refresh Data</span>
      </button>
    </div>

    <!-- Approval Feedback Banner -->
    <div v-if="approvalSuccessMsg" class="alert alert-success" role="status" style="margin-bottom: 1rem">
      <div class="flex items-center justify-between">
        <span><AppIcon name="check-circle" :size="16" /> {{ approvalSuccessMsg }}</span>
        <button type="button" class="btn btn-sm" @click="approvalSuccessMsg = null">Dismiss</button>
      </div>
    </div>

    <!-- Prominent Pending Offer Approval Queue (1-Click Advisor Validation) -->
    <div v-if="store.stats.pendingApprovalCount > 0" class="pending-offers-queue-box">
      <div class="queue-header">
        <div>
          <h3 class="m-0 text-sm font-bold text-amber-900 flex items-center gap-1.5">
            <AppIcon name="alert-circle" :size="18" />
            <span>Action Required: {{ store.stats.pendingApprovalCount }} Internship Offer(s) Awaiting Advisor Approval</span>
          </h3>
          <p class="m-0 text-xs text-amber-800 mt-0.5">
            ITC Rule: Students cannot formally accept an internship offer until their faculty advisor verifies the company & engineering role.
          </p>
        </div>
        <button
          class="btn btn-sm"
          type="button"
          @click="setStatusFilter('OFFER')"
        >
          Filter All Offers ({{ store.stats.offer }})
        </button>
      </div>

      <div v-if="pendingOfferItems.length > 0" class="queue-cards-list">
        <div
          v-for="offerApp in pendingOfferItems"
          :key="offerApp.id"
          class="queue-offer-item"
        >
          <div class="entity-cell">
            <div class="entity-avatar" style="background: #b45309; color: #fff">
              {{ getStudentInitial(offerApp.studentName) }}
            </div>
            <div>
              <div class="font-bold text-slate-900 text-sm">
                {{ offerApp.studentName }} → {{ offerApp.company }} ({{ offerApp.position }})
              </div>
              <div class="text-xs text-slate-600">
                Applied {{ offerApp.appliedAt }}
                <template v-if="offerApp.cvFileName"> · CV: <strong>{{ offerApp.cvFileName }}</strong></template>
                <template v-if="offerApp.notes"> · "{{ offerApp.notes }}"</template>
              </div>
            </div>
          </div>

          <div class="flex items-center gap-2">
            <button
              type="button"
              class="btn btn-sm btn-primary"
              style="background: #15803d; border-color: #15803d"
              :disabled="approvingId === offerApp.id || store.saving"
              @click="handleQuickApproveOffer(offerApp.id, offerApp.company, offerApp.studentName)"
            >
              <AppIcon name="shield-check" :size="14" />
              <span>{{ approvingId === offerApp.id ? 'Approving...' : 'Approve Offer Now' }}</span>
            </button>
            <RouterLink :to="`/applications/${offerApp.id}`" class="btn btn-sm">
              <span>Inspect & Comment</span>
            </RouterLink>
          </div>
        </div>
      </div>
    </div>

    <!-- Overview Metrics Grid (PMS Style) -->
    <div class="metrics-grid">
      <div class="metric-card">
        <div class="metric-header">
          <span class="metric-label">Assigned Cohort</span>
          <span class="metric-icon" style="background: #eef2ff; color: #1e2974">
            <AppIcon name="account-group" :size="18" />
          </span>
        </div>
        <div class="metric-value">{{ totalStudents }} <span class="hint" style="font-size: 0.9rem">Students</span></div>
        <div class="metric-sub">{{ store.stats.total }} total applications submitted</div>
      </div>

      <div class="metric-card">
        <div class="metric-header">
          <span class="metric-label">Offer / Placement Rate</span>
          <span class="metric-icon" style="background: #f0fdf4; color: #15803d">
            <AppIcon name="school" :size="18" />
          </span>
        </div>
        <div class="metric-value">{{ placementPercent }}%</div>
        <div class="metric-sub">{{ placedStudents }} of {{ totalStudents }} students with offer/placed</div>
      </div>

      <div class="metric-card">
        <div class="metric-header">
          <span class="metric-label">Active Interviews</span>
          <span class="metric-icon" style="background: #eff6ff; color: #2563eb">
            <AppIcon name="briefcase" :size="18" />
          </span>
        </div>
        <div class="metric-value">{{ store.stats.interview }}</div>
        <div class="metric-sub">Interviewing in companies</div>
      </div>

      <div class="metric-card">
        <div class="metric-header">
          <span class="metric-label">At-Risk Students</span>
          <span class="metric-icon" style="background: #fef2f2; color: #dc2626">
            <AppIcon name="alert-circle" :size="18" />
          </span>
        </div>
        <div class="metric-value">
          <span :style="{ color: atRiskStudents > 0 ? 'var(--color-danger)' : 'var(--color-success)' }">
            {{ atRiskStudents }}
          </span>
        </div>
        <div class="metric-sub">
          <span v-if="atRiskStudents > 0">Students with 0 applications</span>
          <span v-else>All students active</span>
        </div>
      </div>
    </div>

    <!-- Student Avatar Selector Row -->
    <div v-if="store.assignedStudents && store.assignedStudents.length > 0" style="margin-bottom: 1.15rem">
      <div class="hint" style="font-size: 0.75rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 0.45rem">
        Filter Applications by Supervised Student:
      </div>
      <div class="chip-row">
        <button
          type="button"
          class="chip-btn"
          :class="{ active: store.selectedStudentId === null }"
          @click="setStudentFilter(null)"
        >
          <span>All Students</span>
          <span class="chip-badge">{{ totalStudents }}</span>
        </button>

        <button
          v-for="student in store.assignedStudents"
          :key="student.id"
          type="button"
          class="chip-btn"
          :class="{ active: store.selectedStudentId === student.id }"
          @click="setStudentFilter(student.id)"
        >
          <span v-if="student.hasPendingOffer" class="chip-alert" title="Offer needs approval"></span>
          <span><AppIcon name="account-school" :size="15" /> {{ student.fullName }}</span>
          <span class="chip-badge">{{ student.totalApplications }}</span>
        </button>
      </div>
    </div>

    <!-- Unified PMS Panel -->
    <div class="pms-panel">
      <!-- Toolbar: Status Tabs on Left, Search on Right -->
      <div class="pms-panel-toolbar">
        <div class="pms-tabs">
          <button
            type="button"
            class="pms-tab-btn"
            :class="{ active: store.statusFilter === '' }"
            @click="setStatusFilter('')"
          >
            <span>All Statuses</span>
            <span class="pms-tab-badge">{{ store.stats.total }}</span>
          </button>

          <button
            type="button"
            class="pms-tab-btn"
            :class="{ active: store.statusFilter === 'APPLIED' }"
            @click="setStatusFilter('APPLIED')"
          >
            <span>Applied</span>
            <span class="pms-tab-badge">{{ store.stats.applied }}</span>
          </button>

          <button
            type="button"
            class="pms-tab-btn"
            :class="{ active: store.statusFilter === 'INTERVIEW' }"
            @click="setStatusFilter('INTERVIEW')"
          >
            <span>Interview</span>
            <span class="pms-tab-badge">{{ store.stats.interview }}</span>
          </button>

          <button
            type="button"
            class="pms-tab-btn"
            :class="{ active: store.statusFilter === 'OFFER' }"
            @click="setStatusFilter('OFFER')"
          >
            <span>Offer</span>
            <span class="pms-tab-badge">{{ store.stats.offer }}</span>
          </button>

          <button
            type="button"
            class="pms-tab-btn"
            :class="{ active: store.statusFilter === 'ACCEPTED' }"
            @click="setStatusFilter('ACCEPTED')"
          >
            <span>Accepted</span>
            <span class="pms-tab-badge">{{ store.stats.accepted }}</span>
          </button>

          <button
            type="button"
            class="pms-tab-btn"
            :class="{ active: store.statusFilter === 'REJECTED' }"
            @click="setStatusFilter('REJECTED')"
          >
            <span>Rejected</span>
            <span class="pms-tab-badge">{{ store.stats.rejected }}</span>
          </button>
        </div>

        <div class="pms-search-row">
          <div class="pms-search-input-wrap">
            <span class="pms-search-icon">
              <AppIcon name="magnify" :size="16" />
            </span>
            <input
              v-model="store.search"
              type="text"
              class="pms-search-input"
              placeholder="Search student, company, or position..."
              aria-label="Search student, company, or position"
            />
            <button
              v-if="store.search"
              type="button"
              class="pms-search-clear"
              aria-label="Clear search"
              @click="store.search = ''"
            >
              <AppIcon name="close" :size="14" />
            </button>
          </div>

          <select
            v-model="store.statusFilter"
            class="pms-select"
            aria-label="Filter by status"
          >
            <option v-for="opt in statusOptions" :key="opt.label" :value="opt.value">
              {{ opt.label }}
            </option>
          </select>
        </div>
      </div>

      <!-- State: Loading -->
      <div v-if="store.loading" class="state-box" style="margin: 2rem; border-style: none">
        Loading assigned students' applications...
      </div>

      <!-- State: Error -->
      <div v-else-if="store.error" class="alert alert-error" role="alert" style="margin: 1.5rem">
        <p>{{ store.error }}</p>
        <button class="btn btn-sm" type="button" @click="store.fetchList()">Retry</button>
      </div>

      <!-- State: Empty -->
      <div
        v-else-if="store.items.length === 0"
        class="state-box"
        style="margin: 3rem 1.5rem; border-style: none"
      >
        <div style="font-size: 2.2rem; margin-bottom: 0.5rem; color: #94a3b8">
          <AppIcon name="folder-open" :size="40" />
        </div>
        <p v-if="store.search || store.statusFilter || store.selectedStudentId" style="font-weight: 600; color: #0f172a">
          No student applications match your current filters.
        </p>
        <p v-else style="font-weight: 600; color: #0f172a">
          None of your assigned students have submitted applications yet.
        </p>
        <div style="margin-top: 1rem">
          <button
            v-if="store.search || store.statusFilter || store.selectedStudentId"
            class="btn btn-sm"
            type="button"
            @click="store.resetFilters()"
          >
            Clear filters
          </button>
        </div>
      </div>

      <!-- Table of Applications -->
      <template v-else>
        <div class="pms-table-wrap">
          <table class="pms-table">
            <thead>
              <tr>
                <th>Student</th>
                <th>Company & Position</th>
                <th>Applied Date</th>
                <th>Current Stage & Lifecycle</th>
                <th style="text-align: right">Action</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="application in store.items"
                :key="application.id"
                class="clickable"
                @click="openDetail(application.id)"
              >
                <td>
                  <div class="entity-cell">
                    <div class="entity-avatar">
                      {{ getStudentInitial(application.studentName) }}
                    </div>
                    <div class="entity-meta">
                      <span class="entity-name">{{ application.studentName }}</span>
                      <span class="entity-sub">Student ID: {{ application.studentId }}</span>
                    </div>
                  </div>
                </td>
                <td>
                  <div class="entity-meta">
                    <RouterLink
                      :to="`/applications/${application.id}`"
                      class="entity-name"
                      @click.stop
                    >
                      {{ application.company }}
                    </RouterLink>
                    <span class="entity-sub">{{ application.position }}</span>
                  </div>
                </td>
                <td>
                  <div class="date-primary">{{ application.appliedAt }}</div>
                  <div class="date-relative">{{ formatRelativeDate(application.appliedAt) }}</div>
                </td>
                <td>
                  <div class="badge-group">
                    <StatusBadge :status="application.status" />
                    <span
                      v-if="(application.status === 'OFFER' && application.approvedById) || application.status === 'ACCEPTED'"
                      class="meta-pill"
                      style="color: #15803d; border-color: #86efac; background: #f0fdf4"
                    >
                      Approved <AppIcon name="check" :size="12" />
                    </span>
                    <span
                      v-else-if="application.status === 'OFFER' && !application.approvedById"
                      class="meta-pill"
                      style="color: #b45309; border-color: #fde047; background: #fefce8"
                    >
                      Needs Approval <AppIcon name="alert-circle" :size="12" />
                    </span>

                    <RouterLink
                      v-if="application.approvedById !== null || application.status === 'ACCEPTED'"
                      :to="`/advisor/reports?studentId=${application.studentId}`"
                      class="meta-pill"
                      style="color: #1e2974; border-color: #c7d2fe; background: #eef2ff; text-decoration: none; font-weight: 600"
                      title="Track student company tasks, meetings & final report"
                      @click.stop
                    >
                      <AppIcon name="clipboard-text" :size="12" /> Active Internship — Track Tasks & Meetings
                    </RouterLink>

                    <span v-if="application.cvFileName" class="meta-pill" title="CV uploaded">
                      <AppIcon name="paperclip" :size="13" /> CV
                    </span>

                    <span
                      v-if="application.commentsCount && application.commentsCount > 0"
                      class="meta-pill"
                      title="Advisor/student comments"
                    >
                      <AppIcon name="comment-text" :size="13" /> {{ application.commentsCount }}
                    </span>
                  </div>
                </td>
                <td style="text-align: right">
                  <div class="inline-flex items-center gap-1.5">
                    <button
                      v-if="application.status === 'OFFER' && !application.approvedById"
                      type="button"
                      class="btn btn-sm btn-primary"
                      style="background: #15803d; border-color: #15803d"
                      :disabled="approvingId === application.id || store.saving"
                      @click.stop="handleQuickApproveOffer(application.id, application.company, application.studentName)"
                    >
                      <AppIcon name="check" :size="13" />
                      <span>Approve</span>
                    </button>
                    <RouterLink
                      class="btn btn-sm"
                      :class="{ 'btn-primary': application.status === 'OFFER' && !application.approvedById }"
                      :to="`/applications/${application.id}`"
                      @click.stop
                    >
                      <span>{{ application.status === 'OFFER' && !application.approvedById ? 'Review' : 'Details' }}</span>
                      <AppIcon name="arrow-right" :size="14" />
                    </RouterLink>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Integrated Panel Footer Pagination -->
        <div class="pms-pagination">
          <div>
            Showing {{ store.items.length }} of {{ store.total }} records (Page {{ store.page }} of {{ store.totalPages }})
          </div>
          <div class="actions" style="margin-top: 0">
            <button
              class="btn btn-sm"
              type="button"
              :disabled="store.page <= 1"
              @click="goToPage(store.page - 1)"
            >
              Previous
            </button>
            <button
              class="btn btn-sm"
              type="button"
              :disabled="store.page >= store.totalPages"
              @click="goToPage(store.page + 1)"
            >
              Next
            </button>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.pending-offers-queue-box {
  background: #fffbeb;
  border: 1px solid #fde047;
  border-radius: 12px;
  padding: 1rem 1.15rem;
  margin-bottom: 1.15rem;
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.queue-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
}

.queue-cards-list {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.queue-offer-item {
  background: #ffffff;
  border: 1px solid #fde68a;
  border-radius: 8px;
  padding: 0.7rem 0.9rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
}
</style>
