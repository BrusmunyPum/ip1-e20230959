<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ApiError } from '../../api/client'
import AppIcon from '../../components/AppIcon.vue'
import { useApplicationsStore } from '../../stores/applications'
import type { ApplicationStatus } from '../../types/models'

const route = useRoute()
const router = useRouter()
const store = useApplicationsStore()

const isEditMode = computed(() => route.name === 'application-edit')
const applicationId = computed(() => Number(route.params.id))

const company = ref('')
const position = ref('')
const appliedAt = ref(todayIso())
const notes = ref('')
const status = ref<ApplicationStatus>('APPLIED')
const originalStatus = ref<ApplicationStatus>('APPLIED')
const existingCvName = ref<string | null>(null)
const selectedCvFile = ref<File | null>(null)
const cvInputRef = ref<HTMLInputElement | null>(null)
const isLocked = ref(false)

const companyError = ref('')
const positionError = ref('')
const appliedAtError = ref('')
const notesError = ref('')
const statusError = ref('')
const cvError = ref('')
const submitError = ref('')
const pageLoading = ref(false)
const loadError = ref('')

function clearValidationErrors(): void {
  companyError.value = ''
  positionError.value = ''
  appliedAtError.value = ''
  notesError.value = ''
  statusError.value = ''
  cvError.value = ''
  submitError.value = ''
}

const availableStatuses = computed<ApplicationStatus[]>(() => {
  if (originalStatus.value === 'APPLIED') return ['APPLIED', 'INTERVIEW', 'REJECTED']
  if (originalStatus.value === 'INTERVIEW') return ['INTERVIEW', 'OFFER', 'REJECTED']
  if (originalStatus.value === 'OFFER') return ['OFFER', 'REJECTED']
  return [originalStatus.value]
})

function todayIso(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

async function loadExisting(): Promise<void> {
  loadError.value = ''
  clearValidationErrors()
  selectedCvFile.value = null
  if (cvInputRef.value) {
    cvInputRef.value.value = ''
  }

  if (!isEditMode.value) {
    company.value = (route.query.company as string) || ''
    position.value = ''
    appliedAt.value = todayIso()
    notes.value = ''
    status.value = 'APPLIED'
    originalStatus.value = 'APPLIED'
    existingCvName.value = null
    isLocked.value = false
    return
  }

  if (!Number.isInteger(applicationId.value) || applicationId.value <= 0) {
    loadError.value = 'Application not found'
    return
  }

  pageLoading.value = true
  try {
    const detail = await store.fetchById(applicationId.value)
    if (!detail) {
      loadError.value = store.detailError ?? 'Application not found'
      return
    }
    company.value = detail.company
    position.value = detail.position
    appliedAt.value = detail.appliedAt
    notes.value = detail.notes ?? ''
    status.value = detail.status
    originalStatus.value = detail.status
    existingCvName.value = detail.cvFileName
    isLocked.value =
      detail.status === 'ACCEPTED' ||
      detail.status === 'REJECTED' ||
      detail.approvedById !== null
  } finally {
    pageLoading.value = false
  }
}

onMounted(() => {
  void loadExisting()
})

watch(
  () => [route.name, route.params.id],
  () => {
    void loadExisting()
  },
)

function onFileChange(event: Event): void {
  cvError.value = ''
  selectedCvFile.value = null
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
  if (!isPdf) {
    cvError.value = 'Only PDF files are allowed'
    input.value = ''
    return
  }
  if (file.size > 2 * 1024 * 1024) {
    cvError.value = 'File must be 2 MB or smaller'
    input.value = ''
    return
  }
  selectedCvFile.value = file
}

function validate(): boolean {
  clearValidationErrors()

  const c = company.value.trim()
  if (!c) {
    companyError.value = 'Company is required'
  } else if (c.length < 2 || c.length > 100) {
    companyError.value = 'Company must be between 2 and 100 characters'
  }

  const p = position.value.trim()
  if (!p) {
    positionError.value = 'Position is required'
  } else if (p.length < 2 || p.length > 100) {
    positionError.value = 'Position must be between 2 and 100 characters'
  }

  if (!appliedAt.value) {
    appliedAtError.value = 'Date applied is required'
  } else if (appliedAt.value > todayIso()) {
    appliedAtError.value = 'Date applied cannot be in the future'
  }

  if (notes.value.trim().length > 1000) {
    notesError.value = 'Notes must be 1000 characters or fewer'
  }

  return (
    !companyError.value &&
    !positionError.value &&
    !appliedAtError.value &&
    !notesError.value &&
    !cvError.value
  )
}

async function handleSubmit(): Promise<void> {
  if (isLocked.value || !validate()) return
  try {
    if (isEditMode.value) {
      const updated = await store.updateApplication(
        applicationId.value,
        {
          company: company.value,
          position: position.value,
          appliedAt: appliedAt.value,
          notes: notes.value,
          status: status.value,
        },
        selectedCvFile.value,
      )
      await router.push(`/applications/${updated.id}`)
    } else {
      const created = await store.createApplication(
        {
          company: company.value,
          position: position.value,
          appliedAt: appliedAt.value,
          notes: notes.value,
        },
        selectedCvFile.value,
      )
      await router.push(`/applications/${created.id}`)
    }
  } catch (err) {
    submitError.value = err instanceof ApiError ? err.message : 'Unable to save application'
  }
}

async function handleCancel(): Promise<void> {
  if (isEditMode.value && Number.isInteger(applicationId.value) && applicationId.value > 0) {
    await router.push(`/applications/${applicationId.value}`)
  } else {
    await router.push('/applications')
  }
}
</script>

<template>
  <div class="page">
    <div v-if="pageLoading" class="state-box" style="max-width: 760px; margin: 0 auto">
      Loading application...
    </div>

    <div v-else-if="loadError" class="alert alert-error" role="alert" style="max-width: 760px; margin: 0 auto">
      <p>{{ loadError }}</p>
      <button class="btn btn-sm" type="button" @click="router.push('/applications')">
        Back to my applications
      </button>
    </div>

    <form
      v-else
      class="card"
      style="max-width: 760px; margin: 0 auto; padding: 1.75rem 2rem"
      novalidate
      @submit.prevent="handleSubmit"
    >
      <div v-if="isLocked" class="alert alert-info" style="margin-bottom: 1.25rem; display: flex; align-items: center; gap: 0.5rem">
        <AppIcon name="lock" :size="16" />
        <span>This application is locked and cannot be edited because it has been decided or approved.</span>
      </div>
      <div v-if="submitError" class="alert alert-error" role="alert" style="margin-bottom: 1.25rem">
        {{ submitError }}
      </div>

      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 1rem">
        <div class="field">
          <label for="company">Company Name <span class="error">*</span></label>
          <input
            id="company"
            v-model="company"
            type="text"
            placeholder="e.g. ABA Bank, Smart Axiata, Wing..."
            :disabled="isLocked"
          />
          <span v-if="companyError" class="error">{{ companyError }}</span>
        </div>

        <div class="field">
          <label for="position">Job Position <span class="error">*</span></label>
          <input
            id="position"
            v-model="position"
            type="text"
            placeholder="e.g. Frontend Developer Intern..."
            :disabled="isLocked"
          />
          <span v-if="positionError" class="error">{{ positionError }}</span>
        </div>
      </div>

      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 1rem">
        <div class="field">
          <label for="appliedAt">Date Applied <span class="error">*</span></label>
          <input id="appliedAt" v-model="appliedAt" type="date" :disabled="isLocked" />
          <span v-if="appliedAtError" class="error">{{ appliedAtError }}</span>
        </div>

        <div v-if="isEditMode" class="field">
          <label for="status">Progression Stage</label>
          <select id="status" v-model="status" :disabled="isLocked">
            <option v-for="option in availableStatuses" :key="option" :value="option">
              {{ option }}
            </option>
          </select>
          <span v-if="statusError" class="error">{{ statusError }}</span>
          <span v-else class="hint" style="font-size: 0.775rem">
            Status moves one step forward (Applied → Interview → Offer) or to Rejected.
          </span>
        </div>
      </div>

      <div class="field">
        <label for="notes">Notes & Contact Information</label>
        <textarea
          id="notes"
          v-model="notes"
          rows="3"
          placeholder="Contact person, interview dates, stipend details, or department notes..."
          :disabled="isLocked"
        ></textarea>
        <span v-if="notesError" class="error">{{ notesError }}</span>
      </div>

      <div class="field">
        <label for="cv">Attached CV Document (PDF)</label>
        <div v-if="existingCvName" style="margin-bottom: 0.35rem">
          <span class="meta-pill" style="font-size: 0.85rem; padding: 0.25rem 0.65rem; display: inline-flex; align-items: center; gap: 0.35rem">
            <AppIcon name="file-document" :size="14" />
            <span>Current File: {{ existingCvName }}</span>
          </span>
        </div>
        <input
          id="cv"
          ref="cvInputRef"
          type="file"
          accept="application/pdf,.pdf"
          :disabled="isLocked"
          @change="onFileChange"
        />
        <span v-if="cvError" class="error">{{ cvError }}</span>
        <span v-else class="hint" style="font-size: 0.775rem">
          Upload your resume in PDF format (maximum 2 MB).
        </span>
      </div>

      <div class="actions" style="border-top: 1px solid var(--color-border); padding-top: 1.25rem; margin-top: 1.5rem; justify-content: flex-end">
        <button class="btn" type="button" @click="handleCancel">Cancel</button>
        <button v-if="!isLocked" class="btn btn-primary" type="submit" :disabled="store.saving">
          {{ store.saving ? 'Saving Application...' : (isEditMode ? 'Save Changes' : 'Submit Application') }}
        </button>
      </div>
    </form>
  </div>
</template>
