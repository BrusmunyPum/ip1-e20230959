<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import AppHeader from './components/AppHeader.vue'
import AppSidebar from './components/AppSidebar.vue'
import { useAuthStore } from './stores/auth'

const route = useRoute()
const auth = useAuthStore()

const isSidebarOpen = ref(false)

// Auto-close drawer on route change
watch(
  () => route.fullPath,
  () => {
    isSidebarOpen.value = false
  },
)

const isAuthRoute = computed(() => {
  return auth.isAuthenticated && !route.meta.guestOnly && route.name !== 'not-found'
})
</script>

<template>
  <div v-if="isAuthRoute" class="app-shell">
    <AppSidebar :is-mobile-open="isSidebarOpen" @close="isSidebarOpen = false" />
    <div class="app-main-col">
      <AppHeader @toggle-sidebar="isSidebarOpen = !isSidebarOpen" />
      <main class="main-content">
        <RouterView />
      </main>
    </div>
  </div>
  <RouterView v-else />
</template>
