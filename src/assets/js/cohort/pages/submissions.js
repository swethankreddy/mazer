// Submissions: the full list. State lives in the URL; data from GET /submissions.
import { api } from '../api/client.js'
import { $, $$, html, setHTML, debounce } from '../core/dom.js'
import { when, waitShort, plural } from '../core/format.js'
import { readParams, writeParams, toQuery } from '../core/url.js'
import { ready } from '../core/boot.js'
import { statusBadge, STATUS } from '../components/status.js'
import { skeletonRows, emptyRow, errorRow } from '../components/states.js'
import { openReview } from '../components/review.js'
import { bindRowKeys } from '../components/rows.js'
import { toast } from '../components/toast.js'

const DEFAULTS = { q: '', status: 'all', task: '', mentor: '', sort: 'wait', dir: 'desc', page: 1 }
const COLS = 8
const deep = new URLSearchParams(location.search).get('review')
let state = readParams(DEFAULTS)
let seq = 0
const rows = $('#rows')

function syncControls() {
  $('#f-q').value = state.q
  $('#f-task').value = state.task
  $('#f-mentor').value = state.mentor
  const radio = $(`input[name="status"][value="${state.status}"]`) || $('#s-all')
  radio.checked = true
  $$('th[data-sort]').forEach((th) => {
    if (th.dataset.sort === state.sort) th.setAttribute('aria-sort', state.dir === 'asc' ? 'ascending' : 'descending')
    else th.removeAttribute('aria-sort')
    const icon = th.querySelector('i')
    icon.className = `bi ${th.dataset.sort === state.sort ? (state.dir === 'asc' ? 'bi-arrow-up' : 'bi-arrow-down') : 'bi-arrow-down-up'}`
  })
}

async function load() {
  const mine = ++seq
  writeParams(state, DEFAULTS)
  syncControls()
  setHTML(rows, skeletonRows(8, COLS))
  try {
    const res = await api.get(`/submissions?${toQuery({ ...state, per: 20 })}`)
    if (mine !== seq) return // a newer request superseded this one
    $$('[data-c]').forEach((el) => { el.textContent = res.counts[el.dataset.c] })
    const filtered = state.q || state.task || state.mentor
    $('#result').textContent = `${plural(res.total, 'submission')}${filtered ? ' match' : ''}`
    if (!res.items.length) {
      setHTML(rows, emptyRow(COLS, filtered || state.status !== 'all' ? 'Nothing matches these filters.' : 'No submissions yet.', filtered || state.status !== 'all' ? 'Clear filters' : ''))
    } else {
      setHTML(rows, html`${res.items.map((s, i) => html`<tr data-id="${s.id}" tabindex="${i === 0 ? 0 : -1}" aria-selected="false">
        <td class="id cc-m-c">${s.id}</td>
        <td class="who cc-m-a">${s.intern.name}</td>
        <td class="muted cc-m-hide">${s.task.title}</td>
        <td class="muted cc-hide-lg cc-m-hide">${s.mentor}</td>
        <td class="muted cc-m-hide">${when(s.submittedAt)}</td>
        <td class="num cc-m-hide">${s.score ?? '–'}</td>
        <td class="num cc-m-d ${(s.status === 'rev' || s.status === 'due') && s.waitH >= 72 ? 'late' : s.status === 'chg' ? 'muted' : ''}">${s.status === 'apv' ? '–' : waitShort(s.waitH)}</td>
        <td class="cc-m-b">${statusBadge(s.status)}</td>
      </tr>`)}`)
    }
    renderPager(res)
  } catch (err) {
    if (mine === seq) { setHTML(rows, errorRow(COLS, err.message)); setHTML($('#pages'), ''); $('#range').textContent = '' }
  }
}

function renderPager({ page, pages, per, total }) {
  const from = total ? (page - 1) * per + 1 : 0
  $('#range').textContent = total ? `Showing ${from}–${Math.min(page * per, total)} of ${total}` : ''
  if (pages <= 1) { setHTML($('#pages'), ''); return }
  const nums = [...new Set([1, page - 1, page, page + 1, pages])].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b)
  const items = []
  nums.forEach((n, i) => {
    if (i && n - nums[i - 1] > 1) items.push(html`<li class="page-item disabled"><span class="page-link">…</span></li>`)
    items.push(html`<li class="page-item ${n === page ? 'active' : ''}"><a class="page-link" href="#" data-page="${n}" ${n === page ? 'aria-current="page"' : ''}>${n}</a></li>`)
  })
  setHTML($('#pages'), html`
    <li class="page-item ${page === 1 ? 'disabled' : ''}"><a class="page-link" href="#" data-page="${page - 1}" aria-label="Previous page"><i class="bi bi-chevron-left" aria-hidden="true"></i></a></li>
    ${items}
    <li class="page-item ${page === pages ? 'disabled' : ''}"><a class="page-link" href="#" data-page="${page + 1}" aria-label="Next page"><i class="bi bi-chevron-right" aria-hidden="true"></i></a></li>`)
}

const set = (patch) => { state = { ...state, page: 1, ...patch }; load() }

// CSV of the current filtered view (all pages), built from the same API.
async function exportCsv() {
  const btn = $('#export')
  btn.disabled = true
  try {
    const res = await api.get(`/submissions?${toQuery({ ...state, page: 1, per: 100 })}`)
    let items = res.items
    for (let p = 2; p <= res.pages; p++) items = items.concat((await api.get(`/submissions?${toQuery({ ...state, page: p, per: 100 })}`)).items)
    const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const lines = [['ID', 'Intern', 'Task', 'Mentor', 'Submitted', 'Status', 'Score', 'Feedback']]
      .concat(items.map((s) => [s.id, s.intern.name, s.task.title, s.mentor, s.submittedAt || '', STATUS[s.status].word, s.score ?? '', s.feedback || '']))
      .map((r) => r.map(cell).join(','))
    const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: `submissions-${state.status}.csv` })
    a.click()
    URL.revokeObjectURL(url)
    toast(`Exported ${plural(items.length, 'row')}.`)
  } catch (err) {
    toast(err.message, { error: true })
  } finally {
    btn.disabled = false
  }
}

// ---- Events --------------------------------------------------------------
$('#f-q').addEventListener('input', debounce((e) => set({ q: e.target.value.trim() }), 250))
$('#f-task').addEventListener('change', (e) => set({ task: e.target.value }))
$('#f-mentor').addEventListener('change', (e) => set({ mentor: e.target.value }))
$$('input[name="status"]').forEach((r) => r.addEventListener('change', () => set({ status: r.value })))
$$('th[data-sort] button').forEach((b) => b.addEventListener('click', () => {
  const key = b.closest('th').dataset.sort
  set({ sort: key, dir: state.sort === key && state.dir === 'desc' ? 'asc' : 'desc' })
}))
$('#pages').addEventListener('click', (e) => {
  const a = e.target.closest('[data-page]')
  if (!a) return
  e.preventDefault()
  if (a.closest('.disabled, .active')) return
  state.page = +a.dataset.page
  load()
  $('.cc-sheet').scrollIntoView({ block: 'start' })
})
rows.addEventListener('click', (e) => {
  const action = e.target.closest('[data-action]')?.dataset.action
  if (action === 'retry') return load()
  if (action === 'clear') { state = { ...DEFAULTS }; return load() }
  const tr = e.target.closest('tr[data-id]')
  if (tr) openReview(tr.dataset.id, { onChange: load, trigger: tr })
})
bindRowKeys(rows, (tr) => openReview(tr.dataset.id, { onChange: load, trigger: tr }))
$('#export').addEventListener('click', exportCsv)

// Start-up (wrapped: the Mazer build targets browsers without top-level await)
;(async () => {
  await ready
  try {
    const meta = await api.get('/meta')
    setHTML($('#f-task'), html`<option value="">All tasks</option>${meta.tasks.map((t) => html`<option value="${t.id}">${t.id} ${t.title}</option>`)}`)
    setHTML($('#f-mentor'), html`<option value="">All mentors</option>${meta.mentors.map((m) => html`<option value="${m.id}">${m.name}</option>`)}`)
    $('#sub-summary').textContent = `${meta.cohort.batch} batch, ${plural(meta.counts.all, 'hand-in')} across ${meta.tasks.length} tasks`
  } catch { /* filters stay at "All"; the list below shows its own error */ }
  load()
  if (deep) openReview(deep, { onChange: load })
})()
