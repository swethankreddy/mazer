// One entry point for every request. Components call api.get('/submissions?...')
// and never know whether the answer came from the mock layer or a real server.
import { getSettings } from './settings.js'
import { handle } from './mock.js'

export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms))

async function request(method, path, body) {
  const { source, baseURL, latency, failRate } = getSettings()

  if (source === 'remote') {
    if (!baseURL) throw new ApiError('No API address is set. Add one in Settings, or switch back to the mock API.')
    let res
    try {
      res = await fetch(baseURL.replace(/\/$/, '') + path, {
        method,
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      })
    } catch {
      throw new ApiError(`Couldn't reach ${baseURL}. Check the address in Settings.`)
    }
    if (!res.ok) {
      const err = new ApiError(`The server answered ${res.status} for ${method} ${path}.`, res.status)
      try { const j = await res.json(); if (j.message) err.message = j.message; err.fields = j.fields } catch { /* not JSON */ }
      throw err
    }
    return res.json()
  }

  // Mock: same contract, served from data.json with optional latency and failures.
  await wait(latency)
  if (failRate > 0 && Math.random() < failRate) {
    throw new ApiError(`Simulated network error on ${method} ${path}. Turn it off in Settings.`, 503)
  }
  return handle(method, path, body)
}

export const api = {
  get: (path) => request('GET', path),
  patch: (path, body) => request('PATCH', path, body),
  post: (path, body) => request('POST', path, body),
}
