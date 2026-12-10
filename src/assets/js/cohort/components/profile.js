// Intern profile drawer: progress across tasks, scores and the latest feedback.
import { api } from '../api/client.js'
import { $, html, setHTML } from '../core/dom.js'
import { when } from '../core/format.js'
import { statusBadge, berths } from './status.js'
import { errorBlock } from './states.js'
import { openReview } from './review.js'
import { avatar } from '../core/spec.js'

let drawer, body, title, lastTrigger, onChange

function ensure() {
  if (drawer) return
  const el = $('#cc-profile')
  drawer = window.bootstrap.Offcanvas.getOrCreateInstance(el)
  body = $('#cc-profile-body')
  title = $('#cc-profile-title')
  el.addEventListener('hidden.bs.offcanvas', () => lastTrigger?.focus?.())
  body.addEventListener('click', (e) => {
    const row = e.target.closest('[data-open]')
    if (row) {
      e.preventDefault()
      drawer.hide()
      openReview(row.dataset.open, { onChange, trigger: lastTrigger })
    }
    if (e.target.closest('[data-action="retry"]')) load(body.dataset.id)
  })
}

export async function openProfile(id, { trigger, onChange: cb } = {}) {
  ensure()
  lastTrigger = trigger || document.activeElement
  onChange = cb
  drawer.show()
  await load(id)
}

async function load(id) {
  body.dataset.id = id
  setHTML($('#cc-profile-av'), '')
  setHTML(title, html`Intern<small>Loading…</small>`)
  setHTML(body, html`<div class="cc-state"><span class="cc-sk" style="width:60%"></span></div>`)
  try {
    const i = await api.get(`/interns/${id}`)
    setHTML($('#cc-profile-av'), avatar(i.name, 'is-lg'))
    setHTML(title, html`${i.name}<small>${i.branch}, ${i.year}, ${i.college}. Mentor: ${i.mentor}</small>`)
    const latest = [...i.submissions].reverse().find((s) => s.feedback)
    setHTML(body, html`
      <dl class="cc-facts">
        <div><dt>Approved</dt><dd>${i.approved} of ${i.progress.length}</dd></div>
        <div><dt>Average score</dt><dd>${i.avgScore ?? '—'}${i.avgScore != null ? ' / 10' : ''}</dd></div>
        <div><dt>Overdue</dt><dd>${i.overdue}</dd></div>
      </dl>
      <div class="cc-card-head"><h2>Tasks</h2>${berths(i.progress)}</div>
      <ul class="cc-history">
        ${i.submissions.map((s) => html`<li>
          <span class="id">${s.taskId}</span>
          <a href="#" data-open="${s.id}" class="text-reset text-decoration-none">${s.task.title}<small>${s.id}, ${s.submittedAt ? `submitted ${when(s.submittedAt).replace(/^(Today|Yesterday)/, (w) => w.toLowerCase())}` : 'not submitted'}${s.score != null ? `, ${s.score}/10` : ''}</small></a>
          ${statusBadge(s.status)}
        </li>`)}
        ${i.progress.filter((p) => p.status === 'open').map((p) => html`<li><span class="id">${p.taskId}</span><span class="text-body-secondary">Not due yet</span>${statusBadge('open')}</li>`)}
      </ul>
      ${latest ? html`<div class="cc-feedback"><strong>Latest feedback, ${latest.taskId}</strong>${latest.feedback}</div>` : ''}`)
  } catch (err) {
    setHTML(body, errorBlock(err.message))
  }
}
