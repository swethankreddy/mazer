// Review drawer (Bootstrap offcanvas from partials/cohort-overlays.html).
import { api } from '../api/client.js'
import { $, $$, html, setHTML } from '../core/dom.js'
import { when, waitLong } from '../core/format.js'
import { refreshCounts } from '../core/boot.js'
import { statusBadge } from './status.js'
import { avatar } from '../core/spec.js'
import { errorBlock } from './states.js'
import { toast } from './toast.js'

const LEVELS = [['No', 0], ['Partly', 1], ['Yes', 2]]
const HINT = 'Score all five to approve. A note is needed to request changes.'

let drawer, body, title, current, editing, onChange = () => {}, lastTrigger

function ensure() {
  if (drawer) return
  const el = $('#cc-review')
  drawer = window.bootstrap.Offcanvas.getOrCreateInstance(el)
  body = $('#cc-review-body')
  title = $('#cc-review-title')
  el.addEventListener('hidden.bs.offcanvas', () => {
    $$('tr[aria-selected="true"]').forEach((tr) => tr.setAttribute('aria-selected', 'false'))
    lastTrigger?.focus?.()
  })
  body.addEventListener('change', updateScore)
  body.addEventListener('input', (e) => {
    if (e.target.id === 'cc-note' && e.target.value.trim()) { e.target.classList.remove('is-invalid'); setHint('') }
  })
  body.addEventListener('click', (e) => {
    const a = e.target.closest('[data-action]')
    if (!a) return
    if (a.dataset.action === 'approve') decide('apv')
    if (a.dataset.action === 'changes') decide('chg')
    if (a.dataset.action === 'edit') { editing = true; render() }
    if (a.dataset.action === 'retry') open(current?.id || a.dataset.id)
  })
}

export async function openReview(id, { onChange: cb, trigger } = {}) {
  ensure()
  if (cb) onChange = cb
  lastTrigger = trigger || document.activeElement
  $$('tr[data-id]').forEach((tr) => tr.setAttribute('aria-selected', String(tr.dataset.id === id)))
  drawer.show()
  await open(id)
}

async function open(id) {
  setHTML($('#cc-review-av'), '')
  setHTML(title, html`${id}<small>Loading…</small>`)
  setHTML(body, html`<div class="cc-state"><span class="cc-sk" style="width:60%"></span></div>`)
  try {
    current = await api.get(`/submissions/${id}`)
    editing = current.status === 'rev'
    render()
  } catch (err) {
    setHTML(body, errorBlock(err.message))
    body.querySelector('[data-action="retry"]').dataset.id = id
  }
}

function render() {
  const s = current
  setHTML($('#cc-review-av'), avatar(s.intern.name, 'is-lg'))
  setHTML(title, html`${s.intern.name}<small>${s.id}, ${s.task.title}</small>`)
  const waitedLabel = s.status === 'due' ? 'Past deadline' : s.status === 'chg' ? 'With intern' : 'Waiting'
  const facts = html`<dl class="cc-facts">
      <div><dt>Submitted</dt><dd>${when(s.submittedAt)}</dd></div>
      <div><dt>${waitedLabel}</dt><dd>${s.status === 'apv' ? '—' : waitLong(s.waitH)}</dd></div>
      <div><dt>Status</dt><dd>${statusBadge(s.status)}</dd></div>
    </dl>`

  if (s.status === 'due') {
    setHTML(body, html`${facts}
      <div class="cc-state"><strong>Nothing submitted yet</strong>${s.intern.name} is ${waitLong(s.waitH)} past the ${s.task.title.toLowerCase()} deadline. Their mentor is ${s.mentor}.</div>`)
    return
  }

  const locked = !editing
  const rubric = s.criteria.map((c, i) => {
    const val = s.scores?.[c.key]
    return html`<div class="cc-crit"><span class="cc-crit-name" id="cc-c${i}">${c.label}</span>
      <div class="cc-seg" role="radiogroup" aria-labelledby="cc-c${i}">${LEVELS.map(([label, v]) => html`<input type="radio" name="${c.key}" id="cc-${c.key}-${v}" value="${v}" ${editing ? '' : 'disabled'} ${val === v ? 'checked' : ''}><label for="cc-${c.key}-${v}">${label}</label>`)}</div></div>`
  })

  setHTML(body, html`${facts}
    <div class="cc-links">
      <a href="${s.repoUrl}" target="_blank" rel="noopener"><i class="bi bi-git" aria-hidden="true"></i>Open repository</a>
      <a href="${s.liveUrl}" target="_blank" rel="noopener"><i class="bi bi-box-arrow-up-right" aria-hidden="true"></i>Open live site</a>
    </div>
    <form class="cc-rubric" novalidate onsubmit="return false">
      <h3>Rubric</h3>
      ${rubric}
      <div class="cc-score"><span>Score</span><strong><output id="cc-total">${s.score ?? '–'}</output><small> / 10</small></strong></div>
      ${locked
        ? (s.feedback ? html`<div class="cc-feedback" style="margin:8px 0 0"><strong>Feedback sent</strong>${s.feedback}</div>` : '')
        : html`<label for="cc-note" class="form-label">Feedback for the intern</label>
          <textarea class="form-control" id="cc-note" rows="3" placeholder="What works, and what to fix next" aria-describedby="cc-hint">${s.status === 'chg' || s.status === 'apv' ? s.feedback || '' : ''}</textarea>
          <p class="cc-hint" id="cc-hint">${HINT}</p>`}
    </form>
    <div class="cc-actions">
      ${locked
        ? html`<button type="button" class="btn cc-btn-line" data-action="edit" style="grid-column:1/-1">Change decision</button>`
        : html`<button type="button" class="btn cc-btn-line" data-action="changes">Request changes</button>
          <button type="button" class="btn cc-btn-approve" data-action="approve" disabled>Approve</button>`}
    </div>`)
  updateScore()
}

function picked() {
  return Object.fromEntries(current.criteria.map((c) => [c.key, body.querySelector(`input[name="${c.key}"]:checked`)]).filter(([, el]) => el).map(([k, el]) => [k, +el.value]))
}

function updateScore() {
  if (!editing || !current) return
  const p = picked()
  const n = Object.keys(p).length
  const total = $('#cc-total')
  if (total) total.textContent = n ? Object.values(p).reduce((a, b) => a + b, 0) : '–'
  const approve = body.querySelector('[data-action="approve"]')
  if (approve) approve.disabled = n < current.criteria.length
  if (n === current.criteria.length) setHint('')
}

function setHint(msg, error = false) {
  const h = $('#cc-hint')
  if (!h) return
  h.textContent = msg || HINT
  h.classList.toggle('is-error', error)
}

async function decide(status) {
  const note = $('#cc-note')
  const scores = picked()
  if (status === 'chg' && !note.value.trim()) {
    note.classList.add('is-invalid')
    setHint('Add a note so the intern knows what to fix.', true)
    note.focus()
    return
  }
  if (status === 'apv' && Object.keys(scores).length < current.criteria.length) return

  const before = { status: current.status, scores: current.scores, score: current.score, feedback: current.feedback, reviewedAt: current.reviewedAt, reviewerId: current.reviewerId }
  const buttons = $$('.cc-actions .btn', body)
  buttons.forEach((b) => { b.disabled = true })
  const label = buttons.find((b) => b.dataset.action === (status === 'apv' ? 'approve' : 'changes'))
  const original = label.textContent
  label.textContent = 'Saving…'
  try {
    const payload = { status, feedback: note.value.trim() }
    if (Object.keys(scores).length === current.criteria.length) payload.scores = scores
    const saved = await api.patch(`/submissions/${current.id}`, payload)
    drawer.hide()
    const meta = await refreshCounts()
    onChange(saved)
    const left = meta?.counts.rev ?? 0
    toast(`${status === 'apv' ? 'Approved' : 'Changes requested for'} ${saved.id}. ${left ? `${left} left in the queue.` : 'The queue is clear.'}`, {
      undo: async () => {
        try {
          const back = await api.patch(`/submissions/${saved.id}`, before)
          await refreshCounts()
          onChange(back)
          toast(`Undone. ${saved.id} is back to ${before.status === 'rev' ? 'in review' : 'its earlier decision'}.`)
        } catch (err) {
          toast(err.message, { error: true })
        }
      },
    })
  } catch (err) {
    toast(err.message, { error: true })
    buttons.forEach((b) => { b.disabled = false })
    label.textContent = original
    updateScore()
  }
}

// "Review next": the oldest submission still waiting.
export async function reviewNext(opts) {
  const list = await api.get('/submissions?status=rev&sort=wait&dir=desc&per=5')
  if (!list.items.length) { toast('Nothing is waiting for review.'); return }
  return openReview(list.items[0].id, opts)
}
