import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import type { Role } from '../types/models'
import AdvisorDashboardView from '../views/advisor/AdvisorDashboardView.vue'
import AdvisorListView from '../views/advisor/AdvisorListView.vue'
import AdvisorReportView from '../views/advisor/AdvisorReportView.vue'
import AdvisorStudentsView from '../views/advisor/AdvisorStudentsView.vue'
import OfferApprovalsView from '../views/advisor/OfferApprovalsView.vue'
import LoginView from '../views/auth/LoginView.vue'
import RegisterView from '../views/auth/RegisterView.vue'
import NotFoundView from '../views/NotFoundView.vue'
import ProfileView from '../views/ProfileView.vue'
import ApplicationDetailView from '../views/student/ApplicationDetailView.vue'
import ApplicationFormView from '../views/student/ApplicationFormView.vue'
import ApplicationListView from '../views/student/ApplicationListView.vue'
import CompanyDirectoryView from '../views/student/CompanyDirectoryView.vue'
import StudentReportView from '../views/student/StudentReportView.vue'

declare module 'vue-router' {
  interface RouteMeta {
    requiresAuth?: boolean
    guestOnly?: boolean
    role?: Role
  }
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      redirect: () => {
        const auth = useAuthStore()
        if (!auth.isAuthenticated) return '/login'
        return auth.user?.role === 'ADVISOR' ? '/advisor/home' : '/applications'
      },
    },
    {
      path: '/dashboard',
      redirect: '/applications',
    },
    {
      path: '/student/dashboard',
      redirect: '/applications',
    },
    {
      path: '/advisor/home',
      alias: ['/advisor/dashboard'],
      name: 'advisor-home',
      component: AdvisorDashboardView,
      meta: { requiresAuth: true, role: 'ADVISOR' },
    },
    {
      path: '/login',
      name: 'login',
      component: LoginView,
      meta: { guestOnly: true },
    },
    {
      path: '/register',
      name: 'register',
      component: RegisterView,
      meta: { guestOnly: true },
    },
    {
      path: '/applications',
      name: 'applications',
      component: ApplicationListView,
      meta: { requiresAuth: true, role: 'STUDENT' },
    },
    {
      path: '/applications/new',
      name: 'application-new',
      component: ApplicationFormView,
      meta: { requiresAuth: true, role: 'STUDENT' },
    },
    {
      path: '/applications/:id',
      name: 'application-detail',
      component: ApplicationDetailView,
      meta: { requiresAuth: true },
    },
    {
      path: '/applications/:id/edit',
      name: 'application-edit',
      component: ApplicationFormView,
      meta: { requiresAuth: true, role: 'STUDENT' },
    },
    {
      path: '/reports',
      name: 'student-reports',
      component: StudentReportView,
      meta: { requiresAuth: true, role: 'STUDENT' },
    },
    {
      path: '/companies',
      name: 'companies',
      component: CompanyDirectoryView,
      meta: { requiresAuth: true, role: 'STUDENT' },
    },
    {
      path: '/advisor/applications',
      name: 'advisor-applications',
      component: AdvisorListView,
      meta: { requiresAuth: true, role: 'ADVISOR' },
    },
    {
      path: '/advisor/students',
      name: 'advisor-students',
      component: AdvisorStudentsView,
      meta: { requiresAuth: true, role: 'ADVISOR' },
    },
    {
      path: '/advisor/students/:id',
      name: 'advisor-student-detail',
      component: AdvisorStudentsView,
      meta: { requiresAuth: true, role: 'ADVISOR' },
    },
    {
      path: '/advisor/approvals',
      name: 'advisor-approvals',
      component: OfferApprovalsView,
      meta: { requiresAuth: true, role: 'ADVISOR' },
    },
    {
      path: '/advisor/reports',
      name: 'advisor-reports',
      component: AdvisorReportView,
      meta: { requiresAuth: true, role: 'ADVISOR' },
    },
    {
      path: '/profile',
      name: 'profile',
      component: ProfileView,
      meta: { requiresAuth: true },
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      component: NotFoundView,
    },
  ],
})

router.beforeEach(async (to) => {
  const auth = useAuthStore()
  if (!auth.initialized) {
    await auth.init()
  }

  if (to.meta.requiresAuth && !auth.isAuthenticated) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }

  if (to.meta.guestOnly && auth.isAuthenticated) {
    return auth.user?.role === 'ADVISOR'
      ? '/advisor/home'
      : '/applications'
  }

  if (to.meta.role && auth.user?.role !== to.meta.role) {
    return auth.user?.role === 'ADVISOR'
      ? '/advisor/home'
      : '/applications'
  }

  return true
})

export default router
