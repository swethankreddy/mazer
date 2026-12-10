// Runs on every product page: sidebar counts and a theme-change hook.
import { api } from '../api/client.js'
import { $$ } from './dom.js'
import { setAsOf } from './format.js'

const themeListeners = new Set()
export const onThemeChange = (fn) => themeListeners.add(fn)
new MutationObserver(() => themeListeners.forEach((fn) => fn())).observe(document.documentElement, { attributes: true, attributeFilter: ['data-bs-theme'] })

export async function refreshCounts() {
  try {
    const meta = await api.get('/meta')
    setAsOf(meta.cohort.asOf)
    $$('[data-count="waiting"]').forEach((el) => { el.textContent = meta.counts.rev || '' })
    return meta
  } catch {
    return null
  }
}

export const ready = refreshCounts()
