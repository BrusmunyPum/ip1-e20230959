import {
  INITIAL_APPLICATIONS,
  INITIAL_COMMENTS,
  INITIAL_USERS,
  type MockUserRecord,
} from '../mocks/data'
import type { Application, CommentItem } from '../types/models'

const STORAGE_KEY = 'ip1_mock_db_v1'

export interface MockDatabaseState {
  users: MockUserRecord[]
  applications: Application[]
  comments: CommentItem[]
  nextUserId: number
  nextApplicationId: number
  nextCommentId: number
}

function createInitialState(): MockDatabaseState {
  return {
    users: structuredClone(INITIAL_USERS),
    applications: structuredClone(INITIAL_APPLICATIONS),
    comments: structuredClone(INITIAL_COMMENTS),
    nextUserId: INITIAL_USERS.length + 1,
    nextApplicationId: INITIAL_APPLICATIONS.length + 1,
    nextCommentId: INITIAL_COMMENTS.length + 1,
  }
}

function loadState(): MockDatabaseState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return createInitialState()
    const parsed = JSON.parse(raw) as MockDatabaseState
    if (!Array.isArray(parsed.users) || !Array.isArray(parsed.applications)) {
      return createInitialState()
    }
    return parsed
  } catch {
    return createInitialState()
  }
}

let dbState: MockDatabaseState = loadState()

export function getMockDb(): MockDatabaseState {
  return dbState
}

export function saveMockDb(): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(dbState))
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

export function resetMockDb(): void {
  dbState = createInitialState()
  saveMockDb()
}
