<script setup lang="ts">
import { ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { ApiError } from '../../api/client'
import { useAuthStore } from '../../stores/auth'
import type { Role } from '../../types/models'

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()

const email = ref('')
const password = ref('')
const emailError = ref('')
const passwordError = ref('')
const formError = ref('')

function validate(): boolean {
  emailError.value = ''
  passwordError.value = ''
  formError.value = ''

  const trimmedEmail = email.value.trim()
  if (!trimmedEmail) {
    emailError.value = 'Email is required'
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    emailError.value = 'Please enter a valid email address'
  }

  if (!password.value) {
    passwordError.value = 'Password is required'
  }

  return !emailError.value && !passwordError.value
}

async function redirectAfterLogin(role: Role): Promise<void> {
  const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : ''
  if (redirect && redirect.startsWith('/')) {
    await router.push(redirect)
    return
  }
  await router.push(role === 'ADVISOR' ? '/advisor/home' : '/applications')
}

async function handleSubmit(): Promise<void> {
  if (!validate()) return
  try {
    const user = await auth.login({ email: email.value, password: password.value })
    await redirectAfterLogin(user.role)
  } catch (err) {
    formError.value = err instanceof ApiError ? err.message : 'Unable to log in'
  }
}

async function handleDemoLogin(role: Role): Promise<void> {
  formError.value = ''
  try {
    const user = await auth.loginAsDemo(role)
    await redirectAfterLogin(user.role)
  } catch (err) {
    formError.value = err instanceof ApiError ? err.message : 'Unable to log in'
  }
}
</script>

<template>
  <main class="card auth-card">
    <h1>Internship Tracker</h1>
    <div v-if="formError" class="alert alert-error" role="alert">{{ formError }}</div>

    <form novalidate @submit.prevent="handleSubmit">
      <div class="field">
        <label for="email">Email</label>
        <input id="email" v-model="email" type="email" placeholder="you@itc.edu.kh" />
        <span v-if="emailError" class="error">{{ emailError }}</span>
      </div>
      <div class="field">
        <label for="password">Password</label>
        <input id="password" v-model="password" type="password" />
        <span v-if="passwordError" class="error">{{ passwordError }}</span>
      </div>
      <button class="btn btn-primary" type="submit" :disabled="auth.loading">
        {{ auth.loading ? 'Logging in...' : 'Log in' }}
      </button>
    </form>

    <div class="demo-box">
      <p class="hint">Quick demo login (password: <code>password123</code>):</p>
      <div class="actions">
        <button class="btn btn-sm" type="button" :disabled="auth.loading" @click="handleDemoLogin('STUDENT')">
          Demo Student
        </button>
        <button class="btn btn-sm" type="button" :disabled="auth.loading" @click="handleDemoLogin('ADVISOR')">
          Demo Advisor
        </button>
      </div>
    </div>

    <p>No account? <RouterLink to="/register">Register</RouterLink></p>
  </main>
</template>

<style scoped>
.demo-box {
  margin-top: 1.25rem;
  padding-top: 1rem;
  border-top: 1px solid var(--color-border);
}

.demo-box p {
  margin: 0;
}
</style>
