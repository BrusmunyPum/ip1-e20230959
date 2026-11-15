<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import AppIcon from '../../components/AppIcon.vue'
import { useApplicationsStore } from '../../stores/applications'
import { useAuthStore } from '../../stores/auth'
import { useInternshipStore } from '../../stores/internship'
import type {
  InternshipReport,
  InternshipWorkLog,
  SchoolRequirementChecks,
  SupervisionMeeting,
} from '../../types/models'

const route = useRoute()
const auth = useAuthStore()
const appStore = useApplicationsStore()
const internshipStore = useInternshipStore()

onMounted(async () => {
  await appStore.fetchList()
  const qStudentId = Number(route.query.studentId)
  if (!Number.isNaN(qStudentId) && students.value.some((s) => s.id === qStudentId)) {
    selectedStudentId.value = qStudentId
  }
})

watch(
  () => route.query.studentId,
  (val) => {
    const qId = Number(val)
    if (!Number.isNaN(qId) && students.value.some((s) => s.id === qId)) {
      selectedStudentId.value = qId
    }
  },
)

const advisorName = computed(() => auth.user?.fullName ?? 'Faculty Advisor')
const students = computed(() => appStore.assignedStudents ?? [])

const selectedStudentId = ref<number>(2)

watch(
  students,
  (list) => {
    const qId = Number(route.query.studentId)
    if (!Number.isNaN(qId) && list.some((s) => s.id === qId)) {
      selectedStudentId.value = qId
      return
    }
    if (list.length > 0 && !list.some((s) => s.id === selectedStudentId.value)) {
      selectedStudentId.value = list[0]!.id
    }
  },
  { immediate: true },
)

const selectedStudent = computed(
  () => students.value.find((s) => s.id === selectedStudentId.value) ?? students.value[0] ?? null,
)

const activeStudentId = computed(() => selectedStudent.value?.id ?? selectedStudentId.value)

const selectedStudentApp = computed(() => {
  const sourceApps = appStore.allItems.length > 0 ? appStore.allItems : appStore.items
  const apps = sourceApps.filter((a) => a.studentId === activeStudentId.value)
  return (
    apps.find((a) => a.status === 'ACCEPTED') ??
    apps.find((a) => a.status === 'OFFER' && a.approvedById !== null) ??
    apps.find((a) => a.status === 'OFFER') ??
    apps[0] ??
    null
  )
})

const studentReport = computed<InternshipReport | null>(() => {
  return internshipStore.reports.find((r) => r.studentId === activeStudentId.value) ?? null
})

const studentMeetings = computed(() =>
  internshipStore.getMeetingsForStudent(activeStudentId.value),
)

const studentWorkLogs = computed(() =>
  internshipStore.getWorkLogsForStudent(activeStudentId.value),
)

const totalTaskHours = computed(() =>
  studentWorkLogs.value.reduce((acc, w) => acc + (w.hoursWorked ?? 40), 0),
)

const verifiedTasksCount = computed(
  () => studentWorkLogs.value.filter((w) => w.advisorVerified || Boolean(w.advisorRemark)).length,
)

// Interactive ITC School Requirement Evaluation Checklist
const requirementChecks = ref<SchoolRequirementChecks>({
  minHoursMet: true,
  companyEvalSigned: true,
  meetingsCompleted: true,
  reportFormatted: true,
})

watch(
  studentReport,
  (rep) => {
    if (rep?.schoolRequirementChecks) {
      requirementChecks.value = { ...rep.schoolRequirementChecks }
    } else {
      requirementChecks.value = {
        minHoursMet: studentWorkLogs.value.length >= 1,
        companyEvalSigned: true,
        meetingsCompleted: studentMeetings.value.length >= 1,
        reportFormatted: Boolean(rep),
      }
    }
  },
  { immediate: true },
)

const completedChecksCount = computed(() => {
  const c = requirementChecks.value
  return [c.minHoursMet, c.companyEvalSigned, c.meetingsCompleted, c.reportFormatted].filter(Boolean)
    .length
})

// Inline Task Verification State
const verifyingTaskId = ref<number | null>(null)
const taskRemarkText = ref('')

function startTaskVerify(task: InternshipWorkLog): void {
  verifyingTaskId.value = task.id
  taskRemarkText.value =
    task.advisorRemark ?? 'Verified company task deliverables and software engineering alignment.'
}

function confirmTaskVerify(taskId: number): void {
  internshipStore.verifyWorkLog(taskId, taskRemarkText.value, true)
  verifyingTaskId.value = null
}

// Inline Meeting Feedback State
const editingMeetingId = ref<number | null>(null)
const meetingFeedbackText = ref('')

function startMeetingFeedback(meeting: SupervisionMeeting): void {
  editingMeetingId.value = meeting.id
  meetingFeedbackText.value = meeting.advisorFeedback ?? ''
}

function confirmMeetingFeedback(meetingId: number): void {
  internshipStore.updateMeetingFeedback(meetingId, meetingFeedbackText.value, 'COMPLETED')
  editingMeetingId.value = null
}

// Decision Modal State
const showDecisionModal = ref(false)
const decisionType = ref<'CLEAR_DEFENSE' | 'REQUEST_REVISION'>('CLEAR_DEFENSE')
const decisionGrade = ref<'EXCELLENT' | 'PASS' | 'REVISION_NEEDED'>('EXCELLENT')
const decisionComments = ref('')
const defenseDate = ref('2026-11-28')
const juryRoom = ref('Room I4-301, ITC Building B')
const juryCommittee = ref('Dr. SOKha (Chair), Mr. CHUN Thavorac (Advisor), Ms. KEO Rachana (Examiner)')

// Add Meeting Modal State
const showLogMeetingModal = ref(false)
const newMeeting = ref({
  topic: 'Pre-Defense Report & Architecture Review',
  date: new Date().toISOString().split('T')[0] ?? '2026-11-15',
  locationOrLink: 'Room I4-203, ITC Building B',
  notes: 'Reviewed final API benchmark metrics and slides for committee.',
  actionItems: 'Finalize defense slide deck and bring signed company logbook.',
  feedback: 'Ready for defense presentation.',
})

function openClearDefenseModal(): void {
  decisionType.value = 'CLEAR_DEFENSE'
  decisionGrade.value = studentReport.value?.advisorGrade === 'PASS' ? 'PASS' : 'EXCELLENT'
  decisionComments.value =
    studentReport.value?.advisorComments ??
    'Exemplary technical deliverables, verified weekly company tasks, and comprehensive report meeting all ITC I4 software engineering requirements. Officially approved and cleared for school defense.'
  defenseDate.value = studentReport.value?.defenseDate ?? '2026-11-28'
  juryRoom.value = studentReport.value?.juryRoom ?? 'Room I4-301, ITC Building B'
  juryCommittee.value =
    studentReport.value?.juryCommittee ??
    `Dr. SOKha (Chair), ${advisorName.value} (Advisor), Ms. KEO Rachana (Examiner)`
  showDecisionModal.value = true
}

function openRevisionModal(): void {
  decisionType.value = 'REQUEST_REVISION'
  decisionGrade.value = 'REVISION_NEEDED'
  decisionComments.value =
    'Please add architectural sequence diagrams, complete company supervisor evaluation signature, and clarify the database indexing strategy.'
  showDecisionModal.value = true
}

function handleConfirmDecision(): void {
  if (!studentReport.value) return

  internshipStore.evaluateDefenseClearance({
    reportId: studentReport.value.id,
    decision: decisionType.value,
    grade: decisionGrade.value,
    comments: decisionComments.value,
    defenseDate: defenseDate.value,
    juryRoom: juryRoom.value,
    juryCommittee: juryCommittee.value,
    schoolRequirementChecks: requirementChecks.value,
  })

  showDecisionModal.value = false
}

function handleAdvisorAddMeeting(): void {
  if (!selectedStudent.value || !newMeeting.value.topic.trim()) return

  const currentMeetingsCount = studentMeetings.value.length
  internshipStore.logMeeting({
    studentId: selectedStudent.value.id,
    studentName: selectedStudent.value.fullName,
    applicationId: selectedStudentApp.value?.id,
    meetingNumber: currentMeetingsCount + 1,
    date: newMeeting.value.date,
    locationOrLink: newMeeting.value.locationOrLink,
    topic: newMeeting.value.topic,
    notes: newMeeting.value.notes,
    actionItems: newMeeting.value.actionItems,
    advisorFeedback: newMeeting.value.feedback,
    status: 'COMPLETED',
  })

  showLogMeetingModal.value = false
}
</script>

<template>
  <div class="pms-dashboard-wrapper">
    <!-- ONE SINGLE UNIFIED PMS CARD -->
    <div class="pms-dashboard-card">
      <!-- Top Action Controls -->
      <div class="pms-card-actions-bar">
        <div class="pms-top-actions">
          <button
            type="button"
            class="pms-action-primary-btn"
            :disabled="!selectedStudent"
            title="Log supervision meeting with selected student"
            @click="showLogMeetingModal = true"
          >
            <AppIcon name="calendar" :size="15" />
            <span>Log Supervision Meeting</span>
          </button>
        </div>
      </div>

      <!-- Cohort Summary Metric Cards Row -->
      <div class="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div class="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
          <div>
            <div class="text-xs text-slate-500 font-semibold">Supervised Students</div>
            <div class="text-xl font-bold text-slate-900 mt-0.5">{{ students.length }}</div>
          </div>
          <div class="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center">
            <AppIcon name="account-group" :size="20" />
          </div>
        </div>

        <div class="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
          <div>
            <div class="text-xs text-slate-500 font-semibold">Final Reports Submitted</div>
            <div class="text-xl font-bold text-slate-900 mt-0.5">{{ internshipStore.advisorSupervisedReports.length }}</div>
          </div>
          <div class="w-9 h-9 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
            <AppIcon name="file-document" :size="20" />
          </div>
        </div>

        <div class="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
          <div>
            <div class="text-xs text-slate-500 font-semibold">Supervision Meetings</div>
            <div class="text-xl font-bold text-slate-900 mt-0.5">{{ internshipStore.advisorSupervisedMeetings.length }}</div>
          </div>
          <div class="w-9 h-9 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center">
            <AppIcon name="calendar" :size="20" />
          </div>
        </div>

        <div class="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
          <div>
            <div class="text-xs text-slate-500 font-semibold">Cleared for Defense</div>
            <div class="text-xl font-bold text-emerald-700 mt-0.5">
              {{ internshipStore.advisorSupervisedReports.filter(r => r.defenseStatus === 'CLEARED_FOR_DEFENSE').length }} / {{ students.length }}
            </div>
          </div>
          <div class="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
            <AppIcon name="shield-check" :size="20" />
          </div>
        </div>
      </div>

      <!-- Student Selector Pill Row -->
      <div class="flex items-center gap-2 pt-2 border-t border-slate-100 flex-wrap">
        <span class="text-xs font-semibold text-slate-500">Select Supervised Student:</span>
        <button
          v-for="s in students"
          :key="s.id"
          type="button"
          class="student-pill-btn"
          :class="{ active: selectedStudentId === s.id }"
          @click="selectedStudentId = s.id"
        >
          <span class="avatar-bubble mini-bubble" style="background: #1e2974">
            {{ s.fullName.charAt(0) }}
          </span>
          <span>{{ s.fullName }}</span>
        </button>
      </div>

      <!-- State: Loading / Error / Selected Student Details Grid -->
      <div v-if="appStore.loading" class="state-box" style="margin: 1rem 0; border-style: none">
        Loading student reports and defense roster...
      </div>

      <div v-else-if="appStore.error" class="alert alert-error" role="alert">
        <p>{{ appStore.error }}</p>
        <button class="btn btn-sm" type="button" @click="appStore.fetchList()">Retry</button>
      </div>

      <!-- Main Selected Student Details Grid -->
      <div v-else-if="selectedStudent" class="pms-summary-grid">
        <!-- Left Column: Final Report, ITC School Requirement Checklist & Defense Decision Gate -->
        <div class="pms-total-widget">
          <div class="total-widget-header">
            <div>
              <span class="font-bold text-slate-900 text-sm">
                Final Internship Report & School Defense Gate
              </span>
              <div class="text-xs text-slate-500">
                {{ selectedStudent.fullName }} · {{ studentReport?.company ?? selectedStudentApp?.company ?? 'No Active Placement' }} ({{ studentReport?.position ?? selectedStudentApp?.position ?? 'Candidate' }})
              </div>
            </div>

            <!-- Current Defense Status Badge -->
            <span
              v-if="studentReport?.defenseStatus === 'CLEARED_FOR_DEFENSE'"
              class="badge"
              style="background: #f0fdf4; color: #15803d; font-weight: 700; font-size: 0.72rem"
            >
              Cleared for Defense
            </span>
            <span
              v-else-if="studentReport?.defenseStatus === 'UNDER_REVIEW'"
              class="badge"
              style="background: #fefce8; color: #b45309; font-weight: 700; font-size: 0.72rem"
            >
              Under Review
            </span>
            <span
              v-else-if="studentReport?.defenseStatus === 'NEEDS_REVISION'"
              class="badge"
              style="background: #fef2f2; color: #dc2626; font-weight: 700; font-size: 0.72rem"
            >
              Revisions Needed
            </span>
            <span v-else class="badge" style="background: #f1f5f9; color: #64748b; font-size: 0.72rem">
              Not Submitted
            </span>
          </div>

          <!-- Report Details (if submitted) -->
          <div v-if="studentReport" class="flex flex-col gap-3">
            <div>
              <h4 class="text-sm font-bold text-slate-900 m-0">{{ studentReport.reportTitle }}</h4>
              <div class="text-xs text-slate-500 mt-1 flex items-center gap-2 flex-wrap">
                <span>Submitted: {{ studentReport.submittedAt }}</span>
                <span>•</span>
                <span>Hours Completed: <strong>{{ studentReport.totalHoursCompleted ?? totalTaskHours }} hrs</strong></span>
                <span>•</span>
                <span class="inline-flex items-center gap-1 font-semibold text-indigo-700">
                  <AppIcon name="file-document" :size="14" />
                  <span>{{ studentReport.reportPdfName }}</span>
                </span>
              </div>
            </div>

            <div class="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 leading-relaxed">
              <strong>Executive Summary:</strong>
              <p class="mt-1 mb-0">{{ studentReport.executiveSummary }}</p>
            </div>

            <!-- Interactive ITC School Requirement Evaluation Checklist -->
            <div class="p-3 bg-white border border-slate-200 rounded-lg">
              <div class="flex items-center justify-between mb-2">
                <span class="text-xs font-bold text-slate-900">
                  ITC School Requirement Verification Checklist
                </span>
                <span class="meta-pill" style="background: #eef2ff; color: #1e2974; font-weight: 700">
                  {{ completedChecksCount }} / 4 Verified
                </span>
              </div>
              <div class="flex flex-col gap-1.5 text-xs text-slate-700">
                <label class="checklist-row">
                  <input v-model="requirementChecks.minHoursMet" type="checkbox" />
                  <span>1. Minimum 300+ internship hours & weekly company tasks verified ({{ totalTaskHours }}h logged)</span>
                </label>
                <label class="checklist-row">
                  <input v-model="requirementChecks.companyEvalSigned" type="checkbox" />
                  <span>2. Host company supervisor evaluation form signed & stamped</span>
                </label>
                <label class="checklist-row">
                  <input v-model="requirementChecks.meetingsCompleted" type="checkbox" />
                  <span>3. Supervision meetings completed with faculty advisor ({{ studentMeetings.length }} held)</span>
                </label>
                <label class="checklist-row">
                  <input v-model="requirementChecks.reportFormatted" type="checkbox" />
                  <span>4. Final report follows official ITC GIC formatting & architecture standards</span>
                </label>
              </div>
            </div>

            <!-- Scheduled Defense Jury Info (when cleared) -->
            <div
              v-if="studentReport.defenseStatus === 'CLEARED_FOR_DEFENSE'"
              class="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 flex flex-col gap-1"
            >
              <div class="font-bold flex items-center justify-between">
                <span><AppIcon name="shield-check" :size="15" /> Official School Defense Scheduled</span>
                <span>Grade: {{ studentReport.advisorGrade ?? 'EXCELLENT' }}</span>
              </div>
              <div><strong>Defense Date:</strong> {{ studentReport.defenseDate ?? '2026-11-28' }}</div>
              <div><strong>Jury Room:</strong> {{ studentReport.juryRoom ?? 'Room I4-301, ITC Building B' }}</div>
              <div><strong>Jury Committee:</strong> {{ studentReport.juryCommittee ?? advisorName }}</div>
            </div>

            <div v-if="studentReport.advisorComments" class="p-2.5 bg-indigo-50 border border-indigo-200 rounded-lg text-xs text-indigo-900">
              <strong>Advisor Evaluation Notes:</strong>
              <p class="mt-1 mb-0">{{ studentReport.advisorComments }}</p>
            </div>

            <!-- Decision Gatekeeping Action Buttons -->
            <div class="flex items-center gap-2 pt-2 border-t border-slate-100 flex-wrap">
              <button
                type="button"
                class="btn btn-sm btn-primary"
                style="background: #15803d; border-color: #15803d"
                @click="openClearDefenseModal"
              >
                <AppIcon name="shield-check" :size="15" />
                <span>Approve & Clear for Defense</span>
              </button>

              <button
                type="button"
                class="btn btn-sm"
                @click="openRevisionModal"
              >
                <span>Request Revisions</span>
              </button>
            </div>
          </div>

          <div v-else class="text-center py-8 text-slate-400 text-xs">
            Student has not submitted the final internship report yet.
          </div>
        </div>

        <!-- Right Column: Supervision Meetings & Company Tasks Verification -->
        <div class="pms-chart-widget">
          <div class="chart-widget-header">
            <div>
              <span class="font-bold text-slate-900 text-sm">Supervision Meetings (1 or 2+ times)</span>
              <div class="text-xs text-slate-500">
                {{ studentMeetings.length }} meeting(s) recorded with {{ selectedStudent.fullName }}
              </div>
            </div>
            <button class="btn btn-sm" type="button" @click="showLogMeetingModal = true">
              <AppIcon name="plus" :size="14" />
              <span>Log Meeting</span>
            </button>
          </div>

          <!-- Supervision Meetings List -->
          <div class="flex flex-col gap-2 pt-1 max-h-56 overflow-y-auto">
            <div
              v-for="m in studentMeetings"
              :key="m.id"
              class="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
            >
              <div class="flex items-center justify-between font-semibold text-slate-800">
                <span>Meeting #{{ m.meetingNumber }}: {{ m.topic }}</span>
                <div class="flex items-center gap-1.5">
                  <span class="text-slate-500 font-normal">{{ m.date }}</span>
                  <button
                    type="button"
                    class="btn btn-sm"
                    style="padding: 0.1rem 0.4rem; font-size: 0.68rem"
                    @click="startMeetingFeedback(m)"
                  >
                    Feedback
                  </button>
                </div>
              </div>
              <div v-if="m.locationOrLink" class="text-slate-500 mt-0.5">
                Location: {{ m.locationOrLink }}
              </div>
              <p class="text-slate-600 m-0 mt-1">{{ m.notes }}</p>
              <div v-if="m.advisorFeedback && editingMeetingId !== m.id" class="mt-1 text-indigo-800 font-medium">
                Advisor Feedback: {{ m.advisorFeedback }}
              </div>

              <div v-if="editingMeetingId === m.id" class="mt-2 pt-2 border-t border-slate-200 flex items-center gap-1.5">
                <input
                  v-model="meetingFeedbackText"
                  type="text"
                  class="input text-xs flex-1"
                  placeholder="Enter advisor feedback..."
                />
                <button type="button" class="btn btn-sm btn-primary" @click="confirmMeetingFeedback(m.id)">
                  Save
                </button>
                <button type="button" class="btn btn-sm" @click="editingMeetingId = null">
                  Cancel
                </button>
              </div>
            </div>

            <div v-if="studentMeetings.length === 0" class="text-center py-4 text-slate-400 text-xs">
              No meetings logged yet for this student.
            </div>
          </div>

          <!-- Company Work Logs Verification Section -->
          <div class="pt-3 border-t border-slate-200">
            <div class="flex items-center justify-between mb-2">
              <span class="font-bold text-slate-900 text-xs">
                Weekly Company Tasks ({{ verifiedTasksCount }}/{{ studentWorkLogs.length }} Verified · {{ totalTaskHours }} hrs)
              </span>
            </div>
            <div class="flex flex-col gap-2 max-h-56 overflow-y-auto">
              <div
                v-for="w in studentWorkLogs"
                :key="w.id"
                class="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
              >
                <div class="flex items-start justify-between gap-2">
                  <div>
                    <div class="font-semibold text-slate-800">
                      Week {{ w.weekNumber }}: {{ w.title }} ({{ w.hoursWorked ?? 40 }}h)
                    </div>
                    <div class="text-slate-600 mt-0.5">{{ w.description }}</div>
                  </div>
                  <button
                    type="button"
                    class="btn btn-sm"
                    style="padding: 0.15rem 0.45rem; font-size: 0.7rem; flex-shrink: 0"
                    @click="startTaskVerify(w)"
                  >
                    <AppIcon name="check" :size="12" />
                    <span>{{ w.advisorVerified || w.advisorRemark ? 'Verified' : 'Verify Task' }}</span>
                  </button>
                </div>

                <div v-if="w.advisorRemark && verifyingTaskId !== w.id" class="mt-1.5 text-emerald-800 font-medium">
                  ✓ Advisor Remark: {{ w.advisorRemark }}
                </div>

                <div v-if="verifyingTaskId === w.id" class="mt-2 pt-2 border-t border-slate-200 flex items-center gap-1.5">
                  <input
                    v-model="taskRemarkText"
                    type="text"
                    class="input text-xs flex-1"
                    placeholder="Add verification remark..."
                  />
                  <button type="button" class="btn btn-sm btn-primary" @click="confirmTaskVerify(w.id)">
                    Verify
                  </button>
                  <button type="button" class="btn btn-sm" @click="verifyingTaskId = null">
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div v-else class="text-center py-12 text-slate-400 text-sm">
        No students currently assigned in supervision roster.
      </div>
    </div>

    <!-- Modal: Evaluate & Clear for Defense -->
    <div v-if="showDecisionModal" class="pms-modal-overlay" @click.self="showDecisionModal = false">
      <div class="pms-modal-card">
        <div class="pms-modal-header">
          <h3 class="m-0 text-sm font-bold text-slate-900">
            {{ decisionType === 'CLEAR_DEFENSE' ? 'Approve Report & Schedule School Defense' : 'Request Report Revisions' }}
          </h3>
          <button type="button" class="sidebar-close-btn" @click="showDecisionModal = false">
            <AppIcon name="close" :size="18" />
          </button>
        </div>
        <form class="flex flex-col gap-3 p-4" @submit.prevent="handleConfirmDecision">
          <div v-if="decisionType === 'CLEAR_DEFENSE'">
            <label class="form-label text-xs font-semibold block mb-1">Final Evaluation Grade</label>
            <select v-model="decisionGrade" class="input text-sm">
              <option value="EXCELLENT">EXCELLENT (Outstanding technical execution)</option>
              <option value="PASS">PASS (Satisfied all school requirements)</option>
            </select>
          </div>

          <div v-if="decisionType === 'CLEAR_DEFENSE'" class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label class="form-label text-xs font-semibold block mb-1">Scheduled Defense Date</label>
              <input v-model="defenseDate" type="date" class="input text-sm" required />
            </div>
            <div>
              <label class="form-label text-xs font-semibold block mb-1">Defense Jury Room</label>
              <input v-model="juryRoom" type="text" class="input text-sm" placeholder="Room I4-301, ITC Building B" required />
            </div>
          </div>

          <div v-if="decisionType === 'CLEAR_DEFENSE'">
            <label class="form-label text-xs font-semibold block mb-1">Jury Committee Members</label>
            <input
              v-model="juryCommittee"
              type="text"
              class="input text-sm"
              placeholder="Dr. SOKha (Chair), Mr. CHUN Thavorac (Advisor)"
              required
            />
          </div>

          <div>
            <label class="form-label text-xs font-semibold block mb-1">Advisor Evaluation Comments *</label>
            <textarea
              v-model="decisionComments"
              class="input text-sm"
              rows="4"
              placeholder="Official comments for the school defense committee and student records"
              required
            ></textarea>
          </div>

          <div class="flex justify-end gap-2 pt-2">
            <button type="button" class="btn btn-sm" @click="showDecisionModal = false">Cancel</button>
            <button
              type="submit"
              class="btn btn-sm btn-primary"
              :style="decisionType === 'CLEAR_DEFENSE' ? { background: '#15803d', borderColor: '#15803d' } : {}"
            >
              {{ decisionType === 'CLEAR_DEFENSE' ? 'Confirm Defense Clearance' : 'Send Revision Notes' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Modal: Advisor Log Meeting -->
    <div v-if="showLogMeetingModal" class="pms-modal-overlay" @click.self="showLogMeetingModal = false">
      <div class="pms-modal-card">
        <div class="pms-modal-header">
          <h3 class="m-0 text-sm font-bold text-slate-900">
            Log Supervision Meeting with {{ selectedStudent?.fullName }}
          </h3>
          <button type="button" class="sidebar-close-btn" @click="showLogMeetingModal = false">
            <AppIcon name="close" :size="18" />
          </button>
        </div>
        <form class="flex flex-col gap-3 p-4" @submit.prevent="handleAdvisorAddMeeting">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label class="form-label text-xs font-semibold block mb-1">Date</label>
              <input v-model="newMeeting.date" type="date" class="input text-sm" required />
            </div>
            <div>
              <label class="form-label text-xs font-semibold block mb-1">Location / Link</label>
              <input v-model="newMeeting.locationOrLink" type="text" class="input text-sm" placeholder="Room I4-203 or Google Meet" />
            </div>
          </div>
          <div>
            <label class="form-label text-xs font-semibold block mb-1">Meeting Topic *</label>
            <input v-model="newMeeting.topic" type="text" class="input text-sm" placeholder="e.g. Midterm Progress & API Architecture" required />
          </div>
          <div>
            <label class="form-label text-xs font-semibold block mb-1">Discussion Summary</label>
            <textarea v-model="newMeeting.notes" class="input text-sm" rows="2" placeholder="Notes on student progress"></textarea>
          </div>
          <div>
            <label class="form-label text-xs font-semibold block mb-1">Advisor Recommendations / Action Items</label>
            <textarea v-model="newMeeting.feedback" class="input text-sm" rows="2" placeholder="Feedback given to student"></textarea>
          </div>
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" class="btn btn-sm" @click="showLogMeetingModal = false">Cancel</button>
            <button type="submit" class="btn btn-sm btn-primary">Save Meeting</button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<style scoped>
.student-pill-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.3rem 0.65rem 0.3rem 0.35rem;
  border-radius: 999px;
  background: #f1f5f9;
  border: 1px solid var(--color-border);
  font-size: 0.775rem;
  font-weight: 600;
  color: #334155;
  cursor: pointer;
  transition: all 0.15s;
}

.student-pill-btn:hover {
  background: #e2e8f0;
}

.student-pill-btn.active {
  background: #eef2ff;
  border-color: #1e2974;
  color: #1e2974;
}

.mini-bubble {
  width: 22px;
  height: 22px;
  font-size: 0.65rem;
  margin: 0;
}

.checklist-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  cursor: pointer;
  padding: 0.2rem 0;
}

/* Modal */
.pms-modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
  padding: 1rem;
  backdrop-filter: blur(2px);
}

.pms-modal-card {
  background: #ffffff;
  border-radius: 12px;
  width: 100%;
  max-width: 520px;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1);
  overflow: hidden;
}

.pms-modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.85rem 1rem;
  border-bottom: 1px solid var(--color-border);
}
</style>
