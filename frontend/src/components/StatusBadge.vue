<script setup lang="ts">
defineProps<{
  status: 'APPLIED' | 'INTERVIEW' | 'OFFER' | 'ACCEPTED' | 'REJECTED'
}>()
</script>

<template>
  <span class="status-badge" :class="status.toLowerCase()">{{ status }}</span>
</template>

<style scoped>
.status-badge {
  display: inline-flex;
  align-items: center;
  padding: 0.125rem 0.55rem;
  border-radius: 999px;
  font-size: 0.725rem;
  font-weight: 600;
  letter-spacing: 0.02em;
  border: 1px solid transparent;
  line-height: 1.25;
}

.applied {
  background: #f1f5f9;
  border-color: #cbd5e1;
  color: #475569;
}

.interview {
  background: #fefce8;
  border-color: #fde047;
  color: #854d0e;
}

.offer {
  background: #eff6ff;
  border-color: #bfdbfe;
  color: #1e40af;
}

.accepted {
  background: #f0fdf4;
  border-color: #86efac;
  color: #166534;
}

.rejected {
  background: #fef2f2;
  border-color: #fca5a5;
  color: #991b1b;
}
</style>
