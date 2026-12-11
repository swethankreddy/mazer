// Overview: the review desk. Data from GET /overview and GET /submissions; layout from ui.json.
import { api } from '../api/client.js'
import { $, $$, html, setHTML, settle } from '../core/dom.js'
import { setAsOf, waitLong, plural } from '../core/format.js'
import { ready } from '../core/boot.js'
import { loadSpec, renderHead, renderRows, renderStats, avatar } from '../core/spec.js'
import { skeletonRows, emptyRow, errorRow, errorBlock } from '../components/states.js'
import { openReview, reviewNext } from '../components/review.js'
import { weekChart } from '../components/week-chart.js'
import { bindRowKeys } from '../components/rows.js'

const page = $('#overview')
const rows = $('#queue-rows')
const bind = (key, value) => $$(`[data-bind="${key}"]`).forEach((el) => { el.textContent = value })
let filter = 'rev'
let chartDrawn = false
let spec

async function loadOverview() {
  try {
    const o = await api.get('/overview')
    setAsOf(o.cohort.asOf)
    bind('batch', o.cohort.batch)
    bind('week', `${o.cohort.currentWeek} of ${o.cohort.weeks}`)
    bind('interns', o.cohort.interns)
    bind('c-rev', o.counts.rev)
    bind('c-chg', o.counts.chg)
    bind('c-due', o.counts.due)
    bind('week-total', `${o.daily.reduce((a, d) => a + d.n, 0)} in total`)
    const old = o.oldestWaiting
    setHTML($('#stats'), renderStats(spec.overview.stats, { ...o, oldest: old ? waitLong(old.waitH) : 'none' }))
    $('#next-hint').textContent = old ? `Oldest: ${old.id}, waiting ${waitLong(old.waitH)}` : 'The queue is clear.'
    $('#review-next').disabled = !old
    renderRisk(o.atRisk)
    if (!chartDrawn) { setHTML($('#week-plot'), ''); weekChart($('#week-plot'), o.daily); chartDrawn = true }
  } catch (err) {
    setHTML($('#risk'), html`<li class="d-block p-0">${errorBlock(err.message)}</li>`)
  } finally {
    page.setAttribute('aria-busy', 'false')
  }
}

function renderRisk(list) {
  if (!list.length) { setHTML($('#risk'), html`<li class="d-block"><div class="cc-state"><strong>No one is behind</strong>Every task due so far is in.</div></li>`); return }
  const scale = 7
  setHTML($('#risk'), html`${list.map((s) => {
    const tone = s.lateDays >= 3 ? 'is-due' : 'is-warn'
    return html`<li>
      <a href="#" data-open="${s.id}" class="cc-person">${avatar(s.intern.name)}<span><b>${s.intern.name}</b><small>${s.id}, ${s.task.title}</small></span></a>
      <span class="cc-days ${tone}"><em>${plural(s.lateDays, 'day')} late</em><span class="cc-track" aria-hidden="true"><i style="width:${(Math.min(s.lateDays, scale) / scale) * 100}%"></i></span></span>
    </li>`
  })}`)
}

async function loadQueue() {
  const cols = spec.tables.queue
  if (!rows.hasAttribute('data-sk')) setHTML(rows, skeletonRows(8, cols)) // first load keeps the HTML skeleton
  try {
    const list = await api.get(`/submissions?status=${filter}&sort=wait&dir=desc&per=8`)
    if (!list.items.length) {
      setHTML(rows, emptyRow(cols.length, filter === 'rev' ? 'Nothing is waiting. The queue is clear.' : filter === 'due' ? 'No one is overdue.' : 'No changes are outstanding.'))
    } else {
      setHTML(rows, renderRows(cols, list.items))
    }
    const more = list.total - list.items.length
    $('#queue-more').textContent = more > 0 ? `${more} more not shown` : plural(list.total, 'submission')
    $('#queue-all').href = `submissions.html?status=${filter}`
  } catch (err) {
    setHTML(rows, errorRow(cols.length, err.message))
  }
}

const refresh = () => Promise.allSettled([loadOverview(), loadQueue()]).then(() => settle())
document.addEventListener('cc:changed', () => refresh())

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
  try {
    spec = (await Promise.all([loadSpec(), ready]))[0]
  } catch (err) {
    setHTML($('#stats'), errorBlock(err.message))
    settle()
    return
  }
  setHTML($('#queue-head'), renderHead(spec.tables.queue))
  refresh()
  // Deep link: index.html?review=T3-014 opens that review straight away.
  const deep = new URLSearchParams(location.search).get('review')
  if (deep) openReview(deep, { onChange: refresh })
})()
