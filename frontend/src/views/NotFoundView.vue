<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useAuthStore } from '../stores/auth'

const auth = useAuthStore()

const homePath = computed(() => {
  if (!auth.isAuthenticated) return '/login'
  return auth.user?.role === 'ADVISOR' ? '/advisor/dashboard' : '/dashboard'
})

const homeLabel = computed(() => {
  if (!auth.isAuthenticated) return 'Go to login'
  return 'Return to Dashboard'
})
</script>

<template>
  <main class="card auth-card not-found">
    <h1>404</h1>
    <p>This page does not exist.</p>
    <RouterLink class="btn btn-primary" :to="homePath">{{ homeLabel }}</RouterLink>
  </main>
</template>

<style scoped>
.not-found {
  text-align: center;
}
</style>
