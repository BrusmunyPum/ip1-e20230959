<script setup lang="ts">
import { ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { ApiError } from '../../api/client'
import { useAuthStore } from '../../stores/auth'

const auth = useAuthStore()
const router = useRouter()

const fullName = ref('')
const email = ref('')
const password = ref('')

const fullNameError = ref('')
const emailError = ref('')
const passwordError = ref('')
const formError = ref('')

function validate(): boolean {
  fullNameError.value = ''
  emailError.value = ''
  passwordError.value = ''
  formError.value = ''

  if (!fullName.value.trim()) {
    fullNameError.value = 'Full name is required'
  }

  const trimmedEmail = email.value.trim()
  if (!trimmedEmail) {
    emailError.value = 'Email is required'
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    emailError.value = 'Please enter a valid email address'
  }

  if (password.value.length < 8) {
    passwordError.value = 'Password must be at least 8 characters'
  }

  return !fullNameError.value && !emailError.value && !passwordError.value
}

async function handleSubmit(): Promise<void> {
  if (!validate()) return
  try {
    const user = await auth.register({
      fullName: fullName.value,
      email: email.value,
      password: password.value,
    })
    await router.push(user.role === 'ADVISOR' ? '/advisor/home' : '/applications')
  } catch (err) {
    if (err instanceof ApiError && err.status === 409) {
      emailError.value = err.message
    } else {
      formError.value = err instanceof ApiError ? err.message : 'Unable to register'
    }
  }
}
</script>

<template>
  <main class="card auth-card">
    <h1>Create a student account</h1>
    <div v-if="formError" class="alert alert-error" role="alert">{{ formError }}</div>

    <form novalidate @submit.prevent="handleSubmit">
      <div class="field">
        <label for="fullName">Full name</label>
        <input id="fullName" v-model="fullName" type="text" placeholder="PUM Brusmuny" />
        <span v-if="fullNameError" class="error">{{ fullNameError }}</span>
      </div>
      <div class="field">
        <label for="email">Email</label>
        <input id="email" v-model="email" type="email" placeholder="you@itc.edu.kh" />
        <span v-if="emailError" class="error">{{ emailError }}</span>
      </div>
      <div class="field">
        <label for="password">Password</label>
        <input id="password" v-model="password" type="password" />
        <span v-if="passwordError" class="error">{{ passwordError }}</span>
        <span v-else class="hint">At least 8 characters</span>
      </div>
      <button class="btn btn-primary" type="submit" :disabled="auth.loading">
        {{ auth.loading ? 'Creating account...' : 'Register' }}
      </button>
    </form>

    <p>Already have an account? <RouterLink to="/login">Log in</RouterLink></p>
  </main>
</template>
