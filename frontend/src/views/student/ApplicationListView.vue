<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { ApiError } from '../../api/client'
import AppIcon from '../../components/AppIcon.vue'
import StatusBadge from '../../components/StatusBadge.vue'
import { useApplicationList } from '../../composables/useApplicationList'
import { useAuthStore } from '../../stores/auth'
import { useInternshipStore } from '../../stores/internship'

const { store, statusOptions, setStatusFilter, goToPage, openDetail } = useApplicationList()
const auth = useAuthStore()
const internshipStore = useInternshipStore()

const actionError = ref('')
const actionNotice = ref('')

const quotaPercent = computed(() => Math.min(100, Math.round((store.activeCount / 5) * 100)))
const quotaClass = computed(() => {
  if (store.activeCount >= 5) return 'full'
  if (store.activeCount >= 4) return 'warning'
  return ''
})

const unfilteredItems = computed(() =>
  store.allItems.length > 0 ? store.allItems : store.items,
)

const acceptedPlacement = computed(
  () => unfilteredItems.value.find((app) => app.status === 'ACCEPTED') ?? null,
)

const approvedOffer = computed(
  () =>
    unfilteredItems.value.find(
      (app) => app.status === 'OFFER' && app.approvedById !== null,
    ) ?? null,
)

const activePlacementOrOffer = computed(
  () => acceptedPlacement.value ?? approvedOffer.value,
)

const currentJourneyStep = computed(() => {
  if (internshipStore.myReport?.defenseStatus === 'CLEARED_FOR_DEFENSE') return 5
  if (internshipStore.myReport && internshipStore.myReport.defenseStatus !== 'NOT_SUBMITTED') return 4
  if (acceptedPlacement.value || internshipStore.myWorkLogs.length > 0 || internshipStore.myMeetings.length > 0) return 3
  if (approvedOffer.value || store.stats.offer > 0) return 2
  return 1
})

async function handleQuickAccept(id: number): Promise<void> {
  actionError.value = ''
  actionNotice.value = ''
  try {
    await store.acceptOffer(id)
    await store.fetchList()
    actionNotice.value = 'Approved offer accepted! Your internship placement is now active.'
  } catch (err) {
    actionError.value = err instanceof ApiError ? err.message : 'Unable to accept offer'
  }
}

function getInitial(name: string): string {
  return name.trim().charAt(0).toUpperCase() || 'B'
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
    <!-- Primary Workspace Actions -->
    <div class="page-actions-bar">
      <RouterLink to="/companies" class="btn btn-sm" title="Browse ITC Partner Companies">
        <AppIcon name="building" :size="15" />
        <span>Partner Companies</span>
      </RouterLink>
      <RouterLink to="/applications/new" class="btn btn-primary btn-sm">
        <AppIcon name="plus" :size="15" />
        <span>New Application</span>
      </RouterLink>
    </div>

    <!-- End-to-End 5-Stage Internship Journey Banner -->
    <section class="journey-banner" aria-label="Internship Lifecycle Workflow">
      <div class="journey-banner-header">
        <span class="journey-badge">ITC I4-GIC WORKFLOW</span>
        <span class="journey-caption">
          Complete your internship from application to advisor-verified tasks, supervision meetings (1+), and school defense
        </span>
      </div>
      <div class="journey-steps-grid">
        <div class="journey-step" :class="{ done: currentJourneyStep > 1, active: currentJourneyStep === 1 }">
          <span class="journey-num">1</span>
          <div class="journey-text">
            <strong>Apply &amp; Interview</strong>
            <span>Up to 5 active (BR-1)</span>
          </div>
        </div>

        <div class="journey-step" :class="{ done: currentJourneyStep > 2, active: currentJourneyStep === 2 }">
          <span class="journey-num">2</span>
          <div class="journey-text">
            <strong>Advisor Approves Offer</strong>
            <span>Faculty vetting gate</span>
          </div>
        </div>

        <div class="journey-step" :class="{ done: currentJourneyStep > 3, active: currentJourneyStep === 3 }">
          <span class="journey-num">3</span>
          <div class="journey-text">
            <strong>Company Tasks &amp; Meetings (1+)</strong>
            <span>Weekly work &amp; check-ins</span>
          </div>
        </div>

        <div class="journey-step" :class="{ done: currentJourneyStep > 4, active: currentJourneyStep === 4 }">
          <span class="journey-num">4</span>
          <div class="journey-text">
            <strong>Advisor Final Review</strong>
            <span>Pass &amp; school req check</span>
          </div>
        </div>

        <div class="journey-step" :class="{ done: currentJourneyStep >= 5, active: currentJourneyStep === 5 }">
          <span class="journey-num">5</span>
          <div class="journey-text">
            <strong>School Defense &amp; Report</strong>
            <span>Jury presentation &amp; PDF</span>
          </div>
        </div>
      </div>
    </section>

    <div v-if="actionError" class="alert alert-error" role="alert">{{ actionError }}</div>
    <div v-if="actionNotice" class="alert alert-success">{{ actionNotice }}</div>

    <!-- Prominent Active Internship Placement / Approved Offer Card -->
    <section
      v-if="activePlacementOrOffer"
      class="placement-spotlight-card"
      :class="acceptedPlacement ? 'is-accepted' : 'is-approved-offer'"
    >
      <div class="placement-spotlight-left">
        <div class="placement-avatar">
          {{ getInitial(activePlacementOrOffer.company) }}
        </div>
        <div class="placement-info">
          <div class="placement-badge-row">
            <span v-if="acceptedPlacement" class="placement-pill pill-accepted">
              <AppIcon name="check-circle" :size="13" />
              <span>ACTIVE INTERNSHIP PLACEMENT</span>
            </span>
            <span v-else class="placement-pill pill-offer">
              <AppIcon name="shield-check" :size="13" />
              <span>ADVISOR APPROVED OFFER · READY TO ACCEPT</span>
            </span>
            <span class="placement-advisor-tag">
              Approved by {{ activePlacementOrOffer.approvedByName ?? auth.user?.advisorName ?? 'Mr. CHUN Thavorac' }}
            </span>
          </div>

          <h2 class="placement-company-title">
            {{ activePlacementOrOffer.company }} — {{ activePlacementOrOffer.position }}
          </h2>

          <p class="placement-meta-line">
            <span><strong>Tasks Tracked:</strong> {{ internshipStore.myWorkLogs.length }} weekly logs</span>
            <span>•</span>
            <span><strong>Advisor Meetings:</strong> {{ internshipStore.myMeetings.length }} / 1+ required</span>
            <span>•</span>
            <span>
              <strong>Defense Status:</strong>
              {{ internshipStore.myReport?.defenseStatus === 'CLEARED_FOR_DEFENSE' ? 'Cleared for Defense' : (internshipStore.myReport?.defenseStatus ?? 'In Progress') }}
            </span>
          </p>
        </div>
      </div>

      <div class="placement-spotlight-actions">
        <template v-if="!acceptedPlacement && approvedOffer">
          <button
            type="button"
            class="btn btn-primary btn-sm"
            :disabled="store.saving"
            @click="handleQuickAccept(approvedOffer.id)"
          >
            <AppIcon name="check" :size="15" />
            <span>Accept Approved Offer</span>
          </button>
          <RouterLink :to="`/applications/${approvedOffer.id}`" class="btn btn-sm">
            <span>Track Company Tasks &amp; Meetings</span>
          </RouterLink>
        </template>

        <template v-else-if="acceptedPlacement">
          <RouterLink :to="`/applications/${acceptedPlacement.id}`" class="btn btn-sm">
            <AppIcon name="briefcase" :size="14" />
            <span>Log Weekly Task / Work</span>
          </RouterLink>
          <RouterLink :to="`/reports?tab=meetings`" class="btn btn-sm">
            <AppIcon name="calendar" :size="14" />
            <span>Schedule/Record Advisor Meeting</span>
          </RouterLink>
          <RouterLink to="/reports" class="btn btn-primary btn-sm">
            <AppIcon name="school" :size="14" />
            <span>Go to Final Report &amp; Defense</span>
          </RouterLink>
        </template>
      </div>
    </section>

    <!-- 4 KPI Metric Cards (PMS Style) -->
    <div class="metrics-grid">
      <div class="metric-card">
        <div class="metric-header">
          <span class="metric-label">Active Quota (BR-1)</span>
          <span class="metric-icon" style="background: #eef2ff; color: #1e2974">
            <AppIcon name="chart-bar" :size="18" />
          </span>
        </div>
        <div class="metric-value">{{ store.activeCount }} <span class="hint" style="font-size: 0.9rem">/ 5 slots</span></div>
        <div class="quota-meter">
          <div
            class="quota-fill"
            :class="quotaClass"
            :style="{ width: `${quotaPercent}%` }"
          ></div>
        </div>
        <div class="metric-sub">{{ Math.max(0, 5 - store.activeCount) }} applications remaining</div>
      </div>

      <div class="metric-card">
        <div class="metric-header">
          <span class="metric-label">Interviews in Progress</span>
          <span class="metric-icon" style="background: #fefce8; color: #b45309">
            <AppIcon name="briefcase" :size="18" />
          </span>
        </div>
        <div class="metric-value">{{ store.stats.interview }}</div>
        <div class="metric-sub">Technical / HR screening</div>
      </div>

      <div class="metric-card">
        <div class="metric-header">
          <span class="metric-label">Offers Received</span>
          <span class="metric-icon" style="background: #eff6ff; color: #2563eb">
            <AppIcon name="handshake" :size="18" />
          </span>
        </div>
        <div class="metric-value">{{ store.stats.offer }}</div>
        <div class="metric-sub">
          <span v-if="store.stats.offer > 0 && store.stats.pendingApprovalCount > 0" class="error">
            Waiting advisor approval
          </span>
          <span v-else-if="store.stats.offer > 0" class="hint">Approved &amp; ready to accept</span>
          <span v-else class="hint">No pending offers</span>
        </div>
      </div>

      <div class="metric-card">
        <div class="metric-header">
          <span class="metric-label">Placement Status</span>
          <span class="metric-icon" style="background: #f0fdf4; color: #15803d">
            <AppIcon name="school" :size="18" />
          </span>
        </div>
        <div class="metric-value">
          <span v-if="store.stats.accepted > 0" style="color: var(--color-success); display: inline-flex; align-items: center; gap: 0.25rem">
            Placed <AppIcon name="check" :size="16" />
          </span>
          <span v-else style="color: var(--color-muted)">Searching</span>
        </div>
        <div class="metric-sub">{{ store.stats.total }} total recorded</div>
      </div>
    </div>

    <!-- Unified PMS Content Panel -->
    <div class="pms-panel">
      <!-- Toolbar: Segmented Tabs on Left, Search + Actions on Right -->
      <div class="pms-panel-toolbar">
        <div class="pms-tabs">
          <button
            type="button"
            class="pms-tab-btn"
            :class="{ active: store.statusFilter === '' }"
            @click="setStatusFilter('')"
          >
            <span>All</span>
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
            <AppIcon name="magnify" :size="16" class="pms-search-icon" />
            <input
              v-model="store.search"
              type="text"
              class="pms-search-input"
              placeholder="Search company or position..."
              aria-label="Search company or position"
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
        Loading applications...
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
        <AppIcon name="folder-open" :size="40" style="margin-bottom: 0.5rem; color: #94a3b8" />
        <p v-if="store.search || store.statusFilter" style="font-weight: 600; color: #0f172a">
          No applications match your current search or filter.
        </p>
        <p v-else style="font-weight: 600; color: #0f172a">
          You have not recorded any internship applications yet.
        </p>
        <div style="margin-top: 1rem; display: flex; justify-content: center; gap: 0.5rem">
          <button
            v-if="store.search || store.statusFilter"
            class="btn btn-sm"
            type="button"
            @click="store.resetFilters()"
          >
            Clear filters
          </button>
          <template v-else>
            <RouterLink class="btn btn-primary btn-sm" to="/applications/new">
              + New Application
            </RouterLink>
            <RouterLink class="btn btn-sm" to="/companies">
              Browse Partner Companies
            </RouterLink>
          </template>
        </div>
      </div>

      <!-- Table of Applications -->
      <template v-else>
        <div class="pms-table-wrap">
          <table class="pms-table">
            <thead>
              <tr>
                <th>Company &amp; Position</th>
                <th>Applied Date</th>
                <th>Current Stage &amp; Advisor Gate</th>
                <th>Documents &amp; Supervision</th>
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
                      {{ getInitial(application.company) }}
                    </div>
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
                      v-if="application.status === 'OFFER' && application.approvedById"
                      class="meta-pill"
                      style="color: #15803d; border-color: #86efac; background: #f0fdf4"
                    >
                      Advisor Approved
                    </span>
                    <span
                      v-else-if="application.status === 'OFFER' && !application.approvedById"
                      class="meta-pill"
                      style="color: #b45309; border-color: #fde047; background: #fefce8"
                    >
                      Pending Advisor Review
                    </span>
                    <span
                      v-else-if="application.status === 'ACCEPTED'"
                      class="meta-pill"
                      style="color: #1e2974; border-color: #c7d2fe; background: #eef2ff"
                    >
                      Tasks &amp; Meetings Active
                    </span>
                  </div>
                </td>
                <td>
                  <div class="badge-group">
                    <span v-if="application.cvFileName" class="meta-pill" title="CV uploaded">
                      <AppIcon name="paperclip" :size="13" /> {{ application.cvFileName }}
                    </span>
                    <span v-else class="hint" style="font-size: 0.775rem">No CV</span>

                    <span
                      v-if="application.commentsCount && application.commentsCount > 0"
                      class="meta-pill"
                      title="Advisor/student comments"
                    >
                      <AppIcon name="comment-text" :size="13" /> {{ application.commentsCount }}
                    </span>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Integrated Panel Footer Pagination -->
        <div class="pms-pagination">
          <div>
            Showing {{ store.items.length }} of {{ store.total }} applications (Page {{ store.page }} of {{ store.totalPages }})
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
/* End-to-End 5-Stage Internship Journey Banner */
.journey-banner {
  background: #ffffff;
  border: 1px solid var(--color-border);
  border-radius: 12px;
  padding: 0.9rem 1.15rem;
  margin-bottom: 1.25rem;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.03);
}

.journey-banner-header {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  flex-wrap: wrap;
  margin-bottom: 0.75rem;
}

.journey-badge {
  font-size: 0.68rem;
  font-weight: 800;
  letter-spacing: 0.05em;
  background: #eef2ff;
  color: #1e2974;
  padding: 0.15rem 0.5rem;
  border-radius: 999px;
}

.journey-caption {
  font-size: 0.78rem;
  color: #64748b;
}

.journey-steps-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 0.6rem;
}

@media (max-width: 960px) {
  .journey-steps-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 540px) {
  .journey-steps-grid {
    grid-template-columns: 1fr;
  }
}

.journey-step {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.5rem 0.65rem;
  border-radius: 8px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  transition: all 0.15s ease;
}

.journey-step.done {
  background: #f0fdf4;
  border-color: #bbf7d0;
}

.journey-step.active {
  background: #eef2ff;
  border-color: #818cf8;
  box-shadow: 0 0 0 2px rgba(30, 41, 116, 0.08);
}

.journey-num {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #e2e8f0;
  color: #475569;
  font-size: 0.72rem;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.journey-step.done .journey-num {
  background: #16a34a;
  color: #ffffff;
}

.journey-step.active .journey-num {
  background: #1e2974;
  color: #ffffff;
}

.journey-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.journey-text strong {
  font-size: 0.76rem;
  color: #0f172a;
  line-height: 1.2;
}

.journey-text span {
  font-size: 0.68rem;
  color: #64748b;
  margin-top: 0.1rem;
}

/* Active Placement / Approved Offer Spotlight Card */
.placement-spotlight-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 1rem;
  padding: 1.1rem 1.35rem;
  border-radius: 12px;
  margin-bottom: 1.25rem;
}

.placement-spotlight-card.is-accepted {
  background: linear-gradient(135deg, #f0fdf4 0%, #eff6ff 100%);
  border: 1.5px solid #86efac;
}

.placement-spotlight-card.is-approved-offer {
  background: #eff6ff;
  border: 1.5px solid #93c5fd;
}

.placement-spotlight-left {
  display: flex;
  align-items: flex-start;
  gap: 0.9rem;
  flex: 1;
  min-width: 260px;
}

.placement-avatar {
  width: 44px;
  height: 44px;
  border-radius: 10px;
  background: #1e2974;
  color: #ffffff;
  font-weight: 800;
  font-size: 1.15rem;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.placement-info {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.placement-badge-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.placement-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-size: 0.68rem;
  font-weight: 800;
  padding: 0.15rem 0.55rem;
  border-radius: 999px;
  letter-spacing: 0.03em;
}

.pill-accepted {
  background: #16a34a;
  color: #ffffff;
}

.pill-offer {
  background: #2563eb;
  color: #ffffff;
}

.placement-advisor-tag {
  font-size: 0.74rem;
  color: #1e2974;
  font-weight: 600;
}

.placement-company-title {
  margin: 0.1rem 0 0;
  font-size: 1.05rem;
  font-weight: 700;
  color: #0f172a;
}

.placement-meta-line {
  margin: 0;
  font-size: 0.78rem;
  color: #334155;
  display: flex;
  align-items: center;
  gap: 0.45rem;
  flex-wrap: wrap;
}

.placement-spotlight-actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}
</style>
