<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import AppIcon from '../../components/AppIcon.vue'
import { useApplicationsStore } from '../../stores/applications'
import { useAuthStore } from '../../stores/auth'
import { useInternshipStore } from '../../stores/internship'
import type { TaskStatus } from '../../types/models'

const route = useRoute()
const auth = useAuthStore()
const appStore = useApplicationsStore()
const internshipStore = useInternshipStore()

type ReportTab = 'worklogs' | 'meetings' | 'defense' | 'submit'
const activeTab = ref<ReportTab>('defense')

onMounted(async () => {
  await appStore.fetchList()
  const qTab = route.query.tab
  if (qTab === 'worklogs' || qTab === 'meetings' || qTab === 'defense' || qTab === 'submit') {
    activeTab.value = qTab
  }
})

watch(
  () => route.query.tab,
  (qTab) => {
    if (qTab === 'worklogs' || qTab === 'meetings' || qTab === 'defense' || qTab === 'submit') {
      activeTab.value = qTab
    }
  },
)

// Quick form states
const showAddLogModal = ref(false)
const showAddMeetingModal = ref(false)
const submitNotice = ref('')
const workLogError = ref('')
const meetingError = ref('')
const reportError = ref('')
const pdfError = ref('')

const newLog = ref({
  company: '',
  weekNumber: 1,
  title: '',
  description: '',
  skillsInput: '',
  hoursWorked: 40,
  taskStatus: 'COMPLETED' as 'IN_PROGRESS' | 'COMPLETED',
})

const newMeeting = ref({
  meetingNumber: 1,
  date: new Date().toISOString().split('T')[0] ?? '2026-11-15',
  topic: '',
  notes: '',
  status: 'COMPLETED' as 'COMPLETED' | 'SCHEDULED',
})

const reportForm = ref({
  company: '',
  position: '',
  reportTitle: '',
  reportPdfName: 'ITC-I4-Final-Internship-Report.pdf',
  totalHours: 480,
  executiveSummary: '',
  selfCheckMeetings: true,
  selfCheckTasks: true,
  selfCheckCompanyEval: true,
  selfCheckFormatted: true,
})

const studentName = computed(() => auth.user?.fullName ?? 'Student')
const advisorName = computed(() => auth.user?.advisorName ?? 'Mr. CHUN Thavorac')
const myReport = computed(() => internshipStore.myReport)
const myMeetings = computed(() => internshipStore.myMeetings)
const myWorkLogs = computed(() => internshipStore.myWorkLogs)

const sourceApps = computed(() =>
  appStore.allItems.length > 0 ? appStore.allItems : appStore.items,
)

const approvedOrAcceptedApp = computed(
  () =>
    sourceApps.value.find(
      (a) => a.status === 'ACCEPTED' || (a.status === 'OFFER' && a.approvedById !== null),
    ) ?? null,
)

const acceptedApp = computed(
  () => sourceApps.value.find((a) => a.status === 'ACCEPTED') ?? null,
)

const hasAdvisorApprovedOffer = computed(() => Boolean(approvedOrAcceptedApp.value))

const hasAcceptedPlacement = computed(() => Boolean(acceptedApp.value))

const activeCompanyName = computed(
  () =>
    acceptedApp.value?.company ??
    approvedOrAcceptedApp.value?.company ??
    myReport.value?.company ??
    'No Active Placement',
)

const verifiedTasksCount = computed(
  () => myWorkLogs.value.filter((log) => Boolean(log.advisorVerified || log.advisorRemark)).length,
)

const completedRequirementCount = computed(() => {
  let count = 0
  if (hasAdvisorApprovedOffer.value) count += 1
  if (hasAcceptedPlacement.value) count += 1
  if (myWorkLogs.value.length >= 1) count += 1
  if (myMeetings.value.length >= 1) count += 1
  if (myReport.value?.defenseStatus === 'CLEARED_FOR_DEFENSE') count += 1
  return count
})

// Pre-populate report form from existing report or active placement
watch(
  [myReport, acceptedApp, approvedOrAcceptedApp],
  ([rep, accApp, apprApp]) => {
    const targetApp = accApp ?? apprApp
    if (rep) {
      reportForm.value.company = rep.company
      reportForm.value.position = rep.position
      reportForm.value.reportTitle = rep.reportTitle
      reportForm.value.reportPdfName = rep.reportPdfName
      reportForm.value.executiveSummary = rep.executiveSummary
      if (rep.totalHoursCompleted) {
        reportForm.value.totalHours = rep.totalHoursCompleted
      }
      reportForm.value.selfCheckCompanyEval = rep.schoolRequirementChecks?.companyEvalSigned ?? true
      reportForm.value.selfCheckFormatted = rep.schoolRequirementChecks?.reportFormatted ?? true
    } else if (targetApp) {
      reportForm.value.company = targetApp.company
      reportForm.value.position = targetApp.position
    } else {
      reportForm.value.company = ''
      reportForm.value.position = ''
    }
  },
  { immediate: true },
)

function openAddLogModal(): void {
  newLog.value.weekNumber = myWorkLogs.value.length + 1
  newLog.value.company = activeCompanyName.value
  showAddLogModal.value = true
}

function openAddMeetingModal(): void {
  newMeeting.value.meetingNumber = myMeetings.value.length + 1
  showAddMeetingModal.value = true
}

function handleAddWorkLog(): void {
  workLogError.value = ''
  const companyName =
    newLog.value.company.trim() ||
    acceptedApp.value?.company ||
    approvedOrAcceptedApp.value?.company ||
    ''
  if (!companyName) {
    workLogError.value = 'Company name is required.'
    return
  }
  if (!newLog.value.title.trim()) {
    workLogError.value = 'Task title is required.'
    return
  }
  if (!newLog.value.hoursWorked || newLog.value.hoursWorked < 1 || newLog.value.hoursWorked > 80) {
    workLogError.value = 'Hours worked must be between 1 and 80.'
    return
  }

  const skills = newLog.value.skillsInput
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)

  internshipStore.addWorkLog({
    applicationId: approvedOrAcceptedApp.value?.id,
    company: companyName,
    weekNumber: newLog.value.weekNumber,
    title: newLog.value.title.trim(),
    description: newLog.value.description.trim(),
    skills: skills.length ? skills : ['Software Engineering'],
    hoursWorked: newLog.value.hoursWorked,
    status: newLog.value.taskStatus,
  })

  newLog.value.title = ''
  newLog.value.description = ''
  newLog.value.skillsInput = ''
  newLog.value.hoursWorked = 40
  newLog.value.taskStatus = 'COMPLETED'
  newLog.value.weekNumber += 1
  showAddLogModal.value = false
  activeTab.value = 'worklogs'
}

function handleToggleTaskStatus(logId: number, currentStatus?: TaskStatus): void {
  const nextStatus: TaskStatus = currentStatus === 'COMPLETED' ? 'IN_PROGRESS' : 'COMPLETED'
  internshipStore.updateWorkLogStatus(logId, nextStatus)
}

function handleLogMeeting(): void {
  meetingError.value = ''
  if (!newMeeting.value.date.trim()) {
    meetingError.value = 'Meeting date is required.'
    return
  }
  if (!newMeeting.value.topic.trim()) {
    meetingError.value = 'Discussion topic is required.'
    return
  }

  internshipStore.logMeeting({
    studentId: auth.user?.id ?? 2,
    studentName: studentName.value,
    applicationId: approvedOrAcceptedApp.value?.id,
    meetingNumber: newMeeting.value.meetingNumber,
    date: newMeeting.value.date,
    topic: newMeeting.value.topic.trim(),
    notes: newMeeting.value.notes.trim(),
    advisorFeedback: 'Meeting recorded by student. Pending advisor review remarks.',
    status: newMeeting.value.status,
  })

  newMeeting.value.topic = ''
  newMeeting.value.notes = ''
  newMeeting.value.meetingNumber += 1
  showAddMeetingModal.value = false
  activeTab.value = 'meetings'
}

function handlePdfFileChange(event: Event): void {
  pdfError.value = ''
  reportError.value = ''
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
  if (!isPdf) {
    pdfError.value = 'Only PDF files are allowed'
    input.value = ''
    return
  }
  if (file.size > 2 * 1024 * 1024) {
    pdfError.value = 'File must be 2 MB or smaller'
    input.value = ''
    return
  }
  reportForm.value.reportPdfName = file.name
}

function handleSubmitReport(): void {
  reportError.value = ''
  if (pdfError.value) {
    reportError.value = pdfError.value
    return
  }

  const companyName =
    reportForm.value.company.trim() ||
    acceptedApp.value?.company ||
    approvedOrAcceptedApp.value?.company ||
    ''
  const positionTitle =
    reportForm.value.position.trim() ||
    acceptedApp.value?.position ||
    approvedOrAcceptedApp.value?.position ||
    ''
  const pdfFileName = reportForm.value.reportPdfName.trim()

  if (!reportForm.value.reportTitle.trim()) {
    reportError.value = 'Final internship report title is required.'
    return
  }
  if (!companyName || !positionTitle) {
    reportError.value = 'Internship company and role/position are required.'
    return
  }
  if (!reportForm.value.executiveSummary.trim()) {
    reportError.value = 'Executive summary is required before submitting.'
    return
  }
  if (!pdfFileName || !pdfFileName.toLowerCase().endsWith('.pdf')) {
    reportError.value = 'Report document filename must end with .pdf (BR-6).'
    return
  }

  internshipStore.submitReport({
    applicationId: approvedOrAcceptedApp.value?.id,
    company: companyName,
    position: positionTitle,
    reportTitle: reportForm.value.reportTitle.trim(),
    reportPdfName: pdfFileName,
    executiveSummary: reportForm.value.executiveSummary.trim(),
    totalHoursCompleted: reportForm.value.totalHours,
    schoolRequirementChecks: {
      minHoursMet: myWorkLogs.value.length >= 1 && reportForm.value.selfCheckTasks,
      companyEvalSigned: reportForm.value.selfCheckCompanyEval,
      meetingsCompleted: myMeetings.value.length >= 1 && reportForm.value.selfCheckMeetings,
      reportFormatted: reportForm.value.selfCheckFormatted,
    },
  })

  submitNotice.value =
    'Final Internship Report submitted to your advisor for school requirement evaluation and defense clearance!'
  activeTab.value = 'defense'
}

function handlePrintDefenseSlip(): void {
  window.print()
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
            class="btn btn-sm"
            title="Record supervision meeting with advisor"
            @click="openAddMeetingModal"
          >
            <AppIcon name="calendar" :size="15" />
            <span>Log Advisor Meeting</span>
          </button>

          <button
            type="button"
            class="pms-action-primary-btn"
            title="Log new weekly company task"
            @click="openAddLogModal"
          >
            <AppIcon name="plus" :size="16" />
            <span>Log Company Task</span>
          </button>
        </div>
      </div>

      <div v-if="submitNotice" class="alert alert-success" style="margin: 0">
        {{ submitNotice }}
      </div>

      <!-- Defense Clearance Status Banner -->
      <div
        v-if="myReport?.defenseStatus === 'CLEARED_FOR_DEFENSE'"
        class="defense-banner defense-cleared"
      >
        <div class="defense-banner-icon">
          <AppIcon name="shield-check" :size="28" />
        </div>
        <div class="defense-banner-content">
          <div class="defense-banner-title">
            <span>OFFICIALLY CLEARED FOR SCHOOL INTERNSHIP DEFENSE</span>
            <span class="defense-grade-badge">Advisor Evaluation: {{ myReport.advisorGrade ?? 'EXCELLENT' }}</span>
          </div>
          <p class="defense-banner-desc">
            Your advisor <strong>{{ advisorName }}</strong> has tracked your company work, verified your supervision meetings ({{ myMeetings.length }} completed), and approved your Final Internship Report as meeting all ITC school requirements.
          </p>
          <div class="defense-meta-row">
            <span><strong>Defense Date:</strong> {{ myReport.defenseDate ?? '2026-11-28' }}</span>
            <span>•</span>
            <span><strong>Jury Room:</strong> {{ myReport.juryRoom ?? 'Room I4-301, ITC Building B' }}</span>
            <span>•</span>
            <span><strong>Company:</strong> {{ myReport.company }}</span>
            <span>•</span>
            <span><strong>Submitted PDF:</strong> {{ myReport.reportPdfName }}</span>
          </div>
        </div>
        <div>
          <button type="button" class="btn btn-sm btn-primary" @click="handlePrintDefenseSlip">
            <AppIcon name="printer" :size="14" />
            <span>Print Clearance Slip</span>
          </button>
        </div>
      </div>

      <div
        v-else-if="myReport?.defenseStatus === 'UNDER_REVIEW'"
        class="defense-banner defense-review"
      >
        <div class="defense-banner-icon">
          <AppIcon name="clock-outline" :size="28" />
        </div>
        <div class="defense-banner-content">
          <div class="defense-banner-title">
            <span>FINAL REPORT SUBMITTED · UNDER ADVISOR SCHOOL REQUIREMENT REVIEW</span>
          </div>
          <p class="defense-banner-desc">
            Your final internship report was submitted on {{ myReport.submittedAt }}. Advisor {{ advisorName }} is reviewing your company tasks ({{ myWorkLogs.length }} logs) and supervision meetings ({{ myMeetings.length }} held) to clear you for school defense.
          </p>
        </div>
      </div>

      <div
        v-else-if="myReport?.defenseStatus === 'NEEDS_REVISION'"
        class="defense-banner defense-revision"
      >
        <div class="defense-banner-icon">
          <AppIcon name="alert-circle" :size="28" />
        </div>
        <div class="defense-banner-content">
          <div class="defense-banner-title">
            <span>REVISIONS REQUESTED BY ADVISOR BEFORE DEFENSE</span>
          </div>
          <p class="defense-banner-desc">
            Advisor remarks: "{{ myReport.advisorComments }}"
          </p>
        </div>
      </div>

      <div v-else class="defense-banner defense-pending">
        <div class="defense-banner-icon">
          <AppIcon name="school" :size="28" />
        </div>
        <div class="defense-banner-content">
          <div class="defense-banner-title">
            <span>ACTIVE INTERNSHIP WORK, ADVISOR MEETINGS &amp; DEFENSE PREPARATION</span>
          </div>
          <p class="defense-banner-desc">
            While interning at your company, log your weekly tasks, meet with your advisor 1 or more times to update your progress, and submit your Final Internship Report for school defense clearance.
          </p>
        </div>
      </div>

      <!-- 4 Crystal-Clear Navigation Tabs -->
      <div class="pms-tab-bar">
        <button
          type="button"
          class="pms-tab-item"
          :class="{ active: activeTab === 'worklogs' }"
          @click="activeTab = 'worklogs'"
        >
          <AppIcon name="briefcase" :size="16" />
          <span>1. Company Tasks &amp; Work Logs ({{ myWorkLogs.length }})</span>
        </button>

        <button
          type="button"
          class="pms-tab-item"
          :class="{ active: activeTab === 'meetings' }"
          @click="activeTab = 'meetings'"
        >
          <AppIcon name="calendar" :size="16" />
          <span>2. Advisor Meetings (1+ Req · {{ myMeetings.length }})</span>
        </button>

        <button
          type="button"
          class="pms-tab-item"
          :class="{ active: activeTab === 'defense' }"
          @click="activeTab = 'defense'"
        >
          <AppIcon name="shield-check" :size="16" />
          <span>3. School Evaluation &amp; Defense ({{ completedRequirementCount }}/5)</span>
        </button>

        <button
          type="button"
          class="pms-tab-item"
          :class="{ active: activeTab === 'submit' }"
          @click="activeTab = 'submit'"
        >
          <AppIcon name="file-document" :size="16" />
          <span>4. Submit Final Report</span>
        </button>
      </div>

      <!-- TAB 1: Company Tasks & Work Logs -->
      <div v-if="activeTab === 'worklogs'" class="tab-content-panel">
        <div class="flex items-center justify-between flex-wrap gap-2 mb-3">
          <div>
            <h3 class="font-bold text-slate-800 text-sm m-0">
              Company Tasks &amp; Weekly Work Logs ({{ activeCompanyName }})
            </h3>
            <p class="text-xs text-slate-500 m-0">
              Your advisor tracks the engineering tasks you perform at your internship company ({{ verifiedTasksCount }}/{{ myWorkLogs.length }} verified by advisor).
            </p>
          </div>
          <button class="btn btn-sm btn-primary" type="button" @click="openAddLogModal">
            <AppIcon name="plus" :size="15" />
            <span>Add Company Task</span>
          </button>
        </div>

        <div class="flex flex-col gap-3">
          <div
            v-for="log in myWorkLogs"
            :key="log.id"
            class="p-3.5 bg-slate-50 border border-slate-200 rounded-lg flex flex-col gap-2"
          >
            <div class="flex items-center justify-between flex-wrap gap-2">
              <div class="flex items-center gap-2">
                <span class="meeting-num-pill" style="background: #eef2ff; color: #1e2974">
                  Week {{ log.weekNumber }}
                </span>
                <strong class="text-sm text-slate-900">{{ log.title }}</strong>
                <span
                  class="meeting-num-pill"
                  :style="{
                    background:
                      log.advisorVerified || log.advisorRemark
                        ? '#dcfce7'
                        : log.status === 'COMPLETED'
                          ? '#eff6ff'
                          : '#fefce8',
                    color:
                      log.advisorVerified || log.advisorRemark
                        ? '#15803d'
                        : log.status === 'COMPLETED'
                          ? '#1d4ed8'
                          : '#b45309',
                  }"
                >
                  {{
                    log.advisorVerified || log.advisorRemark
                      ? 'VERIFIED BY ADVISOR'
                      : log.status === 'COMPLETED'
                        ? 'COMPLETED'
                        : 'IN PROGRESS'
                  }}
                </span>
              </div>
              <div class="text-xs text-slate-500 flex items-center gap-1.5">
                <strong>{{ log.company }}</strong>
                <span>•</span>
                <span>{{ log.hoursWorked ?? 40 }} hrs</span>
                <span>•</span>
                <span>{{ log.date }}</span>
                <button
                  v-if="!log.advisorVerified && !log.advisorRemark"
                  type="button"
                  class="btn btn-sm"
                  style="padding: 0.1rem 0.45rem; font-size: 0.68rem"
                  @click="handleToggleTaskStatus(log.id, log.status)"
                >
                  {{ log.status === 'COMPLETED' ? 'Mark In Progress' : 'Mark Done' }}
                </button>
              </div>
            </div>
            <p class="text-xs text-slate-600 m-0 leading-relaxed">{{ log.description }}</p>
            <div class="flex flex-wrap gap-1.5 pt-1">
              <span
                v-for="skill in log.skills"
                :key="skill"
                class="badge"
                style="background: #ffffff; border: 1px solid #cbd5e1; color: #334155; font-size: 0.7rem; padding: 0.1rem 0.45rem; border-radius: 4px"
              >
                {{ skill }}
              </span>
            </div>
            <div
              v-if="log.advisorRemark"
              class="p-2 bg-white border border-slate-200 rounded text-xs text-emerald-800 flex items-center gap-1.5"
            >
              <AppIcon name="check-circle" :size="14" />
              <span><strong>Advisor Verification Remark:</strong> {{ log.advisorRemark }}</span>
            </div>
          </div>

          <div v-if="myWorkLogs.length === 0" class="text-center py-6 text-slate-400 text-xs">
            No company tasks recorded yet. Click "+ Add Company Task" to log your weekly internship work.
          </div>
        </div>
      </div>

      <!-- TAB 2: Advisor Supervision Meetings (1+ Required) -->
      <div v-else-if="activeTab === 'meetings'" class="tab-content-panel">
        <div class="flex items-center justify-between flex-wrap gap-2 mb-3">
          <div>
            <h3 class="font-bold text-slate-800 text-sm m-0">
              Advisor Supervision Meetings with {{ advisorName }}
            </h3>
            <p class="text-xs text-slate-500 m-0">
              Students must meet with their advisor 1 or more times during the internship to update work progress.
            </p>
          </div>
          <div class="flex items-center gap-2">
            <span
              class="meeting-num-pill"
              :style="{
                background: myMeetings.length >= 1 ? '#dcfce7' : '#fefce8',
                color: myMeetings.length >= 1 ? '#15803d' : '#b45309',
                padding: '0.25rem 0.6rem',
              }"
            >
              {{ myMeetings.length >= 1 ? '✓ Requirement Met' : 'Pending' }} ({{ myMeetings.length }} / 1+ Meetings)
            </span>
            <button class="btn btn-sm btn-primary" type="button" @click="openAddMeetingModal">
              <AppIcon name="plus" :size="15" />
              <span>Record Meeting</span>
            </button>
          </div>
        </div>

        <div class="flex flex-col gap-3">
          <div
            v-for="meeting in myMeetings"
            :key="meeting.id"
            class="p-3.5 bg-slate-50 border border-slate-200 rounded-lg flex flex-col gap-2"
          >
            <div class="flex items-center justify-between flex-wrap gap-2">
              <div class="flex items-center gap-2">
                <span class="meeting-num-pill">Meeting #{{ meeting.meetingNumber }}</span>
                <strong class="text-sm text-slate-900">{{ meeting.topic }}</strong>
              </div>
              <div class="flex items-center gap-2 text-xs text-slate-500">
                <AppIcon name="calendar" :size="14" />
                <span>{{ meeting.date }}</span>
                <span
                  class="meeting-num-pill"
                  style="background: #dcfce7; color: #15803d"
                >
                  {{ meeting.status }}
                </span>
              </div>
            </div>
            <p class="text-xs text-slate-600 m-0">
              <strong>Student Work Update:</strong> {{ meeting.notes }}
            </p>
            <div
              v-if="meeting.advisorFeedback"
              class="p-2 bg-white border border-slate-200 rounded text-xs text-slate-700"
            >
              <strong style="color: #1e2974">Advisor Feedback ({{ meeting.advisorName }}):</strong>
              {{ meeting.advisorFeedback }}
            </div>
          </div>

          <div v-if="myMeetings.length === 0" class="text-center py-6 text-slate-400 text-xs">
            No meetings recorded yet. Click "+ Record Meeting" to log your supervision update with your advisor.
          </div>
        </div>
      </div>

      <!-- TAB 3: School Evaluation & Defense -->
      <div v-else-if="activeTab === 'defense'" class="tab-content-panel">
        <div class="pms-summary-grid">
          <!-- Left: 5-Point School Requirement Checklist -->
          <div class="pms-chart-widget">
            <div class="chart-widget-header">
              <span class="font-bold text-slate-800 text-sm">
                5-Point School Requirement Checklist (ITC I4-GIC)
              </span>
              <span class="widget-filter-pill">{{ completedRequirementCount }} / 5 Completed</span>
            </div>

            <div class="flex flex-col gap-2.5 pt-1">
              <!-- Point 1 -->
              <div class="check-item-row">
                <div class="check-icon-box" :class="hasAdvisorApprovedOffer ? 'check-icon-done' : 'check-icon-wait'">
                  <AppIcon :name="hasAdvisorApprovedOffer ? 'check' : 'clock-outline'" :size="14" />
                </div>
                <div>
                  <div class="check-item-title">1. Offer Approved by Academic Advisor</div>
                  <div class="check-item-sub">
                    {{ hasAdvisorApprovedOffer ? `Approved by ${advisorName} for ${activeCompanyName}` : 'Pending advisor offer approval' }}
                  </div>
                </div>
              </div>

              <!-- Point 2 -->
              <div class="check-item-row">
                <div class="check-icon-box" :class="hasAcceptedPlacement ? 'check-icon-done' : 'check-icon-wait'">
                  <AppIcon :name="hasAcceptedPlacement ? 'check' : 'clock-outline'" :size="14" />
                </div>
                <div>
                  <div class="check-item-title">2. Active Internship Placement Confirmed</div>
                  <div class="check-item-sub">
                    {{ hasAcceptedPlacement ? `Student placed at ${activeCompanyName}` : 'Accept your advisor-approved offer to confirm placement' }}
                  </div>
                </div>
              </div>

              <!-- Point 3 -->
              <div class="check-item-row">
                <div class="check-icon-box" :class="myWorkLogs.length >= 1 ? 'check-icon-done' : 'check-icon-wait'">
                  <AppIcon :name="myWorkLogs.length >= 1 ? 'check' : 'clock-outline'" :size="14" />
                </div>
                <div>
                  <div class="check-item-title">3. Company Work &amp; Tasks Tracked</div>
                  <div class="check-item-sub">
                    {{ myWorkLogs.length }} weekly company task logs recorded ({{ verifiedTasksCount }} advisor-verified).
                  </div>
                </div>
              </div>

              <!-- Point 4 -->
              <div class="check-item-row">
                <div class="check-icon-box" :class="myMeetings.length >= 1 ? 'check-icon-done' : 'check-icon-wait'">
                  <AppIcon :name="myMeetings.length >= 1 ? 'check' : 'clock-outline'" :size="14" />
                </div>
                <div>
                  <div class="check-item-title">4. Advisor Supervision Meeting(s) (&ge; 1 Held)</div>
                  <div class="check-item-sub">
                    {{ myMeetings.length }} supervision meeting(s) completed with {{ advisorName }} (minimum 1 required).
                  </div>
                </div>
              </div>

              <!-- Point 5 -->
              <div class="check-item-row">
                <div
                  class="check-icon-box"
                  :class="myReport?.defenseStatus === 'CLEARED_FOR_DEFENSE' ? 'check-icon-done' : 'check-icon-wait'"
                >
                  <AppIcon
                    :name="myReport?.defenseStatus === 'CLEARED_FOR_DEFENSE' ? 'shield-check' : 'clock-outline'"
                    :size="14"
                  />
                </div>
                <div>
                  <div class="check-item-title">5. Final Report Reviewed &amp; Passed by Advisor</div>
                  <div class="check-item-sub">
                    Status: <strong>{{ myReport?.defenseStatus ?? 'NOT_SUBMITTED' }}</strong>
                    <span v-if="myReport?.advisorGrade"> · Grade: <strong>{{ myReport.advisorGrade }}</strong></span>
                  </div>
                </div>
              </div>
            </div>

            <div
              v-if="myReport?.advisorComments"
              class="mt-2 p-2.5 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-900"
            >
              <strong>Advisor Final Review Comments:</strong> "{{ myReport.advisorComments }}"
            </div>
          </div>

          <!-- Right: Official Defense Clearance Pass & Submitted Report Card -->
          <div class="pms-total-widget">
            <div class="total-widget-header">
              <span class="font-bold text-slate-800 text-sm">
                ITC Defense Clearance Pass &amp; Report Dossier
              </span>
              <span class="widget-filter-pill">AY 2026-2027</span>
            </div>

            <div v-if="myReport" class="flex flex-col gap-3">
              <div>
                <h4 class="report-title-text">{{ myReport.reportTitle }}</h4>
                <div class="text-xs text-slate-500 mt-1 flex items-center gap-2 flex-wrap">
                  <span><strong>Company:</strong> {{ myReport.company }}</span>
                  <span>•</span>
                  <span><strong>Role:</strong> {{ myReport.position }}</span>
                  <span>•</span>
                  <span><strong>Submitted:</strong> {{ myReport.submittedAt }}</span>
                </div>
              </div>

              <div class="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 leading-relaxed">
                <strong>Executive Summary:</strong>
                <p class="mt-1 mb-0">{{ myReport.executiveSummary }}</p>
              </div>

              <!-- Jury & Defense Schedule Box -->
              <div
                v-if="myReport.defenseStatus === 'CLEARED_FOR_DEFENSE'"
                class="jury-pass-card"
              >
                <div class="jury-pass-header">
                  <AppIcon name="shield-check" :size="16" />
                  <span>OFFICIAL ITC SCHOOL DEFENSE SCHEDULE</span>
                </div>
                <div class="jury-pass-grid">
                  <div>
                    <span class="jury-label">Defense Date</span>
                    <strong>{{ myReport.defenseDate ?? '2026-11-28' }}</strong>
                  </div>
                  <div>
                    <span class="jury-label">Advisor Grade</span>
                    <strong>{{ myReport.advisorGrade ?? 'EXCELLENT' }}</strong>
                  </div>
                  <div>
                    <span class="jury-label">Jury Room</span>
                    <strong>{{ myReport.juryRoom ?? 'Room I4-301, ITC Building B' }}</strong>
                  </div>
                  <div>
                    <span class="jury-label">Jury Committee</span>
                    <strong>{{ myReport.juryCommittee ?? `${advisorName} & GIC Faculty Panel` }}</strong>
                  </div>
                </div>
              </div>

              <div class="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 flex-wrap">
                <span class="text-xs text-slate-600 inline-flex items-center gap-1 font-semibold">
                  <AppIcon name="file-document" :size="15" />
                  <span>{{ myReport.reportPdfName }}</span>
                </span>
                <div class="flex gap-2">
                  <button
                    type="button"
                    class="btn btn-sm"
                    @click="activeTab = 'submit'"
                  >
                    Update Report
                  </button>
                  <button
                    v-if="myReport.defenseStatus === 'CLEARED_FOR_DEFENSE'"
                    type="button"
                    class="btn btn-sm btn-primary"
                    @click="handlePrintDefenseSlip"
                  >
                    <AppIcon name="printer" :size="14" />
                    <span>Print Defense Clearance Slip</span>
                  </button>
                </div>
              </div>
            </div>

            <div v-else class="text-center py-6 text-slate-400 text-xs">
              <p class="mb-2">No final internship report submitted yet.</p>
              <button type="button" class="btn btn-primary btn-sm" @click="activeTab = 'submit'">
                Submit Final Internship Report
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- TAB 4: Submit Final Report -->
      <div v-else-if="activeTab === 'submit'" class="tab-content-panel">
        <div class="mb-3">
          <h3 class="font-bold text-slate-800 text-sm m-0">
            Submit Final Internship Report to Advisor &amp; School
          </h3>
          <p class="text-xs text-slate-500 m-0">
            Once your internship concludes and you have completed at least 1 advisor meeting, submit your Final Report PDF for school defense clearance.
          </p>
        </div>

        <form class="flex flex-col gap-3" novalidate @submit.prevent="handleSubmitReport">
          <div v-if="reportError" class="alert alert-error" role="alert">
            {{ reportError }}
          </div>
          <div>
            <label class="form-label text-xs font-semibold text-slate-700 block mb-1">
              Final Internship Report Title *
            </label>
            <input
              v-model="reportForm.reportTitle"
              type="text"
              class="input text-sm"
              style="width: 100%"
              placeholder="e.g. Design and Implementation of High-Throughput Payment Microservices at ABA Bank"
              required
            />
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label class="form-label text-xs font-semibold text-slate-700 block mb-1">
                Internship Company *
              </label>
              <input
                v-model="reportForm.company"
                type="text"
                class="input text-sm"
                style="width: 100%"
                required
              />
            </div>
            <div>
              <label class="form-label text-xs font-semibold text-slate-700 block mb-1">
                Role / Position *
              </label>
              <input
                v-model="reportForm.position"
                type="text"
                class="input text-sm"
                style="width: 100%"
                required
              />
            </div>
            <div>
              <label class="form-label text-xs font-semibold text-slate-700 block mb-1">
                Total Internship Hours
              </label>
              <input
                v-model.number="reportForm.totalHours"
                type="number"
                min="120"
                max="1000"
                class="input text-sm"
                style="width: 100%"
              />
            </div>
          </div>

          <div>
            <label class="form-label text-xs font-semibold text-slate-700 block mb-1">
              Executive Summary &amp; Technical Outcomes *
            </label>
            <textarea
              v-model="reportForm.executiveSummary"
              class="input text-sm"
              style="width: 100%"
              rows="4"
              placeholder="Summarize your engineering deliverables, system architecture, and outcomes achieved during the internship..."
              required
            ></textarea>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="form-label text-xs font-semibold text-slate-700 block mb-1">
                Attach Final Report PDF (Optional file picker, max 2 MB)
              </label>
              <input
                type="file"
                accept=".pdf"
                class="input text-sm"
                style="width: 100%"
                @change="handlePdfFileChange"
              />
              <p v-if="pdfError" class="field-error" role="alert">{{ pdfError }}</p>
            </div>
            <div>
              <label class="form-label text-xs font-semibold text-slate-700 block mb-1">
                Report Document Filename *
              </label>
              <input
                v-model="reportForm.reportPdfName"
                type="text"
                class="input text-sm"
                style="width: 100%"
                placeholder="ITC-I4-Final-Internship-Report.pdf"
                required
              />
            </div>
          </div>

          <!-- School Requirement Self-Check Box -->
          <div class="p-3 bg-slate-50 border border-slate-200 rounded-lg flex flex-col gap-2">
            <div class="text-xs font-bold text-slate-800">
              ITC School Requirement Pre-Submission Self-Check
            </div>
            <label class="flex items-center gap-2 text-xs text-slate-700">
              <input v-model="reportForm.selfCheckTasks" type="checkbox" />
              <span>I have logged my weekly company tasks ({{ myWorkLogs.length }} logged) for my advisor.</span>
            </label>
            <label class="flex items-center gap-2 text-xs text-slate-700">
              <input v-model="reportForm.selfCheckMeetings" type="checkbox" />
              <span>I have completed 1 or more supervision meetings ({{ myMeetings.length }} completed) with {{ advisorName }}.</span>
            </label>
            <label class="flex items-center gap-2 text-xs text-slate-700">
              <input v-model="reportForm.selfCheckCompanyEval" type="checkbox" />
              <span>My company supervisor evaluation is signed and confirmed.</span>
            </label>
            <label class="flex items-center gap-2 text-xs text-slate-700">
              <input v-model="reportForm.selfCheckFormatted" type="checkbox" />
              <span>My final PDF report follows the ITC school formatting template.</span>
            </label>
          </div>

          <div class="pt-2 flex gap-2">
            <button type="submit" class="btn btn-primary">
              <AppIcon name="file-document" :size="15" />
              <span>Submit Final Report to Advisor &amp; School</span>
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Modal: Add Work Log -->
    <div v-if="showAddLogModal" class="pms-modal-overlay" @click.self="showAddLogModal = false">
      <div class="pms-modal-card">
        <div class="pms-modal-header">
          <h3 class="m-0 text-sm font-bold text-slate-900">Add Weekly Company Task / Work Log</h3>
          <button type="button" class="sidebar-close-btn" @click="showAddLogModal = false">
            <AppIcon name="close" :size="18" />
          </button>
        </div>
        <form class="flex flex-col gap-3 p-4" novalidate @submit.prevent="handleAddWorkLog">
          <div v-if="workLogError" class="alert alert-error" role="alert">
            {{ workLogError }}
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="form-label text-xs font-semibold block mb-1">Company *</label>
              <input v-model="newLog.company" type="text" class="input text-sm" style="width: 100%" placeholder="e.g. ABA Bank" required />
            </div>
            <div>
              <label class="form-label text-xs font-semibold block mb-1">Week Number</label>
              <input v-model.number="newLog.weekNumber" type="number" min="1" max="24" class="input text-sm" style="width: 100%" required />
            </div>
          </div>
          <div>
            <label class="form-label text-xs font-semibold block mb-1">Task Title *</label>
            <input v-model="newLog.title" type="text" class="input text-sm" style="width: 100%" placeholder="e.g. Distributed Caching with Redis" required />
          </div>
          <div>
            <label class="form-label text-xs font-semibold block mb-1">Description &amp; Engineering Deliverables</label>
            <textarea v-model="newLog.description" class="input text-sm" style="width: 100%" rows="3" placeholder="Describe engineering duties completed at the company"></textarea>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="form-label text-xs font-semibold block mb-1">Hours Worked</label>
              <input v-model.number="newLog.hoursWorked" type="number" min="1" max="80" class="input text-sm" style="width: 100%" />
            </div>
            <div>
              <label class="form-label text-xs font-semibold block mb-1">Task Status</label>
              <select v-model="newLog.taskStatus" class="input text-sm" style="width: 100%">
                <option value="COMPLETED">Completed</option>
                <option value="IN_PROGRESS">In Progress</option>
              </select>
            </div>
          </div>
          <div>
            <label class="form-label text-xs font-semibold block mb-1">Skills / Tools Used (comma separated)</label>
            <input v-model="newLog.skillsInput" type="text" class="input text-sm" style="width: 100%" placeholder="Java 21, Redis, Docker, Spring Boot" />
          </div>
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" class="btn btn-sm" @click="showAddLogModal = false">Cancel</button>
            <button type="submit" class="btn btn-sm btn-primary">Save Company Task</button>
          </div>
        </form>
      </div>
    </div>

    <!-- Modal: Record Supervision Meeting (1 or more times) -->
    <div v-if="showAddMeetingModal" class="pms-modal-overlay" @click.self="showAddMeetingModal = false">
      <div class="pms-modal-card">
        <div class="pms-modal-header">
          <h3 class="m-0 text-sm font-bold text-slate-900">Record Advisor Supervision Meeting</h3>
          <button type="button" class="sidebar-close-btn" @click="showAddMeetingModal = false">
            <AppIcon name="close" :size="18" />
          </button>
        </div>
        <form class="flex flex-col gap-3 p-4" novalidate @submit.prevent="handleLogMeeting">
          <div v-if="meetingError" class="alert alert-error" role="alert">
            {{ meetingError }}
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="form-label text-xs font-semibold block mb-1">Meeting Number</label>
              <input v-model.number="newMeeting.meetingNumber" type="number" min="1" max="12" class="input text-sm" style="width: 100%" required />
            </div>
            <div>
              <label class="form-label text-xs font-semibold block mb-1">Meeting Date</label>
              <input v-model="newMeeting.date" type="date" class="input text-sm" style="width: 100%" required />
            </div>
          </div>
          <div>
            <label class="form-label text-xs font-semibold block mb-1">Discussion Topic *</label>
            <input v-model="newMeeting.topic" type="text" class="input text-sm" style="width: 100%" placeholder="e.g. Midterm Work Progress & Report Outline" required />
          </div>
          <div>
            <label class="form-label text-xs font-semibold block mb-1">Work Progress Notes Shared with Advisor</label>
            <textarea v-model="newMeeting.notes" class="input text-sm" style="width: 100%" rows="3" placeholder="Summary of company tasks and progress discussed with your advisor"></textarea>
          </div>
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" class="btn btn-sm" @click="showAddMeetingModal = false">Cancel</button>
            <button type="submit" class="btn btn-sm btn-primary">Save Meeting</button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<style scoped>
.defense-banner {
  border-radius: 10px;
  padding: 1.15rem 1.35rem;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
}

.defense-cleared {
  background: #f0fdf4;
  border: 1.5px solid #86efac;
  color: #14532d;
}

.defense-cleared .defense-banner-icon {
  color: #16a34a;
}

.defense-review {
  background: #fefce8;
  border: 1.5px solid #fde047;
  color: #713f12;
}

.defense-review .defense-banner-icon {
  color: #ca8a04;
}

.defense-revision {
  background: #fef2f2;
  border: 1.5px solid #fca5a5;
  color: #7f1d1d;
}

.defense-revision .defense-banner-icon {
  color: #dc2626;
}

.defense-pending {
  background: #f8fafc;
  border: 1.5px solid #cbd5e1;
  color: #334155;
}

.defense-pending .defense-banner-icon {
  color: var(--color-primary);
}

.defense-banner-content {
  flex: 1;
  min-width: 260px;
}

.defense-banner-title {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  font-weight: 800;
  font-size: 0.95rem;
  letter-spacing: -0.01em;
  flex-wrap: wrap;
}

.defense-grade-badge {
  font-size: 0.72rem;
  font-weight: 700;
  background: #16a34a;
  color: #ffffff;
  padding: 0.15rem 0.5rem;
  border-radius: 999px;
}

.defense-banner-desc {
  font-size: 0.8rem;
  margin: 0.35rem 0 0.5rem;
  line-height: 1.45;
}

.defense-meta-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.75rem;
  flex-wrap: wrap;
}

.pms-tab-bar {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  border-bottom: 1px solid var(--color-border);
  padding-bottom: 0.5rem;
  flex-wrap: wrap;
}

.pms-tab-item {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.45rem 0.85rem;
  border-radius: 7px;
  background: transparent;
  border: none;
  font-size: 0.825rem;
  font-weight: 600;
  color: #64748b;
  cursor: pointer;
  transition: all 0.15s;
}

.pms-tab-item:hover {
  background: #f1f5f9;
  color: #0f172a;
}

.pms-tab-item.active {
  background: #eef2ff;
  color: #1e2974;
}

.tab-content-panel {
  padding-top: 0.5rem;
}

.report-title-text {
  font-size: 1rem;
  font-weight: 700;
  color: #0f172a;
  margin: 0;
  line-height: 1.35;
}

.check-item-row {
  display: flex;
  align-items: flex-start;
  gap: 0.65rem;
}

.check-icon-box {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-top: 2px;
}

.check-icon-done {
  background: #dcfce7;
  color: #15803d;
}

.check-icon-wait {
  background: #f1f5f9;
  color: #94a3b8;
}

.check-item-title {
  font-size: 0.8rem;
  font-weight: 600;
  color: #1e293b;
}

.check-item-sub {
  font-size: 0.72rem;
  color: #64748b;
}

.meeting-num-pill {
  font-size: 0.7rem;
  font-weight: 700;
  padding: 0.1rem 0.45rem;
  border-radius: 4px;
  background: #f1f5f9;
  color: #334155;
}

/* Official Jury Pass Card */
.jury-pass-card {
  background: #f0fdf4;
  border: 1px solid #86efac;
  border-radius: 8px;
  padding: 0.75rem 0.9rem;
}

.jury-pass-header {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.72rem;
  font-weight: 800;
  color: #15803d;
  letter-spacing: 0.04em;
  margin-bottom: 0.5rem;
}

.jury-pass-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 0.5rem 1rem;
  font-size: 0.78rem;
}

.jury-label {
  display: block;
  font-size: 0.68rem;
  color: #64748b;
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
  max-width: 500px;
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

.sidebar-close-btn {
  background: transparent;
  border: 0;
  color: #64748b;
  cursor: pointer;
}
</style>
