// App chrome: the top bar (find -> command palette, batch progress, notifications) and the
// sidebar footer (data source, theme, signed-in mentor). Every list comes from the API client
// (GET /search, /meta, /notifications, /me), so it works the same against the mock or a real
// backend. Markup: partials/topbar.html and layouts/sidebar.html.
import { api } from '../api/client.js'
import { getSettings } from '../api/settings.js'
import { $, $$, html, raw, setHTML, debounce } from '../core/dom.js'
import { when, plural } from '../core/format.js'
import { avatar } from '../core/spec.js'
import { statusBadge } from './status.js'
import { openReview, reviewNext } from './review.js'
import { openProfile } from './profile.js'
import { toast } from './toast.js'

const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)
const READ_KEY = 'cc:notes-read'

// ---------------------------------------------------------------- helpers
const readSet = () => { try { return new Set(JSON.parse(localStorage.getItem(READ_KEY) || '[]')) } catch { return new Set() } }
const saveRead = (set) => localStorage.setItem(READ_KEY, JSON.stringify([...set]))
const typing = (el) => el.closest('input, textarea, select, [contenteditable]')

// Pages listen for this and reload their lists after a review made from the bar.
const changed = () => document.dispatchEvent(new Event('cc:changed'))

// Open a result: use the drawer on this page when it has one, otherwise go to the page that does.
function openTarget(kind, id) {
  if (kind === 'intern') return $('#cc-profile') ? openProfile(id, { onChange: changed }) : (location.href = `interns.html?intern=${encodeURIComponent(id)}`)
  if (kind === 'submission') return $('#cc-review') ? openReview(id, { onChange: changed }) : (location.href = `submissions.html?review=${encodeURIComponent(id)}`)
  if (kind === 'task') location.href = `submissions.html?task=${encodeURIComponent(id)}`
}

// One renderer for search results, shared by the top-bar dropdown and the palette.
function resultItems(res) {
  const items = []
  for (const i of res.interns) items.push({ group: 'Interns', kind: 'intern', id: i.id, html: html`${avatar(i.name)}<span class="cc-opt-text"><b>${i.name}</b><small>${i.college}</small></span><span class="cc-opt-meta">${i.mentor}</span>` })
  for (const s of res.submissions) items.push({ group: 'Submissions', kind: 'submission', id: s.id, html: html`<span class="cc-opt-icon"><i class="bi bi-file-earmark-code"></i></span><span class="cc-opt-text"><b>${s.id} · ${s.intern}</b><small>${s.task}</small></span>${statusBadge(s.status)}` })
  for (const t of res.tasks) items.push({ group: 'Tasks', kind: 'task', id: t.id, html: html`<span class="cc-opt-icon"><i class="bi bi-list-check"></i></span><span class="cc-opt-text"><b>${t.id} ${t.title}</b><small>Week ${t.week}, ${t.skill}</small></span>` })
  return items
}

function renderOptions(list, items, prefix, active) {
  let group = ''
  setHTML(list, html`${items.map((it, n) => {
    const head = it.group !== group ? ((group = it.group), html`<div class="cc-opt-group" role="presentation">${it.group}</div>`) : ''
    return html`${head}<div class="cc-opt" role="option" id="${prefix}-${n}" data-n="${n}" aria-selected="${n === active}">${it.html}</div>`
  })}`)
}

// Arrow keys / Enter / Escape for a combobox input over a listbox.
function comboKeys(input, getItems, getActive, setActive, run, close) {
  input.addEventListener('keydown', (e) => {
    const items = getItems()
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!items.length) return
      e.preventDefault()
      const d = e.key === 'ArrowDown' ? 1 : -1
      setActive((getActive() + d + items.length) % items.length)
    } else if (e.key === 'Enter') {
      const it = items[getActive()]
      if (it) { e.preventDefault(); run(it) }
    } else if (e.key === 'Escape') {
      close(e)
    }
  })
}

// ---------------------------------------------------------------- data source (sidebar footer)
function renderSource() {
  const s = getSettings()
  const el = $('#cc-source')
  if (!el) return
  let label = 'Sample data', sub = `Mock API · ${s.latency} ms`, tone = 'ok'
  if (s.source === 'remote') {
    let host = s.baseURL
    try { host = new URL(s.baseURL).host } catch { /* keep raw */ }
    label = 'Live API'; sub = host || 'No address set'; tone = host ? 'ok' : 'warn'
  } else if (s.failRate > 0) {
    tone = 'warn'; sub = `${Math.round(s.failRate * 100)}% of requests fail`
  } else if (s.latency >= 800) {
    tone = 'warn'; sub = `Slow · ${s.latency} ms per request`
  }
  el.dataset.tone = tone
  el.setAttribute('aria-label', `Data source: ${label}, ${sub}. Open settings`)
  $('.cc-source-label', el).textContent = label
  $('.cc-source-sub', el).textContent = sub
}

// ---------------------------------------------------------------- batch progress (top bar)
async function renderWeek(ready) {
  const el = $('#cc-week')
  const meta = await ready
  if (!meta) { el.hidden = true; return }
  const { currentWeek: w, weeks, batch } = meta.cohort
  $('[data-week="label"]', el).textContent = `Week ${w} of ${weeks}`
  $('[data-week="batch"]', el).textContent = `${batch} batch`
  $('#cc-week-fill').style.transform = `scaleX(${Math.min(1, w / weeks)})`
  el.title = `${weeks - w} ${weeks - w === 1 ? 'week' : 'weeks'} left in the ${batch} batch`
}

// ---------------------------------------------------------------- command palette
function initPalette() {
  const modalEl = $('#cc-palette'), input = $('#cc-pq'), list = $('#cc-plist')
  const modal = window.bootstrap.Modal.getOrCreateInstance(modalEl)
  let items = [], active = 0, seq = 0
  const dark = () => document.documentElement.getAttribute('data-bs-theme') === 'dark'

  const icon = (name) => html`<span class="cc-opt-icon"><i class="bi bi-${name}"></i></span>`
  const cmd = (group, label, ico, run, hint = '', keys = '') =>
    ({ group, label, kind: 'command', run, html: html`${icon(ico)}<span class="cc-opt-text"><b>${label}</b>${hint ? html`<small>${hint}</small>` : ''}</span>${keys ? html`<span class="cc-opt-keys">${raw(keys)}</span>` : ''}` })
  const go = (url) => () => { location.href = url }
  const k = (s) => `<kbd class="cc-key">${s}</kbd>`

  const commands = () => [
    cmd('Actions', 'Review next submission', 'play-circle', () => reviewNext({ onChange: changed }), 'Oldest waiting first', k('N')),
    cmd('Actions', 'Add intern', 'person-plus', () => ($('#add-intern') ? $('#add-intern').click() : go('interns.html?add=1')())),
    cmd('Actions', 'Export submissions as CSV', 'download', () => ($('#export') ? $('#export').click() : go('submissions.html?export=1')()), 'Current filters on the Submissions page'),
    cmd('Actions', dark() ? 'Switch to light theme' : 'Switch to dark theme', dark() ? 'sun' : 'moon', () => setTheme(dark() ? 'light' : 'dark')),
    cmd('Actions', 'Keyboard shortcuts', 'keyboard', () => showKeys(), '', k('?')),
    cmd('Go to', 'Overview', 'grid-1x2', go('index.html')),
    cmd('Go to', 'Submissions', 'inboxes', go('submissions.html')),
    cmd('Go to', 'Waiting for review', 'hourglass-split', go('submissions.html?status=rev')),
    cmd('Go to', 'Overdue', 'exclamation-circle', go('submissions.html?status=due')),
    cmd('Go to', 'Interns', 'people', go('interns.html')),
    cmd('Go to', 'My interns', 'person-badge', go('interns.html?mentor=M1')),
    cmd('Go to', 'Tasks', 'list-check', go('tasks.html')),
    cmd('Go to', 'Settings', 'sliders2', go('settings.html')),
  ]

  const setActive = (n) => {
    active = n
    $$('.cc-opt', list).forEach((o) => o.setAttribute('aria-selected', String(+o.dataset.n === n)))
    const el = $(`#cc-p-${n}`)
    input.setAttribute('aria-activedescendant', el ? el.id : '')
    el?.scrollIntoView({ block: 'nearest' })
  }
  const show = (list_) => { items = list_; renderOptions(list, items, 'cc-p', 0); setActive(0) }

  const update = debounce(async () => {
    const q = input.value.trim().toLowerCase()
    const mine = ++seq
    const matched = commands().filter((c) => !q || c.label.toLowerCase().includes(q) || c.group.toLowerCase().startsWith(q))
    if (!q) return show(matched)
    show(matched)
    try {
      const res = await api.get(`/search?q=${encodeURIComponent(q)}`)
      if (mine !== seq) return
      const found = resultItems(res)
      if (!matched.length && !found.length) { items = []; setHTML(list, html`<div class="cc-opt-empty"><strong>Nothing matches “${input.value.trim()}”</strong>Try a name, an ID like T4-031, or a command such as “add”.</div>`); return }
      show([...found, ...matched])
    } catch { /* keep the commands; search errors show in the top-bar search */ }
  }, 100)

  const run = (it) => {
    modal.hide()
    if (it.kind === 'command') setTimeout(it.run, 0)
    else openTarget(it.kind, it.id)
  }

  input.addEventListener('input', update)
  comboKeys(input, () => items, () => active, setActive, run, () => modal.hide())
  list.addEventListener('click', (e) => { const o = e.target.closest('.cc-opt'); if (o) run(items[+o.dataset.n]) })
  list.addEventListener('mousemove', (e) => { const o = e.target.closest('.cc-opt'); if (o && +o.dataset.n !== active) setActive(+o.dataset.n) })
  modalEl.addEventListener('show.bs.modal', () => { input.value = ''; show(commands()) })
  modalEl.addEventListener('shown.bs.modal', () => input.focus())

  return { open: (q = '') => { modal.show(); if (q) { input.value = q; update() } } }
}

// ---------------------------------------------------------------- notifications
const NOTE_ICON = { submitted: ['inbox', 'rev'], overdue: ['exclamation-circle', 'due'], approved: ['check2-circle', 'apv'], changes: ['arrow-repeat', 'chg'] }

function initNotes() {
  const list = $('#cc-note-list'), badge = $('#cc-bell-n'), readAll = $('#cc-read-all'), bell = $('#cc-bell')
  let items = [], read = readSet(), filter = 'all'

  const paint = () => {
    const unread = items.filter((n) => !read.has(n.id)).length
    badge.hidden = !unread
    badge.textContent = unread > 9 ? '9+' : String(unread)
    bell.setAttribute('aria-label', unread ? `Notifications, ${plural(unread, 'unread')}` : 'Notifications')
    readAll.disabled = !unread
    const shown = filter === 'unread' ? items.filter((n) => !read.has(n.id)) : items
    if (!shown.length) {
      setHTML(list, html`<li class="cc-note-empty"><i class="bi bi-check2-all" aria-hidden="true"></i><strong>${filter === 'unread' ? "You're all caught up" : 'No notifications yet'}</strong>New hand-ins and overdue tasks will show up here.</li>`)
      return
    }
    setHTML(list, html`${shown.map((n) => {
      const [ico, tone] = NOTE_ICON[n.kind] || ['bell', 'rev']
      return html`<li><a class="cc-note-item ${read.has(n.id) ? '' : 'is-unread'}" href="${n.href}" data-id="${n.id}">
        <span class="cc-note-icon is-${tone}" aria-hidden="true"><i class="bi bi-${ico}"></i></span>
        <span class="cc-note-text"><b>${n.title}</b><small>${n.body}</small><time datetime="${n.at}">${when(n.at)}</time></span>
        ${read.has(n.id) ? '' : html`<span class="cc-note-dot" aria-label="Unread"></span>`}
      </a></li>`
    })}`)
  }

  const load = async () => {
    try {
      items = (await api.get('/notifications')).items
      paint()
    } catch (err) {
      setHTML(list, html`<li class="cc-note-empty is-error"><strong>Couldn't load notifications</strong>${err.message}<br><button type="button" class="btn btn-sm cc-btn-line mt-2" data-retry>Try again</button></li>`)
    }
  }

  readAll.addEventListener('click', () => { items.forEach((n) => read.add(n.id)); saveRead(read); paint() })
  $$('input[name="cc-nf"]').forEach((r) => r.addEventListener('change', () => { filter = r.value; paint() }))
  list.addEventListener('click', (e) => {
    if (e.target.closest('[data-retry]')) return load()
    const a = e.target.closest('.cc-note-item[data-id]')
    if (!a) return
    read.add(a.dataset.id); saveRead(read)
    const m = a.getAttribute('href').match(/review=([^&]+)|intern=([^&]+)/)
    if (m && (m[1] ? $('#cc-review') : $('#cc-profile'))) {
      e.preventDefault()
      window.bootstrap.Dropdown.getOrCreateInstance(bell).hide()
      paint()
      openTarget(m[1] ? 'submission' : 'intern', decodeURIComponent(m[1] || m[2]))
    }
  })
  load()
  return { reload: load }
}

// ---------------------------------------------------------------- theme + account (sidebar footer)
function setTheme(theme) {
  // Drive Mazer's own checkbox: dark.js listens to it, saves the choice and sets data-bs-theme.
  const t = $('#toggle-dark')
  if (t) { t.checked = theme === 'dark'; t.dispatchEvent(new Event('input', { bubbles: true })) }
  else document.documentElement.setAttribute('data-bs-theme', theme)
}

function initTheme() {
  const buttons = $$('.cc-mode button')
  const sync = () => {
    const now = document.documentElement.getAttribute('data-bs-theme') === 'dark' ? 'dark' : 'light'
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.theme === now)))
  }
  sync()
  new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ['data-bs-theme'] })
  buttons.forEach((b) => b.addEventListener('click', () => setTheme(b.dataset.theme)))
}

async function initMe() {
  if (!$('#cc-user')) return
  try {
    const me = await api.get('/me')
    for (const el of $$('.cc-account .cc-av')) el.outerHTML = String(avatar(me.name, el.classList.contains('is-lg') ? 'is-lg' : ''))
    $('#cc-user-name').textContent = me.name
    $('#cc-user-role').textContent = `${me.role} · ${me.waiting} to review`
    $$('[data-me]').forEach((el) => { el.textContent = me[el.dataset.me] })
    $('#cc-my-interns').href = `interns.html?mentor=${me.id}`
    $('#cc-my-queue').href = `submissions.html?mentor=${me.id}&status=rev`
  } catch { /* the static name in the markup stays */ }
}

// ---------------------------------------------------------------- shortcuts + start
let keysModal
function showKeys() { keysModal ??= window.bootstrap.Modal.getOrCreateInstance($('#cc-keys')); keysModal.show() }

export function initTopbar(ready) {
  if (!$('#cc-top')) return
  // Show ⌘ on Apple keyboards, Ctrl elsewhere.
  $$('[data-mod]').forEach((el) => { el.textContent = el.textContent.replace('Ctrl', isMac ? '⌘' : 'Ctrl') })

  renderSource()
  window.addEventListener('storage', (e) => { if (e.key === 'cc:settings') renderSource() })
  document.addEventListener('cc:settings', renderSource)
  renderWeek(ready)
  const palette = initPalette()
  const notes = initNotes()
  initTheme()
  initMe()

  $('#cc-find').addEventListener('click', () => palette.open())
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-cc-action]')?.dataset.ccAction
    if (a === 'shortcuts') showKeys()
    if (a === 'signout') toast('Signing in is not part of this demo, so there is nothing to sign out of.')
  })
  document.addEventListener('cc:changed', () => notes.reload())

  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (!$('#cc-palette').classList.contains('show')) palette.open(); return }
    if (document.querySelector('.modal.show, .offcanvas.show') || typing(e.target) || e.metaKey || e.ctrlKey || e.altKey) return
    if (e.key === '/') { e.preventDefault(); palette.open() }
    else if (e.key === '?') { e.preventDefault(); showKeys() }
  })
}
