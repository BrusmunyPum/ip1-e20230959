<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { RouterLink } from 'vue-router'
import AppIcon from '../components/AppIcon.vue'
import { useApplicationsStore } from '../stores/applications'
import { useAuthStore } from '../stores/auth'
import { useInternshipStore } from '../stores/internship'

const auth = useAuthStore()
const appStore = useApplicationsStore()
const internshipStore = useInternshipStore()

const isStudent = computed(() => auth.user?.role === 'STUDENT')
const isAdvisor = computed(() => auth.user?.role === 'ADVISOR')
const studentCode = computed(() => {
  if (!auth.user) return '—'
  if (auth.user.email.includes('brusmuny')) return 'e20230959'
  return `ITC-I4-${String(auth.user.id).padStart(4, '0')}`
})

const quotaPercent = computed(() =>
  Math.min(100, Math.round((appStore.activeCount / 5) * 100)),
)

const currentPlacementCompany = computed(() => {
  const source = appStore.allItems.length > 0 ? appStore.allItems : appStore.items
  const accepted = source.find((a) => a.status === 'ACCEPTED')
  if (accepted) return `${accepted.company} (${accepted.position})`
  const approvedOffer = source.find(
    (a) => a.status === 'OFFER' && a.approvedById !== null,
  )
  if (approvedOffer) return `${approvedOffer.company} (Approved Offer)`
  if (internshipStore.myReport?.company) {
    return `${internshipStore.myReport.company} (${internshipStore.myReport.position})`
  }
  return 'Searching for Placement'
})

const reportsUnderReviewCount = computed(
  () =>
    internshipStore.advisorSupervisedReports.filter((r) => r.defenseStatus === 'UNDER_REVIEW')
      .length,
)

const clearedForDefenseCount = computed(
  () =>
    internshipStore.advisorSupervisedReports.filter(
      (r) => r.defenseStatus === 'CLEARED_FOR_DEFENSE',
    ).length,
)

onMounted(() => {
  if (appStore.allItems.length === 0) {
    void appStore.fetchList()
  }
})
</script>

<template>
  <div class="page">
    <div v-if="auth.user" class="profile-container">
      <!-- Top PMS Cover Banner + Overlapping Avatar + Role Badge + Institution Info -->
      <section class="profile-banner-card">
        <div class="profile-cover" :class="{ 'advisor-cover': isAdvisor }">
          <div class="cover-pattern"></div>
          <div class="cover-chip">
            <AppIcon name="school" :size="14" />
            <span>AY 2026-2027 · ITC I4-GIC</span>
          </div>
        </div>

        <div class="profile-identity-bar">
          <div class="profile-avatar-wrap">
            <div class="profile-avatar-lg">
              {{ auth.user.fullName.charAt(0) }}
            </div>
            <span class="profile-online-dot" title="Active Session"></span>
          </div>

          <div class="profile-identity-info">
            <div class="profile-name-row">
              <h2 class="profile-fullname">{{ auth.user.fullName }}</h2>
              <span class="role-badge" :class="auth.user.role.toLowerCase()">
                {{
                  isAdvisor
                    ? 'Academic Internship Supervisor & Defense Jury Member'
                    : 'I4-GIC Software Engineering Student'
                }}
              </span>
            </div>
            <p class="profile-institution">
              Institute of Technology of Cambodia · Faculty of Génie Informatique et Communication (I4-GIC)
            </p>
            <div class="profile-meta-pills">
              <span class="meta-pill">
                <AppIcon name="email" :size="13" />
                <span>{{ auth.user.email }}</span>
              </span>
              <span v-if="isStudent" class="meta-pill">
                <AppIcon name="account-school" :size="13" />
                <span>Student ID: {{ studentCode }}</span>
              </span>
              <span v-if="isStudent" class="meta-pill">
                <AppIcon name="school" :size="13" />
                <span>Advisor: {{ auth.user.advisorName ?? 'Mr. CHUN Thavorac' }}</span>
              </span>
              <span v-else class="meta-pill">
                <AppIcon name="building" :size="13" />
                <span>Department: GIC (Software Engineering)</span>
              </span>
            </div>
          </div>

          <div class="profile-identity-actions">
            <RouterLink
              v-if="isStudent"
              to="/reports"
              class="btn btn-primary btn-sm"
            >
              <AppIcon name="file-document" :size="15" />
              <span>My Report &amp; Defense</span>
            </RouterLink>
            <RouterLink
              v-else
              to="/advisor/reports"
              class="btn btn-primary btn-sm"
            >
              <AppIcon name="school" :size="15" />
              <span>Supervision &amp; Defense Queue</span>
            </RouterLink>
          </div>
        </div>
      </section>

      <!-- STUDENT PROFILE WORKSPACE -->
      <div v-if="isStudent" class="profile-grid">
        <!-- Left: Personal & Academic Details + CV & Quota -->
        <section class="card profile-panel">
          <div class="panel-head">
            <h2 class="panel-title">
              <AppIcon name="account" :size="18" />
              <span>Personal &amp; Academic Credentials</span>
            </h2>
            <span class="panel-tag">Verified Student</span>
          </div>

          <dl class="profile-dl">
            <dt>Full Name</dt>
            <dd><strong>{{ auth.user.fullName }}</strong></dd>

            <dt>ITC Institutional Email</dt>
            <dd>{{ auth.user.email }}</dd>

            <dt>Student ID</dt>
            <dd><code>{{ studentCode }}</code></dd>

            <dt>Academic Program</dt>
            <dd>I4-GIC Software Engineering (Year 4, Semester 1)</dd>

            <dt>Assigned Faculty Advisor</dt>
            <dd>
              <strong>{{ auth.user.advisorName ?? 'Mr. CHUN Thavorac' }}</strong>
            </dd>

            <dt>Default Resume / CV Profile</dt>
            <dd>
              <span class="cv-ready-badge">
                <AppIcon name="file-document" :size="13" />
                <span>ITC-I4-CV-{{ auth.user.fullName.replace(/\s+/g, '') }}.pdf (Ready)</span>
              </span>
            </dd>
          </dl>

          <div class="quota-box">
            <div class="flex justify-between items-center text-xs mb-1">
              <span class="font-bold text-slate-700">Active Application Quota (Rule BR-1)</span>
              <strong>{{ appStore.activeCount }} / 5 Active</strong>
            </div>
            <div class="quota-meter">
              <div
                class="quota-fill"
                :class="{
                  warning: appStore.activeCount === 4,
                  full: appStore.activeCount >= 5,
                }"
                :style="{ width: `${quotaPercent}%` }"
              ></div>
            </div>
            <p class="text-xs text-slate-500 mt-1 mb-0">
              Maximum 5 concurrent active applications (Applied, Interview, or Offer) permitted per student.
            </p>
          </div>
        </section>

        <!-- Right: My Internship Lifecycle Summary Card -->
        <section class="card profile-panel">
          <div class="panel-head">
            <h2 class="panel-title">
              <AppIcon name="shield-check" :size="18" />
              <span>My Internship Lifecycle Summary</span>
            </h2>
            <span class="panel-tag">End-to-End Progress</span>
          </div>

          <div class="lifecycle-stats-grid">
            <div class="lifecycle-stat-box">
              <span class="stat-box-label">Current Placement Company</span>
              <strong class="stat-box-val text-sm">{{ currentPlacementCompany }}</strong>
            </div>

            <div class="lifecycle-stat-box">
              <span class="stat-box-label">Company Tasks Logged</span>
              <strong class="stat-box-val">{{ internshipStore.myWorkLogs.length }} Weekly Tasks</strong>
            </div>

            <div class="lifecycle-stat-box">
              <span class="stat-box-label">Advisor Supervision Meetings</span>
              <strong class="stat-box-val">
                {{ internshipStore.myMeetings.length }} / 1+ Required
              </strong>
            </div>

            <div class="lifecycle-stat-box">
              <span class="stat-box-label">School Defense Status</span>
              <strong
                class="stat-box-val text-sm"
                :style="{
                  color:
                    internshipStore.myReport?.defenseStatus === 'CLEARED_FOR_DEFENSE'
                      ? '#15803d'
                      : '#1e2974',
                }"
              >
                {{ internshipStore.myReport?.defenseStatus ?? 'IN_PROGRESS' }}
              </strong>
            </div>
          </div>

          <div class="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 mt-3">
            <strong>School Defense &amp; Report Requirement:</strong>
            <p class="mt-1 mb-0 leading-relaxed">
              During your internship, log your company tasks weekly and meet with your advisor
              <strong>1 or more times</strong> to review your progress. At the end of the internship, your advisor evaluates your work against ITC school requirements to clear you for defense and final report submission.
            </p>
          </div>

          <div class="flex gap-2 mt-3 pt-2 border-t">
            <RouterLink to="/applications" class="btn btn-sm">
              <AppIcon name="clipboard-text" :size="14" />
              <span>Go to Applications</span>
            </RouterLink>
            <RouterLink to="/reports" class="btn btn-primary btn-sm">
              <AppIcon name="file-document" :size="14" />
              <span>Go to Report &amp; Defense</span>
            </RouterLink>
          </div>
        </section>
      </div>

      <!-- ADVISOR PROFILE WORKSPACE -->
      <div v-else class="profile-grid">
        <!-- Left: Faculty & Department Details + Quick Cohort Stats -->
        <section class="card profile-panel">
          <div class="panel-head">
            <h2 class="panel-title">
              <AppIcon name="account" :size="18" />
              <span>Faculty &amp; Department Details</span>
            </h2>
            <span class="panel-tag">GIC Faculty</span>
          </div>

          <dl class="profile-dl">
            <dt>Full Name</dt>
            <dd><strong>{{ auth.user.fullName }}</strong></dd>

            <dt>Faculty Email</dt>
            <dd>{{ auth.user.email }}</dd>

            <dt>Department</dt>
            <dd>Génie Informatique et Communication (GIC)</dd>

            <dt>Academic Role</dt>
            <dd>Academic Internship Supervisor &amp; Defense Jury Member</dd>

            <dt>Academic Cohort</dt>
            <dd>Year 4 Software Engineering (AY 2026-2027)</dd>
          </dl>

          <div class="lifecycle-stats-grid mt-3">
            <div class="lifecycle-stat-box">
              <span class="stat-box-label">Supervised Students</span>
              <strong class="stat-box-val">{{ appStore.assignedStudents.length }}</strong>
            </div>
            <div class="lifecycle-stat-box">
              <span class="stat-box-label">Pending Offer Approvals</span>
              <strong class="stat-box-val" style="color: #b45309">
                {{ appStore.stats.pendingApprovalCount }}
              </strong>
            </div>
            <div class="lifecycle-stat-box">
              <span class="stat-box-label">Reports Under Review</span>
              <strong class="stat-box-val" style="color: #2563eb">
                {{ reportsUnderReviewCount }}
              </strong>
            </div>
            <div class="lifecycle-stat-box">
              <span class="stat-box-label">Cleared for Defense</span>
              <strong class="stat-box-val" style="color: #15803d">
                {{ clearedForDefenseCount }}
              </strong>
            </div>
          </div>
        </section>

        <!-- Right: Department Supervision Rules & School Requirements Card -->
        <section class="card profile-panel">
          <div class="panel-head">
            <h2 class="panel-title">
              <AppIcon name="shield-check" :size="18" />
              <span>Department Supervision Rules &amp; School Requirements</span>
            </h2>
            <span class="panel-tag">ITC Policy</span>
          </div>

          <div class="rules-list">
            <div class="rule-item">
              <div class="rule-badge">BR-1</div>
              <div>
                <strong>Max 5 Active Applications per Student</strong>
                <p>Students may maintain at most 5 active applications (Applied, Interview, Offer) simultaneously.</p>
              </div>
            </div>

            <div class="rule-item">
              <div class="rule-badge">BR-3</div>
              <div>
                <strong>Mandatory Advisor Offer Approval before Acceptance</strong>
                <p>Students cannot accept a company offer until the faculty advisor vets and approves the position.</p>
              </div>
            </div>

            <div class="rule-item">
              <div class="rule-badge">BR-8</div>
              <div>
                <strong>Company Work Tracking &amp; 1+ Supervision Meetings</strong>
                <p>Advisors monitor student company tasks during the internship and hold 1 or more supervision meetings to review progress.</p>
              </div>
            </div>

            <div class="rule-item">
              <div class="rule-badge">BR-9</div>
              <div>
                <strong>End-of-Internship Evaluation &amp; Defense Clearance</strong>
                <p>Advisors review final internship reports against school requirements and issue official clearance for jury defense.</p>
              </div>
            </div>
          </div>

          <div class="flex gap-2 mt-3 pt-2 border-t">
            <RouterLink to="/advisor/students" class="btn btn-sm">
              <AppIcon name="account-group" :size="14" />
              <span>View Supervised Students</span>
            </RouterLink>
            <RouterLink to="/advisor/reports" class="btn btn-primary btn-sm">
              <AppIcon name="school" :size="14" />
              <span>Evaluate Reports &amp; Defense</span>
            </RouterLink>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>

<style scoped>
.profile-container {
  max-width: 1180px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.profile-banner-card {
  background: #ffffff;
  border: 1px solid var(--color-border);
  border-radius: 14px;
  overflow: hidden;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
}

.profile-cover {
  height: 110px;
  background: linear-gradient(125deg, #1e2974 0%, #2563eb 60%, #0ea5e9 100%);
  position: relative;
  display: flex;
  align-items: flex-start;
  justify-content: flex-end;
  padding: 0.85rem 1.25rem;
}

.profile-cover.advisor-cover {
  background: linear-gradient(125deg, #0f172a 0%, #1e2974 60%, #3b82f6 100%);
}

.cover-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  background: rgba(255, 255, 255, 0.18);
  backdrop-filter: blur(6px);
  color: #ffffff;
  font-size: 0.75rem;
  font-weight: 700;
  padding: 0.3rem 0.7rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.25);
}

.profile-identity-bar {
  padding: 0 1.5rem 1.35rem;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 1rem;
  margin-top: -32px;
}

.profile-avatar-wrap {
  position: relative;
  flex-shrink: 0;
}

.profile-avatar-lg {
  width: 76px;
  height: 76px;
  border-radius: 18px;
  background: #1e2974;
  color: #ffffff;
  border: 4px solid #ffffff;
  box-shadow: 0 6px 16px rgba(15, 23, 42, 0.15);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.85rem;
  font-weight: 800;
}

.profile-online-dot {
  position: absolute;
  bottom: 4px;
  right: 4px;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: #10b981;
  border: 2.5px solid #ffffff;
}

.profile-identity-info {
  flex: 1;
  min-width: 260px;
  padding-top: 36px;
}

.profile-name-row {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  flex-wrap: wrap;
}

.profile-fullname {
  margin: 0;
  font-size: 1.35rem;
  font-weight: 800;
  color: #0f172a;
}

.profile-institution {
  margin: 0.2rem 0 0.6rem;
  font-size: 0.85rem;
  color: #475569;
  font-weight: 500;
}

.profile-meta-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.profile-identity-actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.profile-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1.25rem;
  align-items: start;
}

@media (max-width: 900px) {
  .profile-grid {
    grid-template-columns: 1fr;
  }
}

.profile-panel {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 0.65rem;
  border-bottom: 1px solid #f1f5f9;
}

.panel-title {
  margin: 0;
  font-size: 1rem;
  font-weight: 700;
  color: #0f172a;
  display: flex;
  align-items: center;
  gap: 0.45rem;
}

.panel-tag {
  font-size: 0.7rem;
  font-weight: 700;
  background: #eef2ff;
  color: #1e2974;
  padding: 0.15rem 0.55rem;
  border-radius: 999px;
}

.profile-dl {
  display: grid;
  grid-template-columns: max-content 1fr;
  gap: 0.65rem 1.5rem;
  margin: 0;
  font-size: 0.875rem;
}

@media (max-width: 540px) {
  .profile-dl {
    grid-template-columns: 1fr;
    gap: 0.2rem;
  }
  .profile-dl dd {
    margin-bottom: 0.6rem;
  }
}

.profile-dl dt {
  font-weight: 600;
  color: #64748b;
}

.profile-dl dd {
  margin: 0;
  color: #0f172a;
}

.cv-ready-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  background: #f0fdf4;
  border: 1px solid #86efac;
  color: #15803d;
  font-size: 0.75rem;
  font-weight: 600;
  padding: 0.15rem 0.5rem;
  border-radius: 6px;
}

.quota-box {
  margin-top: 0.5rem;
  padding: 0.85rem;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
}

.lifecycle-stats-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 0.75rem;
}

.lifecycle-stat-box {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 0.75rem 0.85rem;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.stat-box-label {
  font-size: 0.7rem;
  font-weight: 600;
  color: #64748b;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.stat-box-val {
  font-size: 1.05rem;
  font-weight: 800;
  color: #0f172a;
}

.rules-list {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.rule-item {
  display: flex;
  align-items: flex-start;
  gap: 0.65rem;
  padding: 0.65rem 0.75rem;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
}

.rule-badge {
  background: #1e2974;
  color: #ffffff;
  font-size: 0.68rem;
  font-weight: 800;
  padding: 0.15rem 0.45rem;
  border-radius: 4px;
  flex-shrink: 0;
  margin-top: 2px;
}

.rule-item strong {
  display: block;
  font-size: 0.825rem;
  color: #0f172a;
}

.rule-item p {
  margin: 0.15rem 0 0;
  font-size: 0.76rem;
  color: #475569;
  line-height: 1.4;
}
</style>
