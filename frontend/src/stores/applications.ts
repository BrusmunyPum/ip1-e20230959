import { ref } from 'vue'
import { defineStore } from 'pinia'
import { applicationsApi } from '../api/applications.api'
import { ApiError } from '../api/client'
import type {
  Application,
  ApplicationDetail,
  ApplicationStatus,
  AssignedStudentItem,
  CommentItem,
  CreateApplicationPayload,
  DashboardStats,
  UpdateApplicationPayload,
} from '../types/models'
import { useAuthStore } from './auth'

function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError) return err.message
  if (err instanceof Error) return err.message
  return fallback
}

const ACTIVE_STATUSES: ApplicationStatus[] = ['APPLIED', 'INTERVIEW', 'OFFER']

export const useApplicationsStore = defineStore('applications', () => {
  const auth = useAuthStore()

  const items = ref<Application[]>([])
  const allItems = ref<Application[]>([])
  const total = ref(0)
  const page = ref(1)
  const pageSize = ref(10)
  const totalPages = ref(1)
  const activeCount = ref(0)

  const search = ref('')
  const statusFilter = ref<ApplicationStatus | ''>('')
  const selectedStudentId = ref<number | null>(null)

  const stats = ref<DashboardStats>({
    total: 0,
    applied: 0,
    interview: 0,
    offer: 0,
    accepted: 0,
    rejected: 0,
    activeCount: 0,
    pendingApprovalCount: 0,
  })
  const assignedStudents = ref<AssignedStudentItem[]>([])

  const selected = ref<ApplicationDetail | null>(null)
  const loading = ref(false)
  const detailLoading = ref(false)
  const saving = ref(false)
  const error = ref<string | null>(null)
  const detailError = ref<string | null>(null)

  async function fetchList(): Promise<void> {
    loading.value = true
    error.value = null
    try {
      const res = await applicationsApi.list(auth.token, {
        search: search.value,
        status: statusFilter.value,
        studentId: selectedStudentId.value,
        page: page.value,
        pageSize: pageSize.value,
      })
      items.value = res.items
      allItems.value = res.allItems ?? res.items
      total.value = res.total
      page.value = res.page
      pageSize.value = res.pageSize
      totalPages.value = res.totalPages
      activeCount.value = res.activeCount
      stats.value = res.stats
      assignedStudents.value = res.assignedStudents ?? []
    } catch (err) {
      error.value = getErrorMessage(err, 'Failed to load applications')
      items.value = []
    } finally {
      loading.value = false
    }
  }

  async function fetchById(id: number): Promise<ApplicationDetail | null> {
    detailLoading.value = true
    detailError.value = null
    selected.value = null
    try {
      const data = await applicationsApi.getById(auth.token, id)
      selected.value = data
      return data
    } catch (err) {
      detailError.value = getErrorMessage(err, 'Failed to load application')
      return null
    } finally {
      detailLoading.value = false
    }
  }

  function syncStatsFromAllItems(): void {
    const source = allItems.value
    const nextActiveCount = source.filter((app) => ACTIVE_STATUSES.includes(app.status)).length
    activeCount.value = nextActiveCount
    stats.value = {
      total: source.length,
      applied: source.filter((app) => app.status === 'APPLIED').length,
      interview: source.filter((app) => app.status === 'INTERVIEW').length,
      offer: source.filter((app) => app.status === 'OFFER').length,
      accepted: source.filter((app) => app.status === 'ACCEPTED').length,
      rejected: source.filter((app) => app.status === 'REJECTED').length,
      activeCount: nextActiveCount,
      pendingApprovalCount: source.filter(
        (app) => app.status === 'OFFER' && app.approvedById === null,
      ).length,
    }
  }

  function replaceCachedApplication(updated: Application): void {
    items.value = items.value.map((item) => (item.id === updated.id ? { ...item, ...updated } : item))
    if (allItems.value.length > 0) {
      allItems.value = allItems.value.map((item) =>
        item.id === updated.id ? { ...item, ...updated } : item,
      )
      syncStatsFromAllItems()
    }
  }

  async function createApplication(
    payload: CreateApplicationPayload,
    cvFile?: File | null,
  ): Promise<Application> {
    saving.value = true
    try {
      let created = await applicationsApi.create(auth.token, payload)
      if (cvFile) {
        created = await applicationsApi.uploadCv(auth.token, created.id, cvFile)
      }
      if (stats.value.total === allItems.value.length) {
        allItems.value = [created, ...allItems.value]
        syncStatsFromAllItems()
      }
      return created
    } finally {
      saving.value = false
    }
  }

  async function updateApplication(
    id: number,
    payload: UpdateApplicationPayload,
    cvFile?: File | null,
  ): Promise<Application> {
    saving.value = true
    try {
      let updated = await applicationsApi.update(auth.token, id, payload)
      if (cvFile) {
        updated = await applicationsApi.uploadCv(auth.token, id, cvFile)
      }
      if (selected.value && selected.value.id === id) {
        selected.value = { ...selected.value, ...updated }
      }
      replaceCachedApplication(updated)
      return updated
    } finally {
      saving.value = false
    }
  }

  async function deleteApplication(id: number): Promise<void> {
    saving.value = true
    try {
      await applicationsApi.remove(auth.token, id)
      items.value = items.value.filter((item) => item.id !== id)
      total.value = Math.max(0, total.value - 1)
      if (allItems.value.length > 0) {
        allItems.value = allItems.value.filter((item) => item.id !== id)
        syncStatsFromAllItems()
      }
      if (selected.value?.id === id) {
        selected.value = null
      }
    } finally {
      saving.value = false
    }
  }

  async function approveOffer(id: number): Promise<Application> {
    saving.value = true
    try {
      const updated = await applicationsApi.approveOffer(auth.token, id)
      if (selected.value?.id === id) {
        selected.value = { ...selected.value, ...updated }
      }
      replaceCachedApplication(updated)
      return updated
    } finally {
      saving.value = false
    }
  }

  async function acceptOffer(id: number): Promise<Application> {
    saving.value = true
    try {
      const updated = await applicationsApi.acceptOffer(auth.token, id)
      if (selected.value?.id === id) {
        selected.value = { ...selected.value, ...updated }
      }
      replaceCachedApplication(updated)
      return updated
    } finally {
      saving.value = false
    }
  }

  async function addComment(id: number, body: string): Promise<CommentItem> {
    saving.value = true
    try {
      const comment = await applicationsApi.addComment(auth.token, id, body)
      if (selected.value?.id === id) {
        selected.value = {
          ...selected.value,
          comments: [...selected.value.comments, comment],
        }
      }
      return comment
    } finally {
      saving.value = false
    }
  }

  function resetFilters(): void {
    search.value = ''
    statusFilter.value = ''
    selectedStudentId.value = null
    page.value = 1
    pageSize.value = 10
  }

  function resetState(): void {
    items.value = []
    allItems.value = []
    total.value = 0
    page.value = 1
    pageSize.value = 10
    totalPages.value = 1
    activeCount.value = 0
    search.value = ''
    statusFilter.value = ''
    selectedStudentId.value = null
    stats.value = {
      total: 0,
      applied: 0,
      interview: 0,
      offer: 0,
      accepted: 0,
      rejected: 0,
      activeCount: 0,
      pendingApprovalCount: 0,
    }
    assignedStudents.value = []
    selected.value = null
    error.value = null
    detailError.value = null
  }

  return {
    items,
    allItems,
    total,
    page,
    pageSize,
    totalPages,
    activeCount,
    search,
    statusFilter,
    selectedStudentId,
    stats,
    assignedStudents,
    selected,
    loading,
    detailLoading,
    saving,
    error,
    detailError,
    fetchList,
    fetchById,
    createApplication,
    updateApplication,
    deleteApplication,
    approveOffer,
    acceptOffer,
    addComment,
    resetFilters,
    resetState,
  }
})
