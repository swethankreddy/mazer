// Data-source settings, kept in localStorage so the Settings page can change them.
const KEY = 'cc:settings'

export const DEFAULTS = Object.freeze({
  source: 'mock', // 'mock' = data.json behind simulated REST endpoints; 'remote' = a real API at baseURL
  baseURL: '',
  latency: 250, // ms added to every mock request
  failRate: 0, // 0..1 chance a mock request fails, to demo error states
})

export function getSettings() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }
  } catch {
    return { ...DEFAULTS }
  }
}

export function saveSettings(patch) {
  const next = { ...getSettings(), ...patch }
  localStorage.setItem(KEY, JSON.stringify(next))
  return next
}

export function resetSettings() {
  localStorage.removeItem(KEY)
  return { ...DEFAULTS }
}
