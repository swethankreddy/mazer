import { html, raw } from '../core/dom.js'

// Same shapes as the first-paint skeleton in partials/skeletons.html, for reloads
// (filters, sorting, paging). cols is the ui.json column list, so cells line up.
const cls = (c) => [c.align === 'num' ? 'num' : '', c.hideBelow === 'lg' ? 'cc-hide-lg' : '', c.mobile === 'hide' ? 'cc-m-hide' : c.mobile ? `cc-m-${c.mobile}` : ''].filter(Boolean).join(' ')

function skCell(c, i) {
  const w = [14, 10, 16, 12, 9, 13][i % 6] // in ch, like real text (a % of an auto-width column collapses)
  if (c.cell === 'person') return raw(`<span class="cc-person"><i class="cc-sk cc-sk-av"></i><span><b><i class="cc-sk" style="width:${96 + ((i * 17) % 40)}px"></i></b><small><i class="cc-sk is-sm" style="width:${56 + ((i * 13) % 30)}px"></i></small></span></span>`)
  if (c.cell === 'title') return raw(`<span class="cc-person"><span><b><i class="cc-sk" style="width:${120 + ((i * 23) % 50)}px"></i></b><small><i class="cc-sk is-sm" style="width:44px"></i></small></span></span>`)
  if (c.cell === 'status') return raw('<i class="cc-sk cc-sk-pill"></i>')
  if (c.cell === 'berths') return raw(`<span class="cc-sk-berths">${'<i class="cc-sk"></i>'.repeat(6)}</span>`)
  if (c.align === 'num') return raw('<i class="cc-sk" style="width:28px"></i>')
  return raw(`<i class="cc-sk" style="width:${w}ch"></i>`)
}

export const skeletonRows = (rows, cols) =>
  html`${[...Array(rows)].map((_, r) => html`<tr class="cc-sk-row" aria-hidden="true">${cols.map((c, i) => html`<td class="${cls(c)}">${skCell(c, i + r)}</td>`)}</tr>`)}`

export const emptyRow = (cols, title, actionLabel) =>
  html`<tr class="cc-state-row"><td colspan="${cols}" class="cc-state"><strong>${title}</strong>${actionLabel ? html`<button type="button" class="btn btn-sm cc-btn-line" data-action="clear">${actionLabel}</button>` : ''}</td></tr>`

export const errorRow = (cols, message) =>
  html`<tr class="cc-state-row"><td colspan="${cols}" class="cc-state is-error"><strong>Couldn't load this list</strong>${message}<br><button type="button" class="btn btn-sm cc-btn-line" data-action="retry">Try again</button></td></tr>`

export const errorBlock = (message) =>
  html`<div class="cc-state is-error"><strong>Couldn't load this</strong>${message}<br><button type="button" class="btn btn-sm cc-btn-line" data-action="retry">Try again</button></div>`
