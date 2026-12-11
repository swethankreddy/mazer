// Runs on every product page: sidebar counts and a theme-change hook.
import { api } from '../api/client.js'
import { $$ } from './dom.js'
import { setAsOf } from './format.js'
import { initTopbar } from '../components/topbar.js'

const themeListeners = new Set()
export const onThemeChange = (fn) => themeListeners.add(fn)
new MutationObserver(() => themeListeners.forEach((fn) => fn())).observe(document.documentElement, { attributes: true, attributeFilter: ['data-bs-theme'] })

export async function refreshCounts() {
  try {
    const meta = await api.get('/meta')
    setAsOf(meta.cohort.asOf)
    $$('[data-count="waiting"]').forEach((el) => {
      const first = !el.textContent
      el.textContent = meta.counts.rev || ''
      if (first) el.classList.add('cc-in') // fades in with the page content, not a sudden pop
    })
    return meta
  } catch {
    return null
  }
}

export const ready = refreshCounts()
initTopbar(ready)
