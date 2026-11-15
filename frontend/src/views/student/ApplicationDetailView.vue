<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { ApiError } from '../../api/client'
import AppIcon from '../../components/AppIcon.vue'
import StatusBadge from '../../components/StatusBadge.vue'
import { useApplicationsStore } from '../../stores/applications'
import { useAuthStore } from '../../stores/auth'
import { useInternshipStore } from '../../stores/internship'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const store = useApplicationsStore()
const internshipStore = useInternshipStore()

const actionError = ref('')
const actionNotice = ref('')
const commentBody = ref('')
const commentError = ref('')

// Post-approval workspace inline forms
const showTaskForm = ref(false)
const showMeetingForm = ref(false)
const editingRemarkLogId = ref<number | null>(null)
const remarkDraft = ref('')

const taskForm = ref({
  weekNumber: 1,
  title: '',
  description: '',
  skillsInput: '',
})

const meetingForm = ref({
  meetingNumber: 1,
  date: new Date().toISOString().split('T')[0] ?? '2026-11-15',
  topic: '',
  notes: '',
  advisorFeedback: '',
})

const applicationId = computed(() => Number(route.params.id))
const isStudent = computed(() => auth.user?.role === 'STUDENT')
const isAdvisor = computed(() => auth.user?.role === 'ADVISOR')
const detail = computed(() => store.selected)

const isFinalStatus = computed(
  () => detail.value?.status === 'ACCEPTED' || detail.value?.status === 'REJECTED',
)
const isLockedForEdit = computed(
  () => isFinalStatus.value || detail.value?.approvedById !== null,
)
const canAcceptOffer = computed(
  () =>
    isStudent.value &&
    detail.value?.status === 'OFFER' &&
    detail.value.approvedById !== null,
)
const canApproveOffer = computed(
  () =>
    isAdvisor.value &&
    detail.value?.status === 'OFFER' &&
    detail.value.approvedById === null,
)
const canReject = computed(
  () =>
    isStudent.value &&
    detail.value !== null &&
    !isFinalStatus.value,
)

const isPostApprovalActive = computed(
  () =>
    detail.value !== null &&
    (detail.value.approvedById !== null || detail.value.status === 'ACCEPTED'),
)

const studentWorkLogs = computed(() => {
  const app = detail.value
  if (!app || !isPostApprovalActive.value) return []
  return internshipStore
    .getWorkLogsForStudent(app.studentId)
    .filter(
      (w) =>
        w.applicationId === app.id ||
        (w.applicationId === undefined && w.company === app.company),
    )
})

const studentMeetings = computed(() => {
  const app = detail.value
  if (!app || !isPostApprovalActive.value) return []
  return internshipStore
    .getMeetingsForStudent(app.studentId)
    .filter((m) => m.applicationId === app.id || m.applicationId === undefined)
})

const studentReport = computed(() => {
  const app = detail.value
  if (!app || !isPostApprovalActive.value) return null
  return (
    internshipStore.reports.find(
      (r) =>
        r.studentId === app.studentId &&
        (r.applicationId === app.id ||
          (r.applicationId === undefined && r.company === app.company)),
    ) ?? null
  )
})

const backPath = computed(() =>
  isAdvisor.value ? '/advisor/applications' : '/applications',
)

const isStale = computed(() => {
  if (!detail.value || detail.value.status !== 'APPLIED') return false
  const appliedDate = new Date(detail.value.appliedAt)
  const now = new Date()
  const diffDays = Math.floor((now.getTime() - appliedDate.getTime()) / (1000 * 60 * 60 * 24))
  return diffDays >= 14
})

async function loadDetail(): Promise<void> {
  actionError.value = ''
  actionNotice.value = ''
  if (!Number.isInteger(applicationId.value) || applicationId.value <= 0) {
    store.detailError = 'Application not found'
    store.selected = null
    return
  }
  await store.fetchById(applicationId.value)
}

onMounted(() => {
  void loadDetail()
})

watch(
  () => route.params.id,
  () => {
    void loadDetail()
  },
)

function formatDate(iso: string): string {
  return iso.slice(0, 10)
}

function handleMockDownload(): void {
  if (!detail.value?.cvFileName) return
  actionNotice.value = `Mock download ready: ${detail.value.cvFileName} (real file streaming connects at M3/M4).`
}

async function handleApprove(): Promise<void> {
  if (!detail.value) return
  actionError.value = ''
  actionNotice.value = ''
  try {
    await store.approveOffer(detail.value.id)
    actionNotice.value =
      'Offer approved! Post-approval internship task & supervision workspace is now unlocked for this placement.'
  } catch (err) {
    actionError.value = err instanceof ApiError ? err.message : 'Unable to approve offer'
  }
}

async function handleAccept(): Promise<void> {
  if (!detail.value) return
  actionError.value = ''
  actionNotice.value = ''
  try {
    await store.acceptOffer(detail.value.id)
    actionNotice.value = 'Offer accepted! Placement is confirmed and internship task tracking is active.'
  } catch (err) {
    actionError.value = err instanceof ApiError ? err.message : 'Unable to accept offer'
  }
}

async function handleReject(): Promise<void> {
  if (!detail.value) return
  if (!window.confirm('Mark this application as Rejected? This will lock the record.')) {
    return
  }
  actionError.value = ''
  actionNotice.value = ''
  try {
    await store.updateApplication(detail.value.id, { status: 'REJECTED' })
    actionNotice.value = 'Application marked as Rejected.'
  } catch (err) {
    actionError.value = err instanceof ApiError ? err.message : 'Unable to reject application'
  }
}

async function handleDelete(): Promise<void> {
  if (!detail.value) return
  if (!window.confirm('Delete this application and all of its comments?')) {
    return
  }
  actionError.value = ''
  try {
    await store.deleteApplication(detail.value.id)
    await router.push('/applications')
  } catch (err) {
    actionError.value = err instanceof ApiError ? err.message : 'Unable to delete application'
  }
}

function insertTemplate(text: string): void {
  commentBody.value = text
}

async function handleAddComment(): Promise<void> {
  if (!detail.value) return
  commentError.value = ''
  const trimmed = commentBody.value.trim()
  if (!trimmed) {
    commentError.value = 'Comment cannot be empty'
    return
  }
  if (trimmed.length > 500) {
    commentError.value = 'Comment must be 500 characters or fewer'
    return
  }
  try {
    await store.addComment(detail.value.id, trimmed)
    commentBody.value = ''
  } catch (err) {
    commentError.value = err instanceof ApiError ? err.message : 'Unable to post comment'
  }
}

function openTaskForm(): void {
  taskForm.value.weekNumber = studentWorkLogs.value.length + 1
  taskForm.value.title = ''
  taskForm.value.description = ''
  taskForm.value.skillsInput = ''
  showTaskForm.value = true
}

function handleSaveTask(): void {
  if (!detail.value || !taskForm.value.title.trim()) return
  const skills = taskForm.value.skillsInput
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)

  internshipStore.addWorkLog({
    applicationId: detail.value.id,
    company: detail.value.company,
    weekNumber: taskForm.value.weekNumber,
    title: taskForm.value.title.trim(),
    description: taskForm.value.description.trim(),
    skills: skills.length > 0 ? skills : ['Software Engineering'],
  })

  showTaskForm.value = false
  actionNotice.value = `Week ${taskForm.value.weekNumber} task logged for ${detail.value.company}.`
}

function openMeetingForm(): void {
  meetingForm.value.meetingNumber = studentMeetings.value.length + 1
  meetingForm.value.date = new Date().toISOString().split('T')[0] ?? '2026-11-15'
  meetingForm.value.topic = ''
  meetingForm.value.notes = ''
  meetingForm.value.advisorFeedback = ''
  showMeetingForm.value = true
}

function handleSaveMeeting(): void {
  if (!detail.value || !meetingForm.value.topic.trim()) return

  internshipStore.logMeeting({
    studentId: detail.value.studentId,
    studentName: detail.value.studentName,
    applicationId: detail.value.id,
    meetingNumber: meetingForm.value.meetingNumber,
    date: meetingForm.value.date,
    topic: meetingForm.value.topic.trim(),
    notes: meetingForm.value.notes.trim(),
    advisorFeedback: isAdvisor.value
      ? meetingForm.value.advisorFeedback.trim() || 'Reviewed and verified during supervision session.'
      : 'Meeting recorded. Pending advisor remarks.',
    status: 'COMPLETED',
  })

  showMeetingForm.value = false
  actionNotice.value = `Supervision Meeting #${meetingForm.value.meetingNumber} recorded.`
}

function startEditRemark(logId: number, currentRemark?: string): void {
  editingRemarkLogId.value = logId
  remarkDraft.value = currentRemark ?? 'Verified task deliverables and technical implementation.'
}

function saveAdvisorRemark(logId: number): void {
  const remark = remarkDraft.value.trim() || 'Verified by academic advisor.'
  internshipStore.verifyWorkLog(logId, remark, true)
  editingRemarkLogId.value = null
  remarkDraft.value = ''
  actionNotice.value = 'Advisor verification remark saved for student task.'
}

function handlePrintForm(): void {
  window.print()
}

function getInitial(name: string): string {
  return name.trim().charAt(0).toUpperCase() || 'C'
}
</script>

<template>
  <div class="page">
    <div v-if="detail && detail.status === 'ACCEPTED'" class="page-actions-bar">
      <RouterLink
        :to="isAdvisor ? `/advisor/reports?studentId=${detail.studentId}` : '/reports'"
        class="btn btn-sm"
      >
        <AppIcon name="school" :size="15" />
        <span>Open Full Report &amp; Defense Hub</span>
      </RouterLink>
      <button class="btn btn-sm btn-primary" type="button" @click="handlePrintForm">
        <AppIcon name="printer" :size="15" />
        <span>Print ITC Placement Form</span>
      </button>
    </div>

    <div v-if="store.detailLoading" class="state-box">Loading application details...</div>

    <div v-else-if="store.detailError || !detail" class="alert alert-error" role="alert">
      <p>{{ store.detailError ?? 'Application not found' }}</p>
      <RouterLink class="btn btn-sm" :to="backPath">Return to list</RouterLink>
    </div>

    <template v-else>
      <div v-if="actionError" class="alert alert-error" role="alert">{{ actionError }}</div>
      <div v-if="actionNotice" class="alert alert-success">{{ actionNotice }}</div>

      <!-- 14-day Stale Warning (PMS Overdue concept) -->
      <div v-if="isStale" class="alert alert-info" style="border-left: 4px solid #f59e0b; background: #fffbeb; color: #92400e; margin-bottom: 1.25rem; display: flex; align-items: center; gap: 0.5rem">
        <AppIcon name="clock-outline" :size="18" />
        <div>
          <strong>Application Stale Warning:</strong> Submitted over 14 days ago without an interview update. Check your email or consider following up with HR.
        </div>
      </div>

      <!-- Visual 5-Stage End-to-End Workflow Stepper -->
      <div class="card" style="margin-bottom: 1.25rem; padding: 1.25rem 1rem">
        <div class="stepper-wrap">
          <div class="stepper-bar"></div>

          <!-- Step 1: Applied -->
          <div class="stepper-step completed">
            <div class="stepper-dot">
              <AppIcon name="check" :size="13" />
            </div>
            <div class="stepper-label">1. Applied</div>
            <div class="hint" style="font-size: 0.7rem">{{ detail.appliedAt }}</div>
          </div>

          <!-- Step 2: Interview -->
          <div
            class="stepper-step"
            :class="{
              completed: detail.status === 'OFFER' || detail.status === 'ACCEPTED',
              active: detail.status === 'INTERVIEW',
            }"
          >
            <div class="stepper-dot">
              <AppIcon v-if="detail.status === 'OFFER' || detail.status === 'ACCEPTED'" name="check" :size="13" />
              <span v-else>2</span>
            </div>
            <div class="stepper-label">2. Interview</div>
            <div class="hint" style="font-size: 0.7rem">
              {{
                detail.status === 'INTERVIEW'
                  ? 'In progress'
                  : detail.status === 'APPLIED'
                    ? 'Pending'
                    : detail.status === 'REJECTED'
                      ? '—'
                      : 'Completed'
              }}
            </div>
          </div>

          <!-- Step 3: Advisor Approved Offer -->
          <div
            class="stepper-step"
            :class="{
              completed: detail.status === 'ACCEPTED' || Boolean(detail.approvedById),
              active: detail.status === 'OFFER' && !detail.approvedById,
            }"
          >
            <div class="stepper-dot">
              <AppIcon v-if="detail.status === 'ACCEPTED' || detail.approvedById" name="check" :size="13" />
              <span v-else>3</span>
            </div>
            <div class="stepper-label">3. Advisor Approved Offer</div>
            <div class="hint" style="font-size: 0.7rem">
              <span v-if="detail.approvedById">Approved by Advisor</span>
              <span v-else-if="detail.status === 'OFFER'">Awaiting Advisor</span>
              <span v-else>—</span>
            </div>
          </div>

          <!-- If Rejected, show Rejected step -->
          <div
            v-if="detail.status === 'REJECTED'"
            class="stepper-step rejected"
          >
            <div class="stepper-dot">
              <AppIcon name="close" :size="13" />
            </div>
            <div class="stepper-label">Rejected</div>
            <div class="hint" style="font-size: 0.7rem">Record Locked</div>
          </div>

          <template v-else>
            <!-- Step 4: Internship Tasks & Meetings (1+) -->
            <div
              class="stepper-step"
              :class="{
                completed: isPostApprovalActive && studentWorkLogs.length > 0 && studentMeetings.length >= 1,
                active:
                  isPostApprovalActive &&
                  (studentWorkLogs.length === 0 || studentMeetings.length === 0),
              }"
            >
              <div class="stepper-dot">
                <AppIcon
                  v-if="isPostApprovalActive && studentWorkLogs.length > 0 && studentMeetings.length >= 1"
                  name="check"
                  :size="13"
                />
                <span v-else>4</span>
              </div>
              <div class="stepper-label">4. Tasks &amp; Meetings (1+)</div>
              <div class="hint" style="font-size: 0.7rem">
                {{
                  isPostApprovalActive
                    ? `${studentWorkLogs.length} tasks · ${studentMeetings.length} mtg(s)`
                    : 'Unlocks after approval'
                }}
              </div>
            </div>

            <!-- Step 5: Final Review & Defense -->
            <div
              class="stepper-step"
              :class="{
                completed: isPostApprovalActive && studentReport?.defenseStatus === 'CLEARED_FOR_DEFENSE',
                active: isPostApprovalActive && studentReport?.defenseStatus === 'UNDER_REVIEW',
              }"
            >
              <div class="stepper-dot">
                <AppIcon
                  v-if="isPostApprovalActive && studentReport?.defenseStatus === 'CLEARED_FOR_DEFENSE'"
                  name="check"
                  :size="13"
                />
                <span v-else>5</span>
              </div>
              <div class="stepper-label">5. Final Review &amp; Defense</div>
              <div class="hint" style="font-size: 0.7rem">
                {{
                  !isPostApprovalActive
                    ? 'School Defense Gate'
                    : studentReport?.defenseStatus === 'CLEARED_FOR_DEFENSE'
                      ? 'Cleared for Defense'
                      : studentReport?.defenseStatus === 'UNDER_REVIEW'
                        ? 'Under Review'
                        : 'School Defense Gate'
                }}
              </div>
            </div>
          </template>
        </div>
      </div>

      <!-- PMS 2-Column Detail Grid -->
      <div class="detail-grid">
        <!-- Left: Application Details Card -->
        <section class="card detail" style="margin-bottom: 0">
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 1rem; margin-bottom: 0.85rem">
            <div class="entity-cell">
              <div class="entity-avatar" style="width: 44px; height: 44px; font-size: 1.1rem">
                {{ getInitial(detail.company) }}
              </div>
              <div class="entity-meta">
                <h2 style="margin: 0; font-size: 1.35rem">{{ detail.company }}</h2>
                <span class="entity-sub" style="font-size: 0.9rem; font-weight: 500">
                  {{ detail.position }}
                </span>
              </div>
            </div>
            <StatusBadge :status="detail.status" />
          </div>

          <hr style="border: 0; border-top: 1px solid var(--color-border); margin: 0.85rem 0" />

          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 1rem; margin-bottom: 1rem">
            <div>
              <div class="hint" style="font-size: 0.725rem; text-transform: uppercase; font-weight: 700; letter-spacing: 0.05em">Student Applicant</div>
              <div style="font-weight: 600; font-size: 0.95rem; margin-top: 0.15rem; display: flex; align-items: center; gap: 0.4rem">
                <AppIcon name="account-school" :size="16" />
                <span>{{ detail.studentName }}</span>
              </div>
            </div>
            <div>
              <div class="hint" style="font-size: 0.725rem; text-transform: uppercase; font-weight: 700; letter-spacing: 0.05em">Application Date</div>
              <div style="font-weight: 600; font-size: 0.95rem; margin-top: 0.15rem; display: flex; align-items: center; gap: 0.4rem">
                <AppIcon name="calendar" :size="16" />
                <span>{{ detail.appliedAt }}</span>
              </div>
            </div>
            <div>
              <div class="hint" style="font-size: 0.725rem; text-transform: uppercase; font-weight: 700; letter-spacing: 0.05em">Advisor Approval</div>
              <div v-if="detail.approvedByName && detail.approvedAt" style="color: var(--color-success); font-weight: 600; font-size: 0.9rem; margin-top: 0.15rem; display: flex; align-items: center; gap: 0.4rem">
                <AppIcon name="check-circle" :size="15" />
                <span>Approved by {{ detail.approvedByName }} ({{ formatDate(detail.approvedAt) }})</span>
              </div>
              <div v-else-if="detail.status === 'OFFER'" style="color: var(--color-warning); font-weight: 600; font-size: 0.9rem; margin-top: 0.15rem; display: flex; align-items: center; gap: 0.4rem">
                <AppIcon name="alert-circle" :size="15" />
                <span>Awaiting Advisor Review</span>
              </div>
              <div v-else style="color: var(--color-muted); font-size: 0.9rem; margin-top: 0.15rem">
                —
              </div>
            </div>
          </div>

          <div style="margin-bottom: 1rem">
            <div class="hint" style="font-size: 0.725rem; text-transform: uppercase; font-weight: 700; letter-spacing: 0.05em; margin-bottom: 0.35rem">
              Student Notes / Interview Log
            </div>
            <p style="margin: 0; background: #f8fafc; padding: 0.85rem 1rem; border-radius: 8px; border: 1px solid var(--color-border); font-size: 0.9rem; color: #334155; line-height: 1.5">
              {{ detail.notes || 'No notes added for this application.' }}
            </p>
          </div>

          <div style="margin-bottom: 1.25rem">
            <div class="hint" style="font-size: 0.725rem; text-transform: uppercase; font-weight: 700; letter-spacing: 0.05em; margin-bottom: 0.35rem">
              Attached Curriculum Vitae (CV)
            </div>
            <div v-if="detail.cvFileName" class="badge-group">
              <span class="meta-pill" style="font-size: 0.85rem; padding: 0.35rem 0.75rem; border-radius: 6px; display: inline-flex; align-items: center; gap: 0.35rem">
                <AppIcon name="file-document" :size="15" />
                <span>{{ detail.cvFileName }}</span>
              </span>
              <button class="btn btn-sm" type="button" @click="handleMockDownload">
                Download PDF
              </button>
            </div>
            <span v-else class="hint">No CV uploaded.</span>
          </div>

          <!-- Action Buttons -->
          <div class="actions" style="border-top: 1px solid var(--color-border); padding-top: 1rem; margin-top: 1rem">
            <RouterLink
              v-if="isStudent && !isLockedForEdit"
              class="btn btn-sm"
              :to="`/applications/${detail.id}/edit`"
            >
              Edit Details
            </RouterLink>

            <!-- Advisor Offer Approval (US-10) -->
            <button
              v-if="canApproveOffer"
              class="btn btn-sm btn-primary"
              type="button"
              :disabled="store.saving"
              @click="handleApprove"
            >
              <AppIcon name="check" :size="14" />
              <span>Approve Offer for Placement</span>
            </button>

            <!-- Student Accept Offer (US-07) -->
            <button
              v-if="canAcceptOffer"
              class="btn btn-sm btn-primary"
              type="button"
              :disabled="store.saving"
              @click="handleAccept"
            >
              Accept Approved Offer
            </button>

            <!-- Student Reject (US-05) -->
            <button
              v-if="canReject"
              class="btn btn-sm btn-danger"
              type="button"
              :disabled="store.saving"
              @click="handleReject"
            >
              Reject / Withdraw
            </button>

            <!-- Student Delete (US-05) -->
            <button
              v-if="isStudent && !isLockedForEdit"
              class="btn btn-sm btn-danger"
              type="button"
              :disabled="store.saving"
              @click="handleDelete"
            >
              Delete Application
            </button>
          </div>
        </section>

        <!-- Right: Feedback Discussion (PMS Activity Timeline) -->
        <section class="card" style="margin-bottom: 0">
          <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 0.5rem">
            <h2 style="margin: 0; font-size: 1.1rem; display: flex; align-items: center; gap: 0.5rem">
              <AppIcon name="comment-text" :size="18" />
              <span>Feedback ({{ detail.comments.length }})</span>
            </h2>
          </div>
          <p class="hint" style="margin: 0 0 1rem; font-size: 0.825rem">
            Direct exchange between student and academic supervisor
          </p>

          <div v-if="detail.comments.length === 0" class="hint" style="padding: 1.5rem 0; text-align: center">
            No comments yet. Post feedback below.
          </div>

          <ul v-else class="comments" style="display: flex; flex-direction: column; gap: 0.75rem; list-style: none; padding: 0; margin: 0 0 1rem">
            <li
              v-for="comment in detail.comments"
              :key="comment.id"
              style="padding: 0.85rem; background: #f8fafc; border: 1px solid var(--color-border); border-radius: 8px"
            >
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.35rem">
                <div style="display: flex; align-items: center; gap: 0.4rem">
                  <strong style="font-size: 0.85rem">{{ comment.authorName }}</strong>
                  <span
                    class="role-badge"
                    :class="comment.authorRole.toLowerCase()"
                  >
                    {{ comment.authorRole === 'ADVISOR' ? 'Faculty' : 'Student' }}
                  </span>
                </div>
                <span class="hint" style="font-size: 0.75rem">{{ formatDate(comment.createdAt) }}</span>
              </div>
              <p class="comment-body" style="margin: 0; color: #334155; font-size: 0.875rem; line-height: 1.45">
                {{ comment.body }}
              </p>
            </li>
          </ul>

          <!-- Advisor Quick-Feedback Presets (PMS Feature) -->
          <div v-if="isAdvisor" class="template-bar" style="margin-bottom: 0.75rem">
            <span class="hint" style="font-size: 0.725rem; font-weight: 700; text-transform: uppercase">Quick Templates:</span>
            <button
              type="button"
              class="template-chip"
              @click="insertTemplate('Please verify contract dates and daily hours match the ITC academic calendar.')"
            >
              <AppIcon name="clipboard-text" :size="14" />
              <span>Contract Check</span>
            </button>
            <button
              type="button"
              class="template-chip"
              @click="insertTemplate('Please confirm with the company that tasks involve real software engineering responsibilities.')"
            >
              <AppIcon name="briefcase" :size="14" />
              <span>Scope Check</span>
            </button>
            <button
              type="button"
              class="template-chip"
              @click="insertTemplate('Vetted and approved. Good company for software engineering placement.')"
            >
              <AppIcon name="check-circle" :size="14" />
              <span>Vetted &amp; Approved</span>
            </button>
          </div>

          <form class="comment-form" novalidate @submit.prevent="handleAddComment">
            <div style="display: flex; flex-direction: column; gap: 0.5rem">
              <input
                v-model="commentBody"
                type="text"
                placeholder="Write a message or guidance note..."
                aria-label="Write a comment"
                style="width: 100%"
              />
              <button
                class="btn btn-primary btn-sm"
                type="submit"
                :disabled="store.saving"
                style="align-self: flex-end"
              >
                Send Message
              </button>
            </div>
            <div v-if="commentError" class="error" style="margin-top: 0.4rem">{{ commentError }}</div>
          </form>
        </section>
      </div>

      <!-- POST-APPROVAL INTERNSHIP EXECUTION & SUPERVISION WORKSPACE -->
      <section v-if="isPostApprovalActive" class="post-approval-workspace">
        <div class="workspace-header-banner">
          <div class="workspace-header-left">
            <span class="workspace-pill">POST-APPROVAL INTERNSHIP SUPERVISION</span>
            <h2 class="workspace-title">
              Company Tasks, Advisor Meetings (1+), &amp; School Defense Evaluation — {{ detail.company }}
            </h2>
            <p class="workspace-sub">
              Now that this offer is approved, track weekly company engineering tasks, log 1 or more supervision meetings with your advisor, and complete final school evaluation for internship defense and report submission.
            </p>
          </div>

          <div class="workspace-header-right">
            <RouterLink
              :to="isAdvisor ? `/advisor/reports?studentId=${detail.studentId}` : '/reports'"
              class="btn btn-primary btn-sm"
            >
              <AppIcon name="school" :size="15" />
              <span>{{ isAdvisor ? 'Evaluate Report & Clear Defense' : 'Open Full Report & Defense Hub' }}</span>
            </RouterLink>
          </div>
        </div>

        <div class="workspace-columns">
          <!-- Column 1: Company Work & Tasks Assigned -->
          <div class="card workspace-card">
            <div class="workspace-card-head">
              <div>
                <h3 class="workspace-card-title">
                  <AppIcon name="briefcase" :size="17" />
                  <span>Company Work &amp; Tasks ({{ studentWorkLogs.length }})</span>
                </h3>
                <p class="workspace-card-desc">
                  Weekly engineering tasks assigned at {{ detail.company }} &amp; advisor verification
                </p>
              </div>
              <button
                v-if="isStudent"
                type="button"
                class="btn btn-primary btn-sm"
                @click="openTaskForm"
              >
                <AppIcon name="plus" :size="14" />
                <span>Add Company Task</span>
              </button>
            </div>

            <!-- Inline Add Task Form (Student) -->
            <form v-if="showTaskForm" class="inline-form-box" @submit.prevent="handleSaveTask">
              <div class="inline-form-row">
                <div>
                  <label class="inline-label">Week #</label>
                  <input v-model.number="taskForm.weekNumber" type="number" min="1" max="24" required />
                </div>
                <div style="flex: 1">
                  <label class="inline-label">Task Title *</label>
                  <input v-model="taskForm.title" type="text" placeholder="e.g. Payment Microservice API" required />
                </div>
              </div>
              <div>
                <label class="inline-label">Description &amp; Deliverables</label>
                <textarea v-model="taskForm.description" rows="2" placeholder="Describe work completed at the company"></textarea>
              </div>
              <div>
                <label class="inline-label">Skills / Stack (comma separated)</label>
                <input v-model="taskForm.skillsInput" type="text" placeholder="Spring Boot, Vue 3, PostgreSQL" />
              </div>
              <div class="inline-form-actions">
                <button type="button" class="btn btn-sm" @click="showTaskForm = false">Cancel</button>
                <button type="submit" class="btn btn-primary btn-sm">Save Task</button>
              </div>
            </form>

            <div v-if="studentWorkLogs.length === 0" class="workspace-empty">
              No company tasks logged yet. Record weekly engineering tasks so your advisor can track your progress.
            </div>

            <div v-else class="workspace-item-list">
              <div v-for="log in studentWorkLogs" :key="log.id" class="workspace-item">
                <div class="workspace-item-top">
                  <div class="flex items-center gap-2">
                    <span class="week-pill">Week {{ log.weekNumber }}</span>
                    <strong class="text-sm">{{ log.title }}</strong>
                  </div>
                  <span class="text-xs text-slate-500">{{ log.date }}</span>
                </div>
                <p class="workspace-item-body">{{ log.description }}</p>
                <div class="flex flex-wrap gap-1">
                  <span v-for="skill in log.skills" :key="skill" class="skill-chip">{{ skill }}</span>
                </div>

                <div v-if="log.advisorRemark" class="advisor-remark-box">
                  <AppIcon name="check-circle" :size="14" />
                  <span><strong>Advisor Verified:</strong> {{ log.advisorRemark }}</span>
                </div>

                <!-- Advisor Quick Verify / Add Remark -->
                <div v-if="isAdvisor" class="mt-1">
                  <div v-if="editingRemarkLogId === log.id" class="flex gap-1.5 items-center mt-1">
                    <input
                      v-model="remarkDraft"
                      type="text"
                      placeholder="Enter advisor verification remark..."
                      style="flex: 1; font-size: 0.78rem; padding: 0.3rem 0.5rem"
                    />
                    <button type="button" class="btn btn-primary btn-sm" @click="saveAdvisorRemark(log.id)">
                      Save
                    </button>
                    <button type="button" class="btn btn-sm" @click="editingRemarkLogId = null">
                      Cancel
                    </button>
                  </div>
                  <button
                    v-else
                    type="button"
                    class="btn btn-sm"
                    style="font-size: 0.74rem; padding: 0.2rem 0.55rem"
                    @click="startEditRemark(log.id, log.advisorRemark)"
                  >
                    <AppIcon name="check" :size="13" />
                    <span>{{ log.advisorRemark ? 'Update Verification Remark' : 'Verify Task / Add Remark' }}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- Column 2: Advisor Supervision Meetings (1+ Required) & School Defense Status -->
          <div class="flex flex-col gap-3">
            <!-- Advisor Supervision Meetings Card -->
            <div class="card workspace-card">
              <div class="workspace-card-head">
                <div>
                  <h3 class="workspace-card-title">
                    <AppIcon name="calendar" :size="17" />
                    <span>Advisor Supervision Meetings</span>
                  </h3>
                  <p class="workspace-card-desc">
                    Meet 1 or more times with your advisor to update internship work progress
                  </p>
                </div>
                <button
                  type="button"
                  class="btn btn-primary btn-sm"
                  @click="openMeetingForm"
                >
                  <AppIcon name="plus" :size="14" />
                  <span>Log Meeting</span>
                </button>
              </div>

              <!-- Requirement Badge -->
              <div
                class="req-status-strip"
                :class="studentMeetings.length >= 1 ? 'req-met' : 'req-pending'"
              >
                <AppIcon :name="studentMeetings.length >= 1 ? 'check-circle' : 'clock-outline'" :size="15" />
                <span>
                  {{ studentMeetings.length }} / 1+ Required Supervision Meetings Completed
                </span>
              </div>

              <!-- Inline Log Meeting Form -->
              <form v-if="showMeetingForm" class="inline-form-box" @submit.prevent="handleSaveMeeting">
                <div class="inline-form-row">
                  <div>
                    <label class="inline-label">Meeting #</label>
                    <input v-model.number="meetingForm.meetingNumber" type="number" min="1" max="12" required />
                  </div>
                  <div style="flex: 1">
                    <label class="inline-label">Date *</label>
                    <input v-model="meetingForm.date" type="date" required />
                  </div>
                </div>
                <div>
                  <label class="inline-label">Discussion Topic *</label>
                  <input v-model="meetingForm.topic" type="text" placeholder="e.g. Midterm Work Update & Architecture Review" required />
                </div>
                <div>
                  <label class="inline-label">Progress Notes</label>
                  <textarea v-model="meetingForm.notes" rows="2" placeholder="Key updates shared with advisor"></textarea>
                </div>
                <div v-if="isAdvisor">
                  <label class="inline-label">Advisor Feedback</label>
                  <input v-model="meetingForm.advisorFeedback" type="text" placeholder="Feedback on student work" />
                </div>
                <div class="inline-form-actions">
                  <button type="button" class="btn btn-sm" @click="showMeetingForm = false">Cancel</button>
                  <button type="submit" class="btn btn-primary btn-sm">Save Meeting</button>
                </div>
              </form>

              <div v-if="studentMeetings.length === 0" class="workspace-empty">
                No supervision meetings logged yet. Schedule at least 1 meeting with your advisor during your internship.
              </div>

              <div v-else class="workspace-item-list">
                <div v-for="mtg in studentMeetings" :key="mtg.id" class="workspace-item">
                  <div class="workspace-item-top">
                    <div class="flex items-center gap-2">
                      <span class="week-pill">Meeting #{{ mtg.meetingNumber }}</span>
                      <strong class="text-sm">{{ mtg.topic }}</strong>
                    </div>
                    <span class="text-xs text-slate-500">{{ mtg.date }}</span>
                  </div>
                  <p class="workspace-item-body">{{ mtg.notes }}</p>
                  <div v-if="mtg.advisorFeedback" class="advisor-remark-box">
                    <AppIcon name="comment-text" :size="14" />
                    <span><strong>Advisor Feedback:</strong> {{ mtg.advisorFeedback }}</span>
                  </div>
                </div>
              </div>
            </div>

            <!-- End-of-Internship Evaluation & School Defense Card -->
            <div class="card workspace-card defense-summary-box">
              <div class="workspace-card-head">
                <div>
                  <h3 class="workspace-card-title">
                    <AppIcon name="shield-check" :size="17" />
                    <span>End-of-Internship Evaluation &amp; School Defense</span>
                  </h3>
                  <p class="workspace-card-desc">
                    Advisor reviews whether work passes school requirements for defense &amp; report submission
                  </p>
                </div>
                <span
                  class="defense-status-pill"
                  :class="studentReport?.defenseStatus === 'CLEARED_FOR_DEFENSE' ? 'cleared' : 'pending'"
                >
                  {{ studentReport?.defenseStatus ?? 'NOT_SUBMITTED' }}
                </span>
              </div>

              <div v-if="studentReport" class="defense-report-mini">
                <div class="text-sm font-bold text-slate-900">{{ studentReport.reportTitle }}</div>
                <div class="text-xs text-slate-500 mt-0.5">
                  PDF: <strong>{{ studentReport.reportPdfName }}</strong>
                  <span v-if="studentReport.advisorGrade"> · Advisor Grade: <strong>{{ studentReport.advisorGrade }}</strong></span>
                  <span v-if="studentReport.defenseDate"> · Defense Date: <strong>{{ studentReport.defenseDate }}</strong></span>
                </div>
                <p v-if="studentReport.advisorComments" class="text-xs text-slate-700 mt-1.5 mb-0 bg-white p-2 rounded border">
                  <strong>Advisor Evaluation:</strong> "{{ studentReport.advisorComments }}"
                </p>
              </div>
              <div v-else class="text-xs text-slate-500 py-2">
                Final internship report has not been submitted yet. Complete company tasks and at least 1 advisor meeting before submitting.
              </div>

              <div class="mt-2 pt-2 border-t flex justify-end">
                <RouterLink
                  :to="isAdvisor ? `/advisor/reports?studentId=${detail.studentId}` : '/reports'"
                  class="btn btn-primary btn-sm"
                >
                  <AppIcon name="school" :size="14" />
                  <span>{{ isAdvisor ? 'Review Tasks & Clear for Defense' : 'Go to Report & Defense Workspace' }}</span>
                </RouterLink>
              </div>
            </div>
          </div>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.comments {
  list-style: none;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin: 0 0 1rem;
}

.comment-form {
  margin-top: 0.75rem;
}

/* Post-Approval Internship Execution & Supervision Workspace */
.post-approval-workspace {
  margin-top: 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}

.workspace-header-banner {
  background: linear-gradient(135deg, #eef2ff 0%, #f0fdf4 100%);
  border: 1.5px solid #a5b4fc;
  border-radius: 12px;
  padding: 1.15rem 1.35rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 1rem;
}

.workspace-header-left {
  max-width: 780px;
}

.workspace-pill {
  display: inline-block;
  font-size: 0.68rem;
  font-weight: 800;
  letter-spacing: 0.05em;
  background: #1e2974;
  color: #ffffff;
  padding: 0.15rem 0.55rem;
  border-radius: 999px;
  margin-bottom: 0.35rem;
}

.workspace-title {
  margin: 0;
  font-size: 1.1rem;
  font-weight: 700;
  color: #0f172a;
}

.workspace-sub {
  margin: 0.25rem 0 0;
  font-size: 0.825rem;
  color: #334155;
}

.workspace-columns {
  display: grid;
  grid-template-columns: 1.15fr 1fr;
  gap: 1.25rem;
  align-items: start;
}

@media (max-width: 1024px) {
  .workspace-columns {
    grid-template-columns: 1fr;
  }
}

.workspace-card {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.workspace-card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.workspace-card-title {
  margin: 0;
  font-size: 0.98rem;
  font-weight: 700;
  color: #0f172a;
  display: flex;
  align-items: center;
  gap: 0.45rem;
}

.workspace-card-desc {
  margin: 0.15rem 0 0;
  font-size: 0.775rem;
  color: #64748b;
}

.req-status-strip {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.45rem 0.75rem;
  border-radius: 8px;
  font-size: 0.78rem;
  font-weight: 700;
}

.req-status-strip.req-met {
  background: #f0fdf4;
  border: 1px solid #86efac;
  color: #15803d;
}

.req-status-strip.req-pending {
  background: #fefce8;
  border: 1px solid #fde047;
  color: #b45309;
}

.inline-form-box {
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  padding: 0.85rem;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.inline-form-row {
  display: flex;
  gap: 0.6rem;
  flex-wrap: wrap;
}

.inline-label {
  display: block;
  font-size: 0.72rem;
  font-weight: 700;
  color: #334155;
  margin-bottom: 0.2rem;
}

.inline-form-box input,
.inline-form-box textarea {
  width: 100%;
  font-size: 0.825rem;
  padding: 0.4rem 0.55rem;
}

.inline-form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.45rem;
}

.workspace-empty {
  padding: 1.25rem;
  text-align: center;
  font-size: 0.8rem;
  color: #64748b;
  background: #f8fafc;
  border: 1px dashed #cbd5e1;
  border-radius: 8px;
}

.workspace-item-list {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.workspace-item {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 0.75rem 0.85rem;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.workspace-item-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.week-pill {
  font-size: 0.7rem;
  font-weight: 700;
  background: #eef2ff;
  color: #1e2974;
  padding: 0.1rem 0.45rem;
  border-radius: 4px;
}

.workspace-item-body {
  margin: 0;
  font-size: 0.8rem;
  color: #334155;
  line-height: 1.45;
}

.skill-chip {
  font-size: 0.68rem;
  font-weight: 600;
  padding: 0.1rem 0.45rem;
  border-radius: 4px;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  color: #475569;
}

.advisor-remark-box {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  background: #ffffff;
  border: 1px solid #bbf7d0;
  color: #15803d;
  padding: 0.4rem 0.6rem;
  border-radius: 6px;
  font-size: 0.76rem;
}

.defense-summary-box {
  background: #f8fafc;
}

.defense-status-pill {
  font-size: 0.7rem;
  font-weight: 800;
  padding: 0.2rem 0.55rem;
  border-radius: 999px;
}

.defense-status-pill.cleared {
  background: #dcfce7;
  color: #15803d;
}

.defense-status-pill.pending {
  background: #fefce8;
  color: #b45309;
}

.defense-report-mini {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 0.75rem;
}
</style>
