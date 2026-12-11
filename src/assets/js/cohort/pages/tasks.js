// Tasks: the programme catalogue with results. Data from GET /tasks; columns from ui.json.
import { api } from '../api/client.js'
import { $, setHTML, settle } from '../core/dom.js'
import { ready } from '../core/boot.js'
import { loadSpec, renderHead, renderRows } from '../core/spec.js'
import { skeletonRows, errorRow } from '../components/states.js'
import { bindRowKeys } from '../components/rows.js'

const rows = $('#rows')
let cols = []
const go = (tr) => { location.href = `submissions.html?task=${encodeURIComponent(tr.dataset.id)}` }

async function load() {
  if (!rows.hasAttribute('data-sk')) setHTML(rows, skeletonRows(6, cols)) // first load keeps the HTML skeleton
  try {
    const { items } = await api.get('/tasks')
    const open = items.filter((t) => t.open).length
    $('#task-summary').textContent = `${items.length} tasks, ${items.length - open} closed, ${open} still open`
    setHTML(rows, renderRows(cols, items))
  } catch (err) {
    setHTML(rows, errorRow(cols.length, err.message))
  } finally {
    settle()
  }
}

document.addEventListener('cc:changed', () => load())
rows.addEventListener('click', (e) => {
  if (e.target.closest('[data-action="retry"]')) return load()
  const tr = e.target.closest('tr[data-id]')
  if (tr) go(tr)
})
bindRowKeys(rows, go)

// Start-up (wrapped: the Mazer build targets browsers without top-level await)
;(async () => {
  try {
    cols = (await Promise.all([loadSpec(), ready]))[0].tables.tasks
    setHTML($('#head'), renderHead(cols))
  } catch (err) {
    setHTML(rows, errorRow(document.querySelectorAll('#head th').length || 1, err.message)); settle()
    return
  }
  load()
})()
