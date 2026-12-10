// Tasks: the programme catalogue with results. Data from GET /tasks.
import { api } from '../api/client.js'
import { $, html, setHTML } from '../core/dom.js'
import { shortDate } from '../core/format.js'
import { ready } from '../core/boot.js'
import { skeletonRows, errorRow } from '../components/states.js'
import { bindRowKeys } from '../components/rows.js'

const rows = $('#rows')
const COLS = 8
const go = (tr) => { location.href = `submissions.html?task=${encodeURIComponent(tr.dataset.id)}` }

async function load() {
  setHTML(rows, skeletonRows(6, COLS))
  try {
    const { items } = await api.get('/tasks')
    const open = items.filter((t) => t.open).length
    $('#task-summary').textContent = `${items.length} tasks, ${items.length - open} closed, ${open} still open`
    setHTML(rows, html`${items.map((t, i) => html`<tr data-id="${t.id}" tabindex="${i === 0 ? 0 : -1}">
      <td class="cc-m-a"><a class="cc-row-link who" href="submissions.html?task=${t.id}" tabindex="-1"><span class="id me-2">${t.id}</span>${t.title}</a><span class="d-block small text-body-secondary">Week ${t.week}</span></td>
      <td class="muted cc-hide-lg cc-m-hide">${t.skill}</td>
      <td class="muted cc-m-c">${shortDate(t.deadline)}${t.open ? ', open' : ''}</td>
      <td class="num cc-m-hide">${t.submitted} / ${t.interns}</td>
      <td class="num cc-m-hide">${t.counts.rev || '–'}</td>
      <td class="num cc-m-hide ${t.counts.due ? 'late' : ''}">${t.counts.due || '–'}</td>
      <td class="num cc-m-b">${t.passRate != null ? `${t.passRate}%` : '–'}</td>
      <td class="num cc-m-d">${t.avgScore ?? '–'}</td>
    </tr>`)}`)
  } catch (err) {
    setHTML(rows, errorRow(COLS, err.message))
  }
}

rows.addEventListener('click', (e) => {
  if (e.target.closest('[data-action="retry"]')) return load()
  if (e.target.closest('a')) return
  const tr = e.target.closest('tr[data-id]')
  if (tr) go(tr)
})
bindRowKeys(rows, go)

// Start-up (wrapped: the Mazer build targets browsers without top-level await)
;(async () => {
  await ready
  load()
})()
