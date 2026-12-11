// Interns: roster with per-task progress. Data from GET /interns; columns from ui.json; profile from GET /interns/:id.
import { api } from '../api/client.js'
import { $, html, setHTML, debounce, settle } from '../core/dom.js'
import { plural } from '../core/format.js'
import { readParams, writeParams, toQuery } from '../core/url.js'
import { ready } from '../core/boot.js'
import { loadSpec, renderHead, renderRows } from '../core/spec.js'
import { skeletonRows, emptyRow, errorRow } from '../components/states.js'
import { openProfile } from '../components/profile.js'
import { bindRowKeys } from '../components/rows.js'
import { initAddIntern } from '../components/add-intern.js'

const DEFAULTS = { q: '', mentor: '', college: '', sort: 'name', dir: 'asc' }
const NUMERIC = ['approved', 'overdue', 'score']
const deep = new URLSearchParams(location.search).get('intern')
let state = readParams(DEFAULTS)
let seq = 0
let cols = []
const rows = $('#rows')

function syncControls() {
  $('#f-q').value = state.q
  $('#f-mentor').value = state.mentor
  $('#f-college').value = state.college
  setHTML($('#head'), renderHead(cols, { key: state.sort, dir: state.dir }))
}

async function load() {
  const mine = ++seq
  writeParams(state, DEFAULTS)
  syncControls()
  if (!rows.hasAttribute('data-sk')) setHTML(rows, skeletonRows(10, cols)) // first load keeps the HTML skeleton
  try {
    const res = await api.get(`/interns?${toQuery(state)}`)
    if (mine !== seq) return
    $('#result').textContent = plural(res.total, 'intern')
    if (!res.items.length) { setHTML(rows, emptyRow(cols.length, 'No intern matches these filters.', 'Clear filters')); return }
    setHTML(rows, renderRows(cols, res.items))
  } catch (err) {
    if (mine === seq) setHTML(rows, errorRow(cols.length, err.message))
  } finally {
    if (mine === seq) settle()
  }
}

// After POST /interns: clear filters so the new row is visible, then point at it.
async function showAdded(intern) {
  state = { ...DEFAULTS, q: intern.name }
  await load()
  const tr = $(`tr[data-id="${intern.id}"]`, rows)
  if (tr) { tr.classList.add('cc-new'); tr.focus({ preventScroll: true }); tr.scrollIntoView({ block: 'nearest' }) }
}

const set = (patch) => { state = { ...state, ...patch }; load() }
const open = (tr) => openProfile(tr.dataset.id, { trigger: tr, onChange: load })

$('#f-q').addEventListener('input', debounce((e) => set({ q: e.target.value.trim() }), 250))
$('#f-mentor').addEventListener('change', (e) => set({ mentor: e.target.value }))
$('#f-college').addEventListener('change', (e) => set({ college: e.target.value }))
$('#head').addEventListener('click', (e) => {
  const th = e.target.closest('th[data-sort]')
  if (!th) return
  const key = th.dataset.sort
  set({ sort: key, dir: state.sort === key ? (state.dir === 'asc' ? 'desc' : 'asc') : NUMERIC.includes(key) ? 'desc' : 'asc' })
  $(`th[data-sort="${key}"] button`)?.focus()
})
rows.addEventListener('click', (e) => {
  const action = e.target.closest('[data-action]')?.dataset.action
  if (action === 'retry') return load()
  if (action === 'clear') { state = { ...DEFAULTS }; return load() }
  const tr = e.target.closest('tr[data-id]')
  if (tr) open(tr)
})
bindRowKeys(rows, open)
document.addEventListener('cc:changed', () => load())

// Start-up (wrapped: the Mazer build targets browsers without top-level await)
;(async () => {
  try {
    // Reuse the /meta answer boot.js already fetched for the sidebar: one round trip, not two.
    const [spec, meta] = await Promise.all([loadSpec(), ready.then((m) => m || api.get('/meta'))])
    cols = spec.tables.interns
    setHTML($('#f-mentor'), html`<option value="">All mentors</option>${meta.mentors.map((m) => html`<option value="${m.id}">${m.name}</option>`)}`)
    setHTML($('#f-college'), html`<option value="">All colleges</option>${meta.colleges.map((c) => html`<option value="${c}">${c}</option>`)}`)
    initAddIntern({ mentors: meta.mentors, colleges: meta.colleges, onAdded: showAdded })
    $('#int-summary').textContent = `${meta.cohort.batch} batch, ${meta.colleges.length} colleges, ${meta.mentors.length} mentors, week ${meta.cohort.currentWeek} of ${meta.cohort.weeks}`
  } catch (err) {
    setHTML(rows, errorRow(document.querySelectorAll('#head th').length || 1, err.message)); settle()
    return
  }
  load()
  if (deep) openProfile(deep, { onChange: load })
  // From the command palette on another page: "Add intern".
  if (new URLSearchParams(location.search).has('add')) window.bootstrap.Offcanvas.getOrCreateInstance('#cc-add').show()
})()
