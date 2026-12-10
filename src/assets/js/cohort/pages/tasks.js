// Tasks: the programme catalogue with results. Data from GET /tasks; columns from ui.json.
import { api } from '../api/client.js'
import { $, setHTML } from '../core/dom.js'
import { ready } from '../core/boot.js'
import { loadSpec, renderHead, renderRows } from '../core/spec.js'
import { skeletonRows, errorRow } from '../components/states.js'
import { bindRowKeys } from '../components/rows.js'

const rows = $('#rows')
let cols = []
const go = (tr) => { location.href = `submissions.html?task=${encodeURIComponent(tr.dataset.id)}` }

async function load() {
  setHTML(rows, skeletonRows(6, cols.length))
  try {
    const { items } = await api.get('/tasks')
    const open = items.filter((t) => t.open).length
    $('#task-summary').textContent = `${items.length} tasks, ${items.length - open} closed, ${open} still open`
    setHTML(rows, renderRows(cols, items))
  } catch (err) {
    setHTML(rows, errorRow(cols.length, err.message))
  }
}

rows.addEventListener('click', (e) => {
  if (e.target.closest('[data-action="retry"]')) return load()
  const tr = e.target.closest('tr[data-id]')
  if (tr) go(tr)
})
bindRowKeys(rows, go)

// Start-up (wrapped: the Mazer build targets browsers without top-level await)
;(async () => {
  await ready
  try {
    cols = (await loadSpec()).tables.tasks
    setHTML($('#head'), renderHead(cols))
  } catch (err) {
    setHTML(rows, errorRow(1, err.message))
    return
  }
  load()
})()
