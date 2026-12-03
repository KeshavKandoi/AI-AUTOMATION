const READY_FOR_MS = 10 * 60_000
const WAKE_DEADLINE_MS = 90_000

let readyUntil = 0
let readinessCheck: Promise<void> | null = null

export class BackendStartingError extends Error {
  constructor() {
    super('The service is taking longer than expected to start. Please try again shortly.')
  }
}

async function pollHealth(): Promise<void> {
  const deadline = Date.now() + WAKE_DEADLINE_MS
  while (Date.now() < deadline) {
    try {
      const response = await fetch('/health', {
        cache: 'no-store',
        signal: AbortSignal.timeout(Math.min(15_000, Math.max(1, deadline - Date.now()))),
      })
      if (response.ok && (await response.json()).status === 'ok') {
        readyUntil = Date.now() + READY_FOR_MS
        return
      }
    } catch {
      // Render can return a gateway error or a loading page while waking.
    }

    const remaining = deadline - Date.now()
    if (remaining > 0) {
      await new Promise((resolve) => setTimeout(resolve, Math.min(3_000, remaining)))
    }
  }
  throw new BackendStartingError()
}

export async function waitForBackend(): Promise<void> {
  if (!import.meta.env.PROD || Date.now() < readyUntil) return
  readinessCheck ??= pollHealth().finally(() => { readinessCheck = null })
  return readinessCheck
}
