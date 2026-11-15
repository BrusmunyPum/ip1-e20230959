<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import AppIcon from '../../components/AppIcon.vue'
import StatusBadge from '../../components/StatusBadge.vue'
import { useApplicationsStore } from '../../stores/applications'

const store = useApplicationsStore()
const notice = ref('')
const actionError = ref('')

async function loadQueue(): Promise<void> {
  store.search = ''
  store.selectedStudentId = null
  store.statusFilter = 'OFFER'
  store.page = 1
  await store.fetchList()
}

onMounted(async () => {
  await loadQueue()
})

const pendingOffers = computed(() => {
  const source = store.allItems.length > 0 ? store.allItems : store.items
  return source.filter((app) => app.status === 'OFFER' && !app.approvedById)
})

async function handleApprove(applicationId: number): Promise<void> {
  notice.value = ''
  actionError.value = ''
  try {
    await store.approveOffer(applicationId)
    notice.value = 'Offer approved! The student has been notified and can now accept this placement.'
    await loadQueue()
  } catch (err: unknown) {
    actionError.value = err instanceof Error ? err.message : 'Unable to approve offer'
  }
}

function handleMockDownload(fileName: string): void {
  notice.value = `Mock download ready: ${fileName} (streaming connects at M3/M4).`
}
</script>

<template>
  <div class="page">
    <!-- Actions -->
    <div class="page-actions-bar">
      <button class="btn btn-sm" type="button" @click="loadQueue()">
        <AppIcon name="refresh" :size="15" />
        <span>Refresh Queue</span>
      </button>
    </div>

    <div v-if="notice" class="alert alert-success">{{ notice }}</div>
    <div v-if="actionError" class="alert alert-error" role="alert">{{ actionError }}</div>

    <!-- Loading & Error States -->
    <div v-if="store.loading" class="state-box" style="margin: 2rem 0">
      Loading pending student offer approvals...
    </div>

    <div v-else-if="store.error" class="alert alert-error" role="alert">
      <p>{{ store.error }}</p>
      <button class="btn btn-sm" type="button" @click="loadQueue()">Retry</button>
    </div>

    <!-- Empty State -->
    <div
      v-else-if="pendingOffers.length === 0"
      class="pms-panel"
      style="padding: 3.5rem 1.5rem; text-align: center"
    >
      <div style="font-size: 2.5rem; margin-bottom: 0.5rem; color: #10b981">
        <AppIcon name="check-circle" :size="48" />
      </div>
      <h2 style="font-size: 1.15rem; font-weight: 700; color: #0f172a; margin: 0 0 0.25rem">
        All Offers Vetted
      </h2>
      <p class="hint" style="max-width: 420px; margin: 0 auto 1.25rem">
        There are currently no student internship offers awaiting faculty review. All student offers have been evaluated.
      </p>
      <RouterLink to="/advisor/applications" class="btn btn-sm">
        <span>View Full Cohort Applications</span>
        <AppIcon name="arrow-right" :size="14" />
      </RouterLink>
    </div>

    <!-- Pending Offers List -->
    <div v-else class="queue-list">
      <div
        v-for="offer in pendingOffers"
        :key="offer.id"
        class="card offer-card"
      >
        <div class="offer-header">
          <div class="entity-cell">
            <div class="entity-avatar" style="width: 48px; height: 48px; font-size: 1.2rem">
              {{ offer.studentName.charAt(0) }}
            </div>
            <div class="entity-meta">
              <div style="display: flex; align-items: center; gap: 0.5rem">
                <h3 class="entity-name" style="font-size: 1.1rem; margin: 0">
                  {{ offer.studentName }}
                </h3>
                <span class="meta-pill" style="font-size: 0.725rem">
                  Student ID: {{ offer.studentId }}
                </span>
              </div>
              <span class="entity-sub" style="font-size: 0.95rem; font-weight: 600; color: #1e2974">
                {{ offer.company }} · {{ offer.position }}
              </span>
            </div>
          </div>
          <StatusBadge :status="offer.status" />
        </div>

        <hr style="border: 0; border-top: 1px solid var(--color-border); margin: 0.85rem 0" />

        <!-- Offer Details & CV Download -->
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 1rem; margin-bottom: 1rem">
          <div>
            <div class="hint" style="font-size: 0.725rem; font-weight: 700; text-transform: uppercase">Offer Submission Date</div>
            <div style="font-weight: 600; font-size: 0.9rem; margin-top: 0.15rem">{{ offer.appliedAt }}</div>
          </div>
          <div>
            <div class="hint" style="font-size: 0.725rem; font-weight: 700; text-transform: uppercase">Student Notes</div>
            <div style="font-size: 0.85rem; margin-top: 0.15rem; color: #475569">
              {{ offer.notes || 'No student notes recorded.' }}
            </div>
          </div>
          <div>
            <div class="hint" style="font-size: 0.725rem; font-weight: 700; text-transform: uppercase">Submitted CV Document</div>
            <div v-if="offer.cvFileName" style="margin-top: 0.2rem">
              <button
                class="meta-pill"
                type="button"
                style="cursor: pointer; display: inline-flex; align-items: center; gap: 0.35rem"
                @click="handleMockDownload(offer.cvFileName)"
              >
                <AppIcon name="file-document" :size="14" />
                <span>{{ offer.cvFileName }}</span>
              </button>
            </div>
            <span v-else class="hint">No CV attached.</span>
          </div>
        </div>

        <!-- Academic Vetting Checklist -->
        <div class="vetting-checklist">
          <div class="hint" style="font-size: 0.725rem; font-weight: 700; text-transform: uppercase; margin-bottom: 0.35rem">
            Faculty Vetting Checklist:
          </div>
          <label class="check-row">
            <input type="checkbox" checked disabled />
            <span>Internship dates match ITC I4 second semester calendar</span>
          </label>
          <label class="check-row">
            <input type="checkbox" checked disabled />
            <span>Job scope aligns with Software Engineering responsibilities</span>
          </label>
          <label class="check-row">
            <input type="checkbox" checked disabled />
            <span>Dedicated company technical supervisor identified</span>
          </label>
        </div>

        <!-- Actions -->
        <div class="offer-actions">
          <RouterLink
            :to="`/applications/${offer.id}`"
            class="btn btn-sm"
          >
            <AppIcon name="comment-text" :size="14" />
            <span>Open Discussion & Notes</span>
          </RouterLink>
          <button
            class="btn btn-sm btn-primary"
            type="button"
            :disabled="store.saving"
            @click="handleApprove(offer.id)"
          >
            <AppIcon name="check" :size="15" />
            <span>{{ store.saving ? 'Approving...' : 'Approve Offer for Placement' }}</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.queue-list {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.offer-card {
  padding: 1.5rem;
  margin-bottom: 0;
  border-left: 4px solid #f59e0b;
}

.offer-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.vetting-checklist {
  background: #f8fafc;
  padding: 0.85rem 1rem;
  border-radius: 8px;
  border: 1px solid var(--color-border);
  margin-bottom: 1.25rem;
}

.check-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.825rem;
  color: #334155;
  margin-top: 0.25rem;
}

.offer-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.75rem;
  border-top: 1px solid var(--color-border);
  padding-top: 1rem;
}
</style>
