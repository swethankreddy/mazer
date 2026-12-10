// Interns: roster with per-task progress. Data from GET /interns; profile from GET /interns/:id.
import { api } from '../api/client.js'
import { $, $$, html, setHTML, debounce } from '../core/dom.js'
import { when, plural } from '../core/format.js'
import { readParams, writeParams, toQuery } from '../core/url.js'
import { ready } from '../core/boot.js'
import { berths } from '../components/status.js'
import { skeletonRows, emptyRow, errorRow } from '../components/states.js'
import { openProfile } from '../components/profile.js'
import { bindRowKeys } from '../components/rows.js'

const DEFAULTS = { q: '', mentor: '', sort: 'name', dir: 'asc' }
const COLS = 7
const deep = new URLSearchParams(location.search).get('intern')
let state = readParams(DEFAULTS)
let seq = 0
const rows = $('#rows')

function syncControls() {
  $('#f-q').value = state.q
  $('#f-mentor').value = state.mentor
  $$('th[data-sort]').forEach((th) => {
    const on = th.dataset.sort === state.sort
    if (on) th.setAttribute('aria-sort', state.dir === 'asc' ? 'ascending' : 'descending')
    else th.removeAttribute('aria-sort')
    th.querySelector('i').className = `bi ${on ? (state.dir === 'asc' ? 'bi-arrow-up' : 'bi-arrow-down') : 'bi-arrow-down-up'}`
  })
}

async function load() {
  const mine = ++seq
  writeParams(state, DEFAULTS)
  syncControls()
  setHTML(rows, skeletonRows(10, COLS))
  try {
    const res = await api.get(`/interns?${toQuery(state)}`)
    if (mine !== seq) return
    $('#result').textContent = plural(res.total, 'intern')
    if (!res.items.length) { setHTML(rows, emptyRow(COLS, 'No intern matches this search.', 'Clear search')); return }
    setHTML(rows, html`${res.items.map((i, n) => html`<tr data-id="${i.id}" tabindex="${n === 0 ? 0 : -1}" aria-selected="false">
      <td class="who cc-m-a">${i.name}<span class="d-block small text-body-secondary fw-normal d-md-none">${i.mentor}</span></td>
      <td class="muted cc-hide-lg cc-m-hide">${i.mentor}</td>
      <td class="cc-m-c">${berths(i.progress)}</td>
      <td class="num cc-m-hide">${i.approved}</td>
      <td class="num cc-m-hide ${i.overdue ? 'late' : ''}">${i.overdue || '–'}</td>
      <td class="num cc-m-b">${i.avgScore ?? '–'}</td>
      <td class="muted cc-hide-lg cc-m-hide">${when(i.lastSubmittedAt)}</td>
    </tr>`)}`)
  } catch (err) {
    if (mine === seq) setHTML(rows, errorRow(COLS, err.message))
  }
}

const set = (patch) => { state = { ...state, ...patch }; load() }
const open = (tr) => openProfile(tr.dataset.id, { trigger: tr, onChange: load })

$('#f-q').addEventListener('input', debounce((e) => set({ q: e.target.value.trim() }), 250))
$('#f-mentor').addEventListener('change', (e) => set({ mentor: e.target.value }))
$$('th[data-sort] button').forEach((b) => b.addEventListener('click', () => {
  const key = b.closest('th').dataset.sort
  const numeric = ['approved', 'overdue', 'score'].includes(key)
  set({ sort: key, dir: state.sort === key ? (state.dir === 'asc' ? 'desc' : 'asc') : numeric ? 'desc' : 'asc' })
}))
rows.addEventListener('click', (e) => {
  const action = e.target.closest('[data-action]')?.dataset.action
  if (action === 'retry') return load()
  if (action === 'clear') { state = { ...DEFAULTS }; return load() }
  const tr = e.target.closest('tr[data-id]')
  if (tr) open(tr)
})
bindRowKeys(rows, open)

// Start-up (wrapped: the Mazer build targets browsers without top-level await)
;(async () => {
  await ready
  try {
    const meta = await api.get('/meta')
    setHTML($('#f-mentor'), html`<option value="">All mentors</option>${meta.mentors.map((m) => html`<option value="${m.id}">${m.name}</option>`)}`)
    $('#int-summary').textContent = `${meta.cohort.batch} batch, ${meta.mentors.length} mentors, week ${meta.cohort.currentWeek} of ${meta.cohort.weeks}`
  } catch { /* the list shows its own error */ }
  load()
  if (deep) openProfile(deep, { onChange: load })
})()
