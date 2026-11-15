import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { authApi } from '../api/auth.api'
import { ApiError } from '../api/client'
import type { LoginPayload, RegisterPayload, Role, User } from '../types/models'
import { useApplicationsStore } from './applications'

const TOKEN_STORAGE_KEY = 'ip1_auth_token'

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(localStorage.getItem(TOKEN_STORAGE_KEY))
  const user = ref<User | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)
  const initialized = ref(false)

  const isAuthenticated = computed(() => Boolean(token.value && user.value))

  function setSession(newToken: string, newUser: User): void {
    if (user.value?.id !== newUser.id) {
      useApplicationsStore().resetState()
    }
    token.value = newToken
    user.value = newUser
    localStorage.setItem(TOKEN_STORAGE_KEY, newToken)
  }

  function clearSession(): void {
    token.value = null
    user.value = null
    localStorage.removeItem(TOKEN_STORAGE_KEY)
    useApplicationsStore().resetState()
  }

  async function init(): Promise<void> {
    if (initialized.value) return
    if (!token.value) {
      initialized.value = true
      return
    }
    try {
      user.value = await authApi.me(token.value)
    } catch {
      clearSession()
    } finally {
      initialized.value = true
    }
  }

  async function login(payload: LoginPayload): Promise<User> {
    loading.value = true
    error.value = null
    try {
      const res = await authApi.login(payload)
      setSession(res.accessToken, res.user)
      initialized.value = true
      return res.user
    } catch (err) {
      error.value = err instanceof ApiError ? err.message : 'Unable to log in'
      throw err
    } finally {
      loading.value = false
    }
  }

  async function register(payload: RegisterPayload): Promise<User> {
    loading.value = true
    error.value = null
    try {
      const res = await authApi.register(payload)
      setSession(res.accessToken, res.user)
      initialized.value = true
      return res.user
    } catch (err) {
      error.value = err instanceof ApiError ? err.message : 'Unable to register'
      throw err
    } finally {
      loading.value = false
    }
  }

  async function loginAsDemo(role: Role): Promise<User> {
    const email = role === 'ADVISOR' ? 'advisor@itc.edu.kh' : 'brusmuny@itc.edu.kh'
    return login({ email, password: 'password123' })
  }

  function logout(): void {
    clearSession()
    error.value = null
  }

  return {
    token,
    user,
    loading,
    error,
    initialized,
    isAuthenticated,
    init,
    login,
    register,
    loginAsDemo,
    logout,
  }
})
