import { onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useApplicationsStore } from '../stores/applications'
import type { ApplicationStatus } from '../types/models'

export const STATUS_OPTIONS: { label: string; value: ApplicationStatus | '' }[] = [
  { label: 'All statuses', value: '' },
  { label: 'Applied', value: 'APPLIED' },
  { label: 'Interview', value: 'INTERVIEW' },
  { label: 'Offer', value: 'OFFER' },
  { label: 'Accepted', value: 'ACCEPTED' },
  { label: 'Rejected', value: 'REJECTED' },
]

export function useApplicationList() {
  const store = useApplicationsStore()
  const router = useRouter()

  onMounted(() => {
    void store.fetchList()
  })

  watch(
    () => [store.search, store.statusFilter, store.selectedStudentId],
    () => {
      store.page = 1
      void store.fetchList()
    },
  )

  function setStatusFilter(status: ApplicationStatus | ''): void {
    if (store.statusFilter === status) {
      store.statusFilter = ''
    } else {
      store.statusFilter = status
    }
  }

  function setStudentFilter(id: number | null): void {
    if (store.selectedStudentId === id) {
      store.selectedStudentId = null
    } else {
      store.selectedStudentId = id
    }
  }

  function goToPage(nextPage: number): void {
    if (nextPage < 1 || nextPage > store.totalPages) return
    store.page = nextPage
    void store.fetchList()
  }

  function openDetail(id: number): void {
    void router.push(`/applications/${id}`)
  }

  return {
    store,
    statusOptions: STATUS_OPTIONS,
    setStatusFilter,
    setStudentFilter,
    goToPage,
    openDetail,
  }
}
