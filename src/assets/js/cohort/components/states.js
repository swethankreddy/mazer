import { html } from '../core/dom.js'

export const skeletonRows = (rows, cols) =>
  html`${[...Array(rows)].map(() => html`<tr aria-hidden="true">${[...Array(cols)].map((_, i) => html`<td><span class="cc-sk" style="width:${[40, 70, 60, 55, 30, 50][i % 6]}%"></span></td>`)}</tr>`)}`

export const emptyRow = (cols, title, actionLabel) =>
  html`<tr class="cc-state-row"><td colspan="${cols}" class="cc-state"><strong>${title}</strong>${actionLabel ? html`<button type="button" class="btn btn-sm cc-btn-line" data-action="clear">${actionLabel}</button>` : ''}</td></tr>`

export const errorRow = (cols, message) =>
  html`<tr class="cc-state-row"><td colspan="${cols}" class="cc-state is-error"><strong>Couldn't load this list</strong>${message}<br><button type="button" class="btn btn-sm cc-btn-line" data-action="retry">Try again</button></td></tr>`

export const errorBlock = (message) =>
  html`<div class="cc-state is-error"><strong>Couldn't load this</strong>${message}<br><button type="button" class="btn btn-sm cc-btn-line" data-action="retry">Try again</button></div>`
