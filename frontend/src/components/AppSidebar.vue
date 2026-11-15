<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import AppIcon from './AppIcon.vue'
import { useApplicationsStore } from '../stores/applications'
import { useAuthStore } from '../stores/auth'
import { useInternshipStore } from '../stores/internship'

const props = withDefaults(
  defineProps<{
    isMobileOpen?: boolean
  }>(),
  {
    isMobileOpen: false,
  },
)

const emit = defineEmits<{
  (e: 'close'): void
}>()

const auth = useAuthStore()
const appStore = useApplicationsStore()
const internshipStore = useInternshipStore()
const route = useRoute()

const isStudent = computed(() => auth.user?.role === 'STUDENT')
const isAdvisor = computed(() => auth.user?.role === 'ADVISOR')

const quotaPercent = computed(() =>
  Math.min(100, Math.round((appStore.activeCount / 5) * 100)),
)

const studentCleared = computed(
  () => internshipStore.myReport?.defenseStatus === 'CLEARED_FOR_DEFENSE',
)

onMounted(() => {
  if (auth.isAuthenticated && appStore.stats.total === 0) {
    void appStore.fetchList()
  }
})

function handleCohortClick(): void {
  appStore.statusFilter = ''
  appStore.selectedStudentId = null
  appStore.page = 1
  emit('close')
}

function close(): void {
  emit('close')
}
</script>

<template>
  <!-- Mobile Backdrop Overlay -->
  <div
    v-if="props.isMobileOpen"
    class="sidebar-backdrop"
    aria-hidden="true"
    @click="close"
  ></div>

  <!-- PMS Light Theme Sidebar -->
  <aside
    id="app-sidebar"
    class="sidebar"
    :class="{ 'is-mobile-open': props.isMobileOpen }"
    aria-label="Application Navigation"
  >
    <!-- Desktop Brand Header (matches 56px BMS header height) -->
    <div class="sidebar-brand-header">
      <RouterLink to="/" class="sidebar-brand-link" title="ITC Internship Tracker Home">
        <span class="brand-badge-mini">ITC</span>
        <div class="brand-text-col">
          <span class="sidebar-brand-name">ITC Tracker</span>
          <span class="sidebar-brand-sub">I4-GIC Internship</span>
        </div>
      </RouterLink>
    </div>

    <!-- Mobile Drawer Header (< 768px) -->
    <div class="sidebar-mobile-header">
      <div class="mobile-brand">
        <span class="brand-badge-mini">ITC</span>
        <span class="mobile-title">Internship Tracker</span>
      </div>
      <button
        type="button"
        class="sidebar-close-btn"
        aria-label="Close menu"
        @click="close"
      >
        <AppIcon name="close" :size="20" />
      </button>
    </div>

    <!-- Navigation Menu Items -->
    <nav class="sidebar-nav">
      <div class="nav-section-label">
        {{ isAdvisor ? 'Advisor Workspace' : 'Student Workspace' }}
      </div>

      <!-- Student Navigation (PMS User Style: Application, Report, Profile) -->
      <template v-if="isStudent">
        <RouterLink
          to="/applications"
          class="nav-item"
          :class="{
            active:
              route.path.startsWith('/applications') ||
              route.path === '/companies' ||
              route.path === '/dashboard' ||
              route.path === '/student/dashboard',
          }"
          @click="close"
        >
          <span class="nav-icon"><AppIcon name="clipboard-text" :size="18" /></span>
          <span class="nav-label">Application</span>
          <span v-if="appStore.stats.total > 0" class="nav-badge">
            {{ appStore.stats.total }}
          </span>
        </RouterLink>

        <RouterLink
          to="/reports"
          class="nav-item"
          :class="{ active: route.path.startsWith('/reports') }"
          @click="close"
        >
          <span class="nav-icon"><AppIcon name="file-document" :size="18" /></span>
          <span class="nav-label">Report</span>
          <span
            v-if="studentCleared"
            class="nav-badge nav-badge-success"
            title="Cleared for Defense"
          >
            Pass
          </span>
        </RouterLink>

        <RouterLink
          to="/profile"
          class="nav-item"
          :class="{ active: route.path === '/profile' }"
          @click="close"
        >
          <span class="nav-icon"><AppIcon name="account" :size="18" /></span>
          <span class="nav-label">Profile</span>
        </RouterLink>
      </template>

      <!-- Advisor Navigation (PMS Org-Admin Style: Home, Application, Student, Report, Profile) -->
      <template v-if="isAdvisor">
        <RouterLink
          to="/advisor/home"
          class="nav-item"
          :class="{
            active:
              route.path === '/advisor/home' || route.path === '/advisor/dashboard',
          }"
          @click="close"
        >
          <span class="nav-icon"><AppIcon name="home" :size="18" /></span>
          <span class="nav-label">Home</span>
        </RouterLink>

        <RouterLink
          to="/advisor/applications"
          class="nav-item"
          :class="{
            active:
              route.path === '/advisor/applications' ||
              route.path === '/advisor/approvals' ||
              route.path.startsWith('/applications/'),
          }"
          @click="handleCohortClick"
        >
          <span class="nav-icon"><AppIcon name="clipboard-text" :size="18" /></span>
          <span class="nav-label">Application</span>
          <span
            v-if="appStore.stats.pendingApprovalCount > 0"
            class="nav-badge nav-badge-alert"
            title="Pending Offer Approvals"
          >
            {{ appStore.stats.pendingApprovalCount }}
          </span>
          <span v-else-if="appStore.stats.total > 0" class="nav-badge">
            {{ appStore.stats.total }}
          </span>
        </RouterLink>

        <RouterLink
          to="/advisor/students"
          class="nav-item"
          :class="{ active: route.path.startsWith('/advisor/students') }"
          @click="close"
        >
          <span class="nav-icon"><AppIcon name="account-group" :size="18" /></span>
          <span class="nav-label">Student</span>
          <span v-if="appStore.assignedStudents.length > 0" class="nav-badge">
            {{ appStore.assignedStudents.length }}
          </span>
        </RouterLink>

        <RouterLink
          to="/advisor/reports"
          class="nav-item"
          :class="{ active: route.path.startsWith('/advisor/reports') }"
          @click="close"
        >
          <span class="nav-icon"><AppIcon name="school" :size="18" /></span>
          <span class="nav-label">Report</span>
        </RouterLink>

        <RouterLink
          to="/profile"
          class="nav-item"
          :class="{ active: route.path === '/profile' }"
          @click="close"
        >
          <span class="nav-icon"><AppIcon name="account" :size="18" /></span>
          <span class="nav-label">Profile</span>
        </RouterLink>
      </template>
    </nav>

    <!-- Student Sidebar Quota Widget (Light Theme) -->
    <div v-if="isStudent" class="sidebar-widget">
      <div class="widget-header">
        <span>Active Quota (BR-1)</span>
        <strong>{{ appStore.activeCount }} / 5</strong>
      </div>
      <div class="widget-meter">
        <div
          class="widget-fill"
          :class="{
            warning: appStore.activeCount === 4,
            full: appStore.activeCount >= 5,
          }"
          :style="{ width: `${quotaPercent}%` }"
        ></div>
      </div>
      <div class="widget-sub">{{ Math.max(0, 5 - appStore.activeCount) }} slots available</div>
    </div>

    <!-- Pinned PMS Version Footer -->
    <div class="sidebar-footer">
      <div class="sidebar-version">
        Version 1.0.72 · ITC I4-GIC
      </div>
    </div>
  </aside>
</template>

<style scoped>
/* Main Sidebar Shell (Full-height beside BMS-style Top Header) */
.sidebar {
  width: 244px;
  background: #ffffff;
  border-right: 1px solid var(--color-border);
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  height: 100vh;
  position: sticky;
  top: 0;
  z-index: 40;
}

.sidebar-brand-header {
  height: 56px;
  padding: 0 1rem;
  border-bottom: 1px solid rgba(226, 232, 240, 0.85);
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

.sidebar-brand-link {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  min-width: 0;
  text-decoration: none;
  color: inherit;
}

.sidebar-brand-link:hover {
  text-decoration: none;
}

.brand-text-col {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.sidebar-brand-name {
  font-size: 0.98rem;
  font-weight: 700;
  color: #0f172a;
  line-height: 1.15;
  white-space: nowrap;
}

.sidebar-brand-sub {
  font-size: 0.68rem;
  font-weight: 600;
  color: #64748b;
  letter-spacing: 0.02em;
}

@media (max-width: 768px) {
  .sidebar-brand-header {
    display: none;
  }
}

.sidebar-mobile-header {
  display: none;
  align-items: center;
  justify-content: space-between;
  padding: 1rem;
  border-bottom: 1px solid var(--color-border);
}

.mobile-brand {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.brand-badge-mini {
  background: var(--color-primary);
  color: #ffffff;
  font-weight: 800;
  font-size: 0.75rem;
  padding: 0.2rem 0.4rem;
  border-radius: 4px;
}

.mobile-title {
  color: #0f172a;
  font-weight: 700;
  font-size: 0.95rem;
}

.sidebar-close-btn {
  background: transparent;
  border: 0;
  color: #64748b;
  cursor: pointer;
  padding: 0.25rem;
  display: flex;
  align-items: center;
  justify-content: center;
}

.sidebar-close-btn:hover {
  color: #0f172a;
}

.sidebar-nav {
  flex: 1;
  overflow-y: auto;
  padding: 1rem 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.nav-section-label {
  font-size: 0.68rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: #94a3b8;
  margin: 0.5rem 0.65rem 0.35rem;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.6rem 0.75rem;
  border-radius: 7px;
  font-size: 0.875rem;
  font-weight: 500;
  color: #475569;
  text-decoration: none;
  transition: all 0.15s ease;
  width: 100%;
}

.nav-item:hover {
  background: #f1f5f9;
  color: #0f172a;
  text-decoration: none;
}

.nav-item.active {
  background: #eef2ff;
  color: #1e2974;
  font-weight: 700;
  border-left: 3px solid #1e2974;
  border-radius: 4px 7px 7px 4px;
}

.nav-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
}

.nav-label {
  flex: 1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.nav-badge {
  font-size: 0.7rem;
  font-weight: 700;
  padding: 0.1rem 0.45rem;
  border-radius: 999px;
  background: #f1f5f9;
  color: #475569;
}

.nav-item.active .nav-badge {
  background: #1e2974;
  color: #ffffff;
}

.nav-badge-alert {
  background: #dc2626;
  color: #ffffff;
}

.nav-item.active .nav-badge-alert {
  background: #dc2626;
  color: #ffffff;
}

.nav-badge-success {
  background: #dcfce7;
  color: #15803d;
}

.nav-item.active .nav-badge-success {
  background: #16a34a;
  color: #ffffff;
}

/* Light Quota Widget */
.sidebar-widget {
  margin: 0.5rem 0.75rem 0.75rem;
  padding: 0.7rem 0.85rem;
  background: #f8fafc;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  flex-shrink: 0;
}

.widget-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.72rem;
  color: #64748b;
}

.widget-header strong {
  color: #0f172a;
}

.widget-meter {
  height: 5px;
  background: #e2e8f0;
  border-radius: 999px;
  overflow: hidden;
  margin: 0.4rem 0 0.25rem;
}

.widget-fill {
  height: 100%;
  background: var(--color-primary);
  transition: width 0.3s ease;
}

.widget-fill.warning {
  background: #f59e0b;
}

.widget-fill.full {
  background: #ef4444;
}

.widget-sub {
  font-size: 0.68rem;
  color: #94a3b8;
}

/* Footer Section */
.sidebar-footer {
  border-top: 1px solid var(--color-border);
  padding: 0.75rem 0.85rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  flex-shrink: 0;
}

.sidebar-version {
  font-size: 0.72rem;
  color: #94a3b8;
  font-weight: 500;
  text-align: center;
}

/* Responsive Overlay Rules */
@media (max-width: 768px) {
  .sidebar {
    position: fixed;
    top: 0;
    left: -260px;
    bottom: 0;
    height: 100vh;
    box-shadow: 0 0 30px rgba(0, 0, 0, 0.2);
    transition: left 0.25s cubic-bezier(0.4, 0, 0.2, 1);
    z-index: 100;
  }

  .sidebar.is-mobile-open {
    left: 0;
  }

  .sidebar-mobile-header {
    display: flex;
  }

  .sidebar-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(15, 23, 42, 0.4);
    backdrop-filter: blur(2px);
    z-index: 95;
  }
}
</style>
