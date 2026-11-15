export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

let simulatedNetworkError = false

export function setSimulatedNetworkError(enabled: boolean): void {
  simulatedNetworkError = enabled
}

export function isSimulatedNetworkError(): boolean {
  return simulatedNetworkError
}

export async function withMockDelay<T>(fn: () => T, delayMs = 150): Promise<T> {
  await new Promise((resolve) => setTimeout(resolve, delayMs))
  if (simulatedNetworkError) {
    throw new ApiError(503, 'Network error: unable to reach the server. Please try again.')
  }
  return fn()
}
