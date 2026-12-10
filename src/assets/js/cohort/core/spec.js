// Spec renderer: turns the JSON screen specs in assets/static/data/ui.json into markup.
// Same idea as KeshavSoft's json-to-dom: describe the UI in JSON, render it in one place.
// Every value still goes through html``, so data can't inject markup.
import { html, raw } from './dom.js'
import { when, shortDate, waitShort } from './format.js'
import { statusBadge, berths } from '../components/status.js'

const SPEC_URL = new URL('assets/static/data/ui.json', document.baseURI).href
let cached
export const loadSpec = () => (cached ||= fetch(SPEC_URL).then((r) => {
  if (!r.ok) throw new Error(`Couldn't load ui.json (${r.status}).`)
  return r.json()
}))

// "intern.name" -> row.intern.name
export const get = (obj, path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj)
// "Week {week}, {skill}" -> "Week 4, Customise a template"
export const fill = (tpl, obj) => String(tpl).replace(/\{([\w.]+)\}/g, (_, p) => get(obj, p) ?? '')

// Initials avatar with a stable tint per person (identity colour, not status).
export function avatar(name, size = '') {
  const parts = String(name).trim().split(/\s+/)
  const initials = (parts[0][0] + (parts[1]?.[0] || '')).toUpperCase()
  let h = 0
  for (const c of String(name)) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return html`<span class="cc-av cc-av-${h % 6} ${size}" aria-hidden="true">${initials}</span>`
}

const empty = '–'
const CELLS = {
  person: (row, c) => html`<span class="cc-person">${avatar(get(row, c.name))}<span><b>${get(row, c.name)}</b>${c.sub ? html`<small>${fill(c.sub, row)}</small>` : ''}</span></span>`,
  title: (row, c) => html`<span class="cc-person"><span><b>${c.prefix ? html`<span class="id me-2">${get(row, c.prefix)}</span>` : ''}${get(row, c.name)}</b>${c.sub ? html`<small>${fill(c.sub, row)}</small>` : ''}</span></span>`,
  text: (row, c) => html`<span class="muted">${get(row, c.field) ?? empty}</span>`,
  when: (row, c) => html`<span class="muted">${when(get(row, c.field))}</span>`,
  date: (row, c) => html`<span class="muted">${shortDate(get(row, c.field))}${c.openFlag && get(row, c.openFlag) ? ', open' : ''}</span>`,
  number: (row, c) => { const v = get(row, c.field); return html`<span class="${c.tone && v ? c.tone : ''}">${v || v === 0 && c.tone !== 'late' ? v : empty}</span>` },
  percent: (row, c) => { const v = get(row, c.field); return html`${v == null ? empty : `${v}%`}` },
  fraction: (row, c) => html`${get(row, c.field)} / ${get(row, c.of)}`,
  status: (row, c) => statusBadge(get(row, c.field)),
  berths: (row, c) => berths(get(row, c.field)),
  // Submission-specific: time with the reviewer is red after 3 days; time with the intern is muted.
  wait: (row) => {
    if (row.status === 'apv') return html`<span class="muted">${empty}</span>`
    const late = (row.status === 'rev' || row.status === 'due') && row.waitH >= 72
    return html`<span class="${late ? 'late' : row.status === 'chg' ? 'muted' : ''}">${waitShort(row.waitH)}</span>`
  },
}

const cls = (c) => [c.align === 'num' ? 'num' : '', c.hideBelow === 'lg' ? 'cc-hide-lg' : '', c.mobile === 'hide' ? 'cc-m-hide' : c.mobile ? `cc-m-${c.mobile}` : ''].filter(Boolean).join(' ')

export function renderHead(cols, sort) {
  return html`<tr>${cols.map((c) => {
    if (!c.sortable) return html`<th scope="col" class="${cls(c)}">${c.label}</th>`
    const on = sort && sort.key === c.key
    const icon = on ? (sort.dir === 'asc' ? 'bi-arrow-up' : 'bi-arrow-down') : 'bi-arrow-down-up'
    return html`<th scope="col" class="${cls(c)}" data-sort="${c.key}" ${on ? raw(`aria-sort="${sort.dir === 'asc' ? 'ascending' : 'descending'}"`) : ''}><button type="button" class="cc-sort">${c.label}<i class="bi ${icon}" aria-hidden="true"></i></button></th>`
  })}</tr>`
}

export function renderRows(cols, rows, { idKey = 'id' } = {}) {
  return html`${rows.map((row, i) => html`<tr data-id="${get(row, idKey)}" tabindex="${i === 0 ? 0 : -1}" aria-selected="false">${cols.map((c) => html`<td class="${cls(c)}">${(CELLS[c.cell] || CELLS.text)(row, c)}</td>`)}</tr>`)}`
}

export function renderStats(stats, data) {
  return html`${stats.map((s) => {
    const v = get(data, s.value)
    return html`<a class="cc-stat ${s.tone === 'due' ? 'is-due' : ''}" href="${s.href}">
      <span class="cc-stat-label">${s.label}</span>
      <strong>${v ?? empty}${s.suffix ? html`<small> ${s.suffix}</small>` : ''}</strong>
      <span class="cc-stat-icon is-${s.tone}" aria-hidden="true"><i class="bi bi-${s.icon}"></i></span>
      ${s.note ? html`<span class="cc-stat-note">${fill(s.note, data)}</span>` : ''}
    </a>`
  })}`
}
