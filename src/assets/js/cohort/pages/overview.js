// Overview: the review chart. Everything on it comes from GET /overview and GET /submissions.
import { api } from '../api/client.js'
import { $, $$, html, setHTML } from '../core/dom.js'
import { setAsOf, when, waitShort, waitLong, plural } from '../core/format.js'
import { ready } from '../core/boot.js'
import { statusBadge } from '../components/status.js'
import { skeletonRows, emptyRow, errorRow, errorBlock } from '../components/states.js'
import { openReview, reviewNext } from '../components/review.js'
import { weekChart } from '../components/week-chart.js'
import { bindRowKeys } from '../components/rows.js'

const sheet = $('#overview')
const rows = $('#queue-rows')
const bind = (key, value) => $$(`[data-bind="${key}"]`).forEach((el) => { el.textContent = value })
let filter = 'rev'
let chartDrawn = false

async function loadOverview() {
  try {
    const o = await api.get('/overview')
    setAsOf(o.cohort.asOf)
    bind('batch', o.cohort.batch)
    bind('week', `${o.cohort.currentWeek} of ${o.cohort.weeks}`)
    bind('interns', o.cohort.interns)
    bind('waiting', o.totals.waiting)
    bind('approved', o.totals.approvedThisWeek)
    bind('avg', o.totals.avgScore ?? '–')
    bind('overdue', o.totals.overdue)
    bind('c-rev', o.counts.rev)
    bind('c-chg', o.counts.chg)
    bind('c-due', o.counts.due)
    bind('prepared', new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(o.cohort.asOf)))
    bind('week-total', `${o.daily.reduce((a, d) => a + d.n, 0)} in total`)
    const old = o.oldestWaiting
    $('#next-hint').textContent = old ? `${o.totals.waiting} waiting. Oldest: ${old.id}, ${waitLong(old.waitH)}.` : 'Nothing is waiting. The queue is clear.'
    $('#review-next').disabled = !old
    renderRisk(o.atRisk)
    if (!chartDrawn) { weekChart($('#week-plot'), o.daily); chartDrawn = true }
  } catch (err) {
    setHTML($('#risk'), html`<li class="d-block p-0 border-0">${errorBlock(err.message)}</li>`)
  } finally {
    sheet.setAttribute('aria-busy', 'false')
  }
}

function renderRisk(list) {
  if (!list.length) { setHTML($('#risk'), html`<li class="d-block border-0"><div class="cc-state"><strong>No one is behind</strong>Every task due so far is in.</div></li>`); return }
  const scale = 7
  setHTML($('#risk'), html`${list.map((s) => {
    const d = Math.min(s.lateDays, scale)
    const color = s.lateDays >= 3 ? 'var(--cc-bar-due)' : 'var(--cc-bar-warn)'
    return html`<li>
      <a href="#" data-open="${s.id}"><span class="who">${s.intern.name}</span><small>${s.task.title}, ${s.id}</small></a>
      <span class="cc-scale" role="img" aria-label="${plural(s.lateDays, 'day')} late">
        <i style="width:${(d / scale) * 100}%;background:${color}"></i>
        <em style="left:${(d / scale) * 100}%;${d >= 5 ? 'transform:translate(calc(-100% - 6px),-50%);color:#fff' : `color:${color}`}">${s.lateDays > scale ? `${s.lateDays}d` : `${s.lateDays}d`}</em>
      </span>
    </li>`
  })}<li class="key" aria-hidden="true"><span></span><span><span>0</span><span>7+ days</span></span></li>`)
}

async function loadQueue() {
  setHTML(rows, skeletonRows(5, 6))
  try {
    const list = await api.get(`/submissions?status=${filter}&sort=wait&dir=desc&per=8`)
    if (!list.items.length) {
      setHTML(rows, emptyRow(6, filter === 'rev' ? 'Nothing is waiting. The queue is clear.' : filter === 'due' ? 'No one is overdue.' : 'No changes are outstanding.'))
    } else {
      setHTML(rows, html`${list.items.map((s, i) => html`<tr data-id="${s.id}" tabindex="${i === 0 ? 0 : -1}" aria-selected="false">
        <td class="id cc-m-c">${s.id}</td>
        <td class="who cc-m-a">${s.intern.name}</td>
        <td class="muted cc-m-hide">${s.task.title}</td>
        <td class="muted cc-hide-lg cc-m-hide">${when(s.submittedAt)}</td>
        <td class="num cc-m-d ${s.waitH >= 72 ? 'late' : ''}">${waitShort(s.waitH)}</td>
        <td class="cc-m-b">${statusBadge(s.status)}</td>
      </tr>`)}`)
    }
    const more = list.total - list.items.length
    $('#queue-more').textContent = more > 0 ? `${more} more not shown` : `${plural(list.total, 'submission')}`
    $('#queue-all').href = `submissions.html?status=${filter}`
  } catch (err) {
    setHTML(rows, errorRow(6, err.message))
  }
}

const refresh = () => { loadOverview(); loadQueue() }

// ---- Events --------------------------------------------------------------
$$('input[name="qf"]').forEach((r) => r.addEventListener('change', () => { filter = r.value; loadQueue() }))
rows.addEventListener('click', (e) => {
  if (e.target.closest('[data-action="retry"]')) return loadQueue()
  const tr = e.target.closest('tr[data-id]')
  if (tr) openReview(tr.dataset.id, { onChange: refresh, trigger: tr })
})
bindRowKeys(rows, (tr) => openReview(tr.dataset.id, { onChange: refresh, trigger: tr }))
$('#risk').addEventListener('click', (e) => {
  if (e.target.closest('[data-action="retry"]')) return loadOverview()
  const a = e.target.closest('[data-open]')
  if (a) { e.preventDefault(); openReview(a.dataset.open, { onChange: refresh, trigger: a }) }
})
$('#review-next').addEventListener('click', (e) => reviewNext({ onChange: refresh, trigger: e.currentTarget }))
document.addEventListener('keydown', (e) => {
  if (e.key !== 'n' && e.key !== 'N') return
  if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest('input, textarea, select, [contenteditable]') || document.querySelector('.offcanvas.show')) return
  e.preventDefault()
  reviewNext({ onChange: refresh, trigger: $('#review-next') })
})

// Start-up (wrapped: the Mazer build targets browsers without top-level await)
;(async () => {
  await ready
  refresh()

  // Deep link: index.html?review=T3-014 opens that review straight away.
  const deep = new URLSearchParams(location.search).get('review')
  if (deep) openReview(deep, { onChange: refresh })
})()
