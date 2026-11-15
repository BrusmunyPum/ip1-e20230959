<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import AppIcon from './AppIcon.vue'
import { useApplicationsStore } from '../stores/applications'
import { useAuthStore } from '../stores/auth'
import { useInternshipStore } from '../stores/internship'

defineEmits<{
  (e: 'toggle-sidebar'): void
}>()

const auth = useAuthStore()
const appStore = useApplicationsStore()
const internshipStore = useInternshipStore()
const router = useRouter()
const route = useRoute()

const headerRef = ref<HTMLElement | null>(null)
const isUserMenuOpen = ref(false)
const isNotificationOpen = ref(false)

const isStudent = computed(() => auth.user?.role === 'STUDENT')
const isAdvisor = computed(() => auth.user?.role === 'ADVISOR')

const userInitials = computed(() => {
  const name = auth.user?.fullName?.trim()
  if (!name) return 'U'
  const parts = name.split(/\s+/)
  if (parts.length >= 2) {
    return `${parts[0]!.charAt(0)}${parts[parts.length - 1]!.charAt(0)}`.toUpperCase()
  }
  return name.charAt(0).toUpperCase()
})

const currentPageTitle = computed(() => {
  switch (route.name) {
    case 'applications':
    case 'advisor-applications':
      return 'Application'
    case 'application-new':
      return 'New Application'
    case 'application-edit':
      return 'Edit Application'
    case 'application-detail':
      return 'Application Details'
    case 'student-reports':
    case 'advisor-reports':
      return 'Report'
    case 'companies':
      return 'Partner Companies'
    case 'advisor-home':
      return 'Home'
    case 'advisor-students':
      return 'Student'
    case 'advisor-student-detail':
      return 'Student Details'
    case 'advisor-approvals':
      return 'Offer Approvals'
    case 'profile':
      return 'Profile'
    default:
      return 'Dashboard'
  }
})

const backUrl = computed<string | null>(() => {
  switch (route.name) {
    case 'application-new':
    case 'companies':
      return '/applications'
    case 'application-edit':
      return route.params.id ? `/applications/${route.params.id}` : '/applications'
    case 'application-detail':
      return isAdvisor.value ? '/advisor/applications' : '/applications'
    case 'advisor-student-detail':
      return '/advisor/students'
    case 'advisor-approvals':
      return '/advisor/applications'
    default:
      return null
  }
})

interface HeaderBadge {
  text: string
  tone: 'indigo' | 'emerald' | 'amber' | 'rose' | 'slate'
}

const statusBadge = computed<HeaderBadge | null>(() => {
  if (route.name === 'applications' || route.name === 'advisor-applications') {
    if (appStore.stats.total > 0) {
      return { text: `${appStore.stats.total} Total`, tone: 'indigo' }
    }
    return null
  }
  if (route.name === 'advisor-students') {
    const count = appStore.assignedStudents?.length ?? 0
    return count > 0 ? { text: `${count} Cohort`, tone: 'indigo' } : null
  }
  if (route.name === 'advisor-student-detail') {
    const id = Number(route.params.id)
    const student = appStore.assignedStudents.find((s) => s.id === id)
    if (student) {
      return { text: student.fullName, tone: 'slate' }
    }
    return null
  }
  if (route.name === 'advisor-approvals') {
    const pending = appStore.stats.pendingApprovalCount
    return pending > 0
      ? { text: `${pending} Pending`, tone: 'amber' }
      : { text: 'All Clear', tone: 'emerald' }
  }
  if (route.name === 'application-detail' && appStore.selected?.id === Number(route.params.id)) {
    const st = appStore.selected.status
    const toneMap: Record<typeof st, HeaderBadge['tone']> = {
      APPLIED: 'slate',
      INTERVIEW: 'amber',
      OFFER: 'indigo',
      ACCEPTED: 'emerald',
      REJECTED: 'rose',
    }
    return { text: st, tone: toneMap[st] }
  }
  return null
})

interface HeaderNotification {
  id: string
  title: string
  body: string
  severity: 'danger' | 'warning' | 'success' | 'info'
  link: string
}

const notifications = computed<HeaderNotification[]>(() => {
  const list: HeaderNotification[] = []
  const sourceApps = appStore.allItems.length > 0 ? appStore.allItems : appStore.items

  if (isAdvisor.value) {
    for (const app of sourceApps) {
      if (app.status === 'OFFER' && app.approvedById === null) {
        list.push({
          id: `offer-${app.id}`,
          title: `Offer approval needed: ${app.studentName}`,
          body: `${app.company} — ${app.position}`,
          severity: 'warning',
          link: `/applications/${app.id}`,
        })
      }
    }
    for (const rep of internshipStore.advisorSupervisedReports) {
      if (rep.defenseStatus === 'UNDER_REVIEW') {
        list.push({
          id: `report-${rep.id}`,
          title: `Report awaiting evaluation: ${rep.studentName}`,
          body: `${rep.company} — ${rep.reportTitle}`,
          severity: 'info',
          link: `/advisor/reports?studentId=${rep.studentId}`,
        })
      }
    }
  } else if (isStudent.value) {
    for (const app of sourceApps) {
      if (app.status === 'OFFER' && app.approvedById !== null) {
        list.push({
          id: `approved-offer-${app.id}`,
          title: `Offer approved by advisor: ${app.company}`,
          body: `${app.position} — Ready to confirm placement`,
          severity: 'success',
          link: `/applications/${app.id}`,
        })
      }
    }
    const myRep = internshipStore.myReport
    if (myRep?.defenseStatus === 'CLEARED_FOR_DEFENSE') {
      list.push({
        id: `defense-${myRep.id}`,
        title: 'Cleared for ITC Jury Defense',
        body: myRep.defenseDate ? `Defense scheduled: ${myRep.defenseDate}` : myRep.company,
        severity: 'success',
        link: '/reports',
      })
    } else if (myRep?.defenseStatus === 'NEEDS_REVISION') {
      list.push({
        id: `revision-${myRep.id}`,
        title: 'Internship report revision requested',
        body: myRep.advisorComments || 'Open Report Hub to review advisor feedback.',
        severity: 'danger',
        link: '/reports',
      })
    }
  }

  return list
})

const unreadCount = computed(() => notifications.value.length)

function toggleNotification(): void {
  isUserMenuOpen.value = false
  isNotificationOpen.value = !isNotificationOpen.value
}

function toggleUserMenu(): void {
  isNotificationOpen.value = false
  isUserMenuOpen.value = !isUserMenuOpen.value
}

function openNotification(n: HeaderNotification): void {
  isNotificationOpen.value = false
  void router.push(n.link)
}

async function handleLogout(): Promise<void> {
  isUserMenuOpen.value = false
  isNotificationOpen.value = false
  auth.logout()
  await router.push({ name: 'login' })
}

function handleDocumentClick(event: MouseEvent): void {
  if (!headerRef.value) return
  if (!headerRef.value.contains(event.target as Node)) {
    isNotificationOpen.value = false
    isUserMenuOpen.value = false
  }
}

watch(
  () => route.fullPath,
  () => {
    isNotificationOpen.value = false
    isUserMenuOpen.value = false
  },
)

onMounted(() => {
  document.addEventListener('click', handleDocumentClick)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', handleDocumentClick)
})
</script>

<template>
  <header ref="headerRef" class="bms-header">
    <!-- Left: Mobile Sidebar Toggle + Conditional Back Arrow + Page Title + Status Badge -->
    <div class="bms-header-left">
      <button
        type="button"
        class="bms-square-btn bms-mobile-toggle"
        aria-label="Toggle navigation sidebar"
        @click="$emit('toggle-sidebar')"
      >
        <AppIcon name="menu" :size="18" />
      </button>

      <RouterLink
        v-if="backUrl"
        :to="backUrl"
        class="bms-square-btn"
        aria-label="Go back"
        title="Go back"
      >
        <AppIcon name="arrow-left" :size="16" />
      </RouterLink>

      <div class="bms-title-wrap">
        <h1 class="bms-header-title">{{ currentPageTitle }}</h1>
        <span
          v-if="statusBadge"
          class="bms-status-badge"
          :class="`tone-${statusBadge.tone}`"
        >
          {{ statusBadge.text }}
        </span>
      </div>
    </div>

    <!-- Right: Academic Status Pill + Notification Bell Flyout + User Avatar Menu -->
    <div class="bms-header-right">
      <span class="bms-context-pill" title="Academic Term & Program">
        <span class="bms-context-dot"></span>
        <span>AY 2026-2027 · I4-GIC</span>
      </span>

      <!-- Notification Bell -->
      <div class="bms-popover-anchor">
        <button
          type="button"
          class="bms-bell-btn"
          :aria-expanded="isNotificationOpen"
          aria-label="Notifications"
          title="Notifications"
          @click="toggleNotification"
        >
          <AppIcon name="bell" :size="18" />
          <span v-if="unreadCount > 0" class="bms-bell-badge">
            {{ unreadCount > 99 ? '99+' : unreadCount }}
          </span>
        </button>

        <div v-if="isNotificationOpen" class="bms-flyout">
          <div class="bms-flyout-head">
            <span class="bms-flyout-title">Notifications</span>
            <span class="bms-flyout-sub">{{ unreadCount }} active</span>
          </div>

          <div class="bms-flyout-body">
            <template v-if="notifications.length > 0">
              <button
                v-for="item in notifications"
                :key="item.id"
                type="button"
                class="bms-notif-item"
                :class="`sev-${item.severity}`"
                @click="openNotification(item)"
              >
                <div class="bms-notif-content">
                  <p class="bms-notif-title">{{ item.title }}</p>
                  <p class="bms-notif-desc">{{ item.body }}</p>
                </div>
                <AppIcon name="chevron-right" :size="15" class-name="bms-notif-arrow" />
              </button>
            </template>
            <div v-else class="bms-notif-empty">
              <p class="bms-notif-empty-title">No pending notifications</p>
              <p class="bms-notif-empty-sub">
                Offer approvals, advisor feedback, and defense updates appear here.
              </p>
            </div>
          </div>
        </div>
      </div>

      <!-- User Avatar with Presence Dot (separated cleanly like BMS) -->
      <div class="bms-avatar-divider">
        <div class="bms-popover-anchor">
          <button
            type="button"
            class="bms-avatar-btn"
            :aria-expanded="isUserMenuOpen"
            :title="auth.user?.fullName || 'Account'"
            aria-label="Account menu"
            @click="toggleUserMenu"
          >
            <span class="bms-avatar-circle">{{ userInitials }}</span>
            <span class="bms-presence-dot"></span>
          </button>

          <div v-if="isUserMenuOpen" class="bms-account-dropdown">
            <div class="bms-account-head">
              <strong>{{ auth.user?.fullName }}</strong>
              <span class="bms-account-role">
                {{ isAdvisor ? 'Faculty Advisor' : 'Student · I4-GIC' }}
              </span>
              <span class="bms-account-email">{{ auth.user?.email }}</span>
            </div>
            <hr class="bms-dropdown-sep" />
            <RouterLink
              to="/profile"
              class="bms-dropdown-item"
              @click="isUserMenuOpen = false"
            >
              <AppIcon name="account" :size="16" />
              <span>Profile</span>
            </RouterLink>
            <button
              type="button"
              class="bms-dropdown-item bms-logout-item"
              @click="handleLogout"
            >
              <AppIcon name="close" :size="16" />
              <span>Log out</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </header>
</template>

<style scoped>
.bms-header {
  height: 56px;
  background: #ffffff;
  border-bottom: 1px solid rgba(226, 232, 240, 0.85);
  padding: 0 1.5rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  position: sticky;
  top: 0;
  z-index: 45;
  flex-shrink: 0;
  width: 100%;
}

.bms-header-left {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  min-width: 0;
  flex: 1;
  overflow: hidden;
}

.bms-square-btn {
  width: 38px;
  height: 38px;
  border-radius: 11px;
  background: #f8fafc;
  border: 1px solid rgba(226, 232, 240, 0.85);
  color: #475569;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  text-decoration: none;
  transition: background 0.15s ease, color 0.15s ease;
}

.bms-square-btn:hover {
  background: #f1f5f9;
  color: #0f172a;
  text-decoration: none;
}

.bms-mobile-toggle {
  display: none;
}

.bms-title-wrap {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  min-width: 0;
  overflow: hidden;
}

.bms-header-title {
  margin: 0;
  font-size: 1.18rem;
  font-weight: 600;
  color: #1f2937;
  line-height: 1.25;
  letter-spacing: -0.01em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.bms-status-badge {
  display: inline-flex;
  align-items: center;
  padding: 0.16rem 0.6rem;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 600;
  white-space: nowrap;
  flex-shrink: 0;
}

.bms-status-badge.tone-indigo {
  background: #eef2ff;
  color: #1e2974;
}

.bms-status-badge.tone-emerald {
  background: #dcfce7;
  color: #15803d;
}

.bms-status-badge.tone-amber {
  background: #fefce8;
  color: #b45309;
}

.bms-status-badge.tone-rose {
  background: #fef2f2;
  color: #b91c1c;
}

.bms-status-badge.tone-slate {
  background: #f1f5f9;
  color: #475569;
}

.bms-header-right {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex-shrink: 0;
}

.bms-context-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.72rem;
  font-weight: 600;
  color: #15803d;
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  border-radius: 999px;
  padding: 0.25rem 0.65rem;
  white-space: nowrap;
}

.bms-context-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #10b981;
}

.bms-popover-anchor {
  position: relative;
}

.bms-bell-btn {
  position: relative;
  width: 38px;
  height: 38px;
  border-radius: 11px;
  border: none;
  background: transparent;
  color: #64748b;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease;
}

.bms-bell-btn:hover {
  background: #f1f5f9;
  color: #1f2937;
}

.bms-bell-badge {
  position: absolute;
  top: 2px;
  right: 1px;
  min-width: 17px;
  height: 17px;
  padding: 0 4px;
  border-radius: 999px;
  background: #f43f5e;
  color: #ffffff;
  font-size: 0.625rem;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 2px solid #ffffff;
  line-height: 1;
}

.bms-flyout {
  position: absolute;
  right: 0;
  top: calc(100% + 10px);
  width: 380px;
  max-width: calc(100vw - 1.5rem);
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  box-shadow: 0 18px 38px -12px rgba(15, 23, 42, 0.18);
  overflow: hidden;
  z-index: 60;
}

.bms-flyout-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.75rem 1rem;
  border-bottom: 1px solid #f1f5f9;
}

.bms-flyout-title {
  font-size: 0.875rem;
  font-weight: 600;
  color: #0f172a;
}

.bms-flyout-sub {
  font-size: 0.72rem;
  color: #64748b;
}

.bms-flyout-body {
  max-height: 360px;
  overflow-y: auto;
}

.bms-notif-item {
  width: 100%;
  text-align: left;
  background: #ffffff;
  border: none;
  border-bottom: 1px solid #f8fafc;
  border-left: 4px solid #38bdf8;
  padding: 0.75rem 1rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  cursor: pointer;
  transition: background 0.12s ease;
}

.bms-notif-item:hover {
  background: #f8fafc;
}

.bms-notif-item.sev-warning {
  border-left-color: #f59e0b;
}

.bms-notif-item.sev-danger {
  border-left-color: #ef4444;
}

.bms-notif-item.sev-success {
  border-left-color: #10b981;
}

.bms-notif-content {
  min-width: 0;
  flex: 1;
}

.bms-notif-title {
  margin: 0;
  font-size: 0.8125rem;
  font-weight: 600;
  color: #1e293b;
  line-height: 1.35;
}

.bms-notif-desc {
  margin: 0.2rem 0 0;
  font-size: 0.75rem;
  color: #64748b;
  line-height: 1.35;
}

.bms-notif-arrow {
  color: #94a3b8;
  flex-shrink: 0;
}

.bms-notif-empty {
  padding: 2.25rem 1.25rem;
  text-align: center;
}

.bms-notif-empty-title {
  margin: 0;
  font-size: 0.875rem;
  font-weight: 600;
  color: #475569;
}

.bms-notif-empty-sub {
  margin: 0.25rem 0 0;
  font-size: 0.75rem;
  color: #94a3b8;
}

.bms-avatar-divider {
  display: flex;
  align-items: center;
  border-left: 1px solid #e2e8f0;
  padding-left: 0.85rem;
}

.bms-avatar-btn {
  position: relative;
  padding: 0;
  border: 0;
  background: transparent;
  border-radius: 999px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.bms-avatar-circle {
  width: 36px;
  height: 36px;
  border-radius: 999px;
  background: var(--color-primary);
  color: #ffffff;
  border: 1px solid #e2e8f0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.02em;
  transition: box-shadow 0.15s ease;
}

.bms-avatar-btn:hover .bms-avatar-circle {
  box-shadow: 0 0 0 3px rgba(30, 41, 116, 0.12);
}

.bms-presence-dot {
  position: absolute;
  bottom: 0;
  right: 0;
  width: 10px;
  height: 10px;
  border-radius: 999px;
  background: #10b981;
  border: 2px solid #ffffff;
}

.bms-account-dropdown {
  position: absolute;
  top: calc(100% + 10px);
  right: 0;
  width: 230px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  box-shadow: 0 18px 38px -12px rgba(15, 23, 42, 0.18);
  padding: 0.45rem 0;
  z-index: 60;
}

.bms-account-head {
  padding: 0.55rem 0.95rem;
  display: flex;
  flex-direction: column;
  gap: 0.12rem;
}

.bms-account-head strong {
  font-size: 0.875rem;
  color: #0f172a;
}

.bms-account-role {
  font-size: 0.72rem;
  font-weight: 600;
  color: var(--color-primary);
}

.bms-account-email {
  font-size: 0.72rem;
  color: #64748b;
}

.bms-dropdown-sep {
  border: 0;
  border-top: 1px solid #f1f5f9;
  margin: 0.3rem 0;
}

.bms-dropdown-item {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.5rem 0.95rem;
  font-size: 0.825rem;
  color: #334155;
  text-decoration: none;
  background: transparent;
  border: 0;
  width: 100%;
  text-align: left;
  cursor: pointer;
}

.bms-dropdown-item:hover {
  background: #f8fafc;
  text-decoration: none;
}

.bms-logout-item {
  color: #dc2626;
}

.bms-logout-item:hover {
  background: #fef2f2;
}

@media (max-width: 768px) {
  .bms-header {
    padding: 0 0.85rem;
  }

  .bms-mobile-toggle {
    display: inline-flex;
  }

  .bms-header-title {
    font-size: 1rem;
  }

  .bms-status-badge {
    display: inline-block;
    max-width: 115px;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .bms-flyout {
    position: fixed;
    top: 64px;
    left: 0.75rem;
    right: 0.75rem;
    width: auto;
    max-width: none;
  }

  .bms-context-pill {
    display: none;
  }

  .bms-avatar-divider {
    padding-left: 0.45rem;
  }

  .bms-header-right {
    gap: 0.35rem;
  }
}
</style>
