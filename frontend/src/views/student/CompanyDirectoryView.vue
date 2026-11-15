<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import AppIcon from '../../components/AppIcon.vue'
import { PARTNER_COMPANIES } from '../../mocks/companies'

const search = ref('')
const selectedIndustry = ref('')

const industries = computed(() => {
  const set = new Set<string>()
  PARTNER_COMPANIES.forEach((c) => set.add(c.industry))
  return Array.from(set)
})

const filteredCompanies = computed(() => {
  return PARTNER_COMPANIES.filter((c) => {
    const matchesSearch =
      search.value === '' ||
      c.name.toLowerCase().includes(search.value.toLowerCase()) ||
      c.techStack.some((t) => t.toLowerCase().includes(search.value.toLowerCase())) ||
      c.openRoles.some((r) => r.toLowerCase().includes(search.value.toLowerCase()))

    const matchesIndustry =
      selectedIndustry.value === '' || c.industry === selectedIndustry.value

    return matchesSearch && matchesIndustry
  })
})
</script>

<template>
  <div class="page">
    <!-- Actions -->
    <div class="page-actions-bar">
      <RouterLink to="/applications/new" class="btn btn-sm btn-primary">
        <AppIcon name="plus" :size="15" />
        <span>New Submission</span>
      </RouterLink>
    </div>

    <!-- Unified PMS Panel with Search & Filter -->
    <div class="pms-panel" style="padding: 1.25rem 1.5rem; margin-bottom: 1.5rem">
      <div class="pms-panel-toolbar" style="margin-bottom: 0">
        <div class="pms-search-input-wrap" style="flex: 1 1 240px; width: auto; max-width: 480px">
          <span class="pms-search-icon">
            <AppIcon name="magnify" :size="16" />
          </span>
          <input
            v-model="search"
            type="text"
            class="pms-search-input"
            placeholder="Search company, skill (e.g. Vue, Spring Boot), or role..."
            aria-label="Search companies"
          />
          <button
            v-if="search"
            type="button"
            class="pms-search-clear"
            aria-label="Clear search"
            @click="search = ''"
          >
            <AppIcon name="close" :size="14" />
          </button>
        </div>

        <select v-model="selectedIndustry" class="pms-select" aria-label="Filter by industry">
          <option value="">All Industries</option>
          <option v-for="ind in industries" :key="ind" :value="ind">
            {{ ind }}
          </option>
        </select>
      </div>
    </div>

    <!-- Company Grid -->
    <div class="company-grid">
      <div
        v-for="company in filteredCompanies"
        :key="company.id"
        class="card company-card"
      >
        <div class="company-header">
          <div class="entity-cell">
            <div class="entity-avatar" style="width: 46px; height: 46px; font-size: 1.15rem">
              {{ company.name.charAt(0) }}
            </div>
            <div class="entity-meta">
              <div style="display: flex; align-items: center; gap: 0.4rem">
                <h3 class="entity-name" style="font-size: 1.05rem; margin: 0">
                  {{ company.name }}
                </h3>
                <span
                  v-if="company.isPartner"
                  class="meta-pill"
                  style="color: #15803d; border-color: #86efac; background: #f0fdf4; font-size: 0.7rem; padding: 0.15rem 0.45rem"
                  title="Official ITC GIC MoA Partner"
                >
                  <AppIcon name="shield-check" :size="12" /> Partner
                </span>
              </div>
              <span class="entity-sub">{{ company.industry }}</span>
            </div>
          </div>
          <div class="rating-badge">
            <AppIcon name="shield-check" :size="13" />
            <span>{{ company.rating }}</span>
          </div>
        </div>

        <div class="company-info-row">
          <span class="hint" style="font-size: 0.775rem; display: flex; align-items: center; gap: 0.35rem">
            <AppIcon name="building" :size="14" />
            <span>{{ company.location }}</span>
          </span>
          <span class="meta-pill" style="font-size: 0.75rem; display: inline-flex; align-items: center; gap: 0.35rem">
            <AppIcon name="school" :size="13" />
            <span>{{ company.placedAlumniCount }} alumni placed</span>
          </span>
        </div>

        <hr style="border: 0; border-top: 1px solid var(--color-border); margin: 0.85rem 0" />

        <!-- Tech Stack -->
        <div style="margin-bottom: 0.85rem">
          <div class="hint" style="font-size: 0.725rem; font-weight: 700; text-transform: uppercase; margin-bottom: 0.4rem">
            Technology Stack:
          </div>
          <div class="badge-group">
            <span
              v-for="tech in company.techStack"
              :key="tech"
              class="tech-tag"
            >
              {{ tech }}
            </span>
          </div>
        </div>

        <!-- Open Roles -->
        <div style="margin-bottom: 1.25rem">
          <div class="hint" style="font-size: 0.725rem; font-weight: 700; text-transform: uppercase; margin-bottom: 0.35rem">
            Typical Open Internships:
          </div>
          <ul style="margin: 0; padding-left: 1.15rem; font-size: 0.825rem; color: #334155; line-height: 1.5">
            <li v-for="role in company.openRoles" :key="role">
              {{ role }}
            </li>
          </ul>
        </div>

        <!-- Action Link -->
        <div style="margin-top: auto; border-top: 1px solid var(--color-border); padding-top: 0.85rem; display: flex; justify-content: flex-end">
          <RouterLink
            :to="{ path: '/applications/new', query: { company: company.name } }"
            class="btn btn-sm btn-primary"
            style="width: 100%; justify-content: center"
          >
            <span>Apply to {{ company.name }}</span>
            <AppIcon name="arrow-right" :size="14" />
          </RouterLink>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.company-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 1.25rem;
}

.company-card {
  display: flex;
  flex-direction: column;
  padding: 1.25rem;
  margin-bottom: 0;
  transition: transform 0.15s, box-shadow 0.15s;
}

.company-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(15, 23, 42, 0.08);
}

.company-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 0.75rem;
}

.rating-badge {
  font-size: 0.8rem;
  font-weight: 600;
  color: #854d0e;
  background: #fefce8;
  border: 1px solid #fef08a;
  padding: 0.2rem 0.5rem;
  border-radius: 6px;
  white-space: nowrap;
}

.company-info-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.tech-tag {
  font-size: 0.725rem;
  font-weight: 500;
  padding: 0.15rem 0.5rem;
  border-radius: 4px;
  background: #f1f5f9;
  color: #334155;
  border: 1px solid #e2e8f0;
}
</style>
