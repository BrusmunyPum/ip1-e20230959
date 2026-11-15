import type { MockUserRecord } from '../mocks/data'
import type { AuthResponse, LoginPayload, RegisterPayload, User } from '../types/models'
import { ApiError, withMockDelay } from './client'
import { getMockDb, saveMockDb } from './mockDb'

function toPublicUser(record: MockUserRecord): User {
  return {
    id: record.id,
    email: record.email,
    fullName: record.fullName,
    role: record.role,
    advisorId: record.advisorId,
    advisorName: record.advisorName ?? null,
    createdAt: record.createdAt,
  }
}

export function getUserFromToken(token: string | null): User {
  if (!token || !token.startsWith('mock-jwt-')) {
    throw new ApiError(401, 'Authentication required')
  }
  const idPart = Number(token.replace('mock-jwt-', ''))
  const db = getMockDb()
  const user = db.users.find((u) => u.id === idPart)
  if (!user) {
    throw new ApiError(401, 'Invalid or expired session')
  }
  return toPublicUser(user)
}

export const authApi = {
  login(payload: LoginPayload): Promise<AuthResponse> {
    return withMockDelay(() => {
      const db = getMockDb()
      const email = payload.email.trim().toLowerCase()
      const user = db.users.find((u) => u.email.toLowerCase() === email)
      if (!user || user.password !== payload.password) {
        throw new ApiError(401, 'Invalid email or password')
      }
      return {
        accessToken: `mock-jwt-${user.id}`,
        user: toPublicUser(user),
      }
    })
  },

  register(payload: RegisterPayload): Promise<AuthResponse> {
    return withMockDelay(() => {
      const db = getMockDb()
      const fullName = payload.fullName.trim()
      const email = payload.email.trim().toLowerCase()

      if (!fullName) {
        throw new ApiError(400, 'Full name is required')
      }
      if (!email || !email.includes('@')) {
        throw new ApiError(400, 'Valid email is required')
      }
      if (payload.password.length < 8) {
        throw new ApiError(400, 'Password must be at least 8 characters')
      }
      if (db.users.some((u) => u.email.toLowerCase() === email)) {
        throw new ApiError(409, 'Email is already registered')
      }

      // Auto-assign the default seeded advisor so newly registered students can be supervised.
      const defaultAdvisor = db.users.find((u) => u.role === 'ADVISOR') ?? null

      const newUser: MockUserRecord = {
        id: db.nextUserId++,
        email,
        password: payload.password,
        fullName,
        role: 'STUDENT',
        advisorId: defaultAdvisor ? defaultAdvisor.id : null,
        advisorName: defaultAdvisor ? defaultAdvisor.fullName : null,
        createdAt: new Date().toISOString(),
      }

      db.users.push(newUser)
      saveMockDb()

      return {
        accessToken: `mock-jwt-${newUser.id}`,
        user: toPublicUser(newUser),
      }
    })
  },

  me(token: string | null): Promise<User> {
    return withMockDelay(() => getUserFromToken(token), 80)
  },
}
