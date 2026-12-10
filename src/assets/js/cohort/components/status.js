import { html } from '../core/dom.js'

export const STATUS = {
  rev: { word: 'In review', icon: 'hourglass-split' },
  chg: { word: 'Changes requested', icon: 'arrow-repeat' },
  due: { word: 'Overdue', icon: 'exclamation-circle' },
  apv: { word: 'Approved', icon: 'check2-circle' },
  open: { word: 'Not due yet', icon: 'circle' },
}

// Pill with icon + word: status is never carried by colour alone.
export const statusBadge = (key) => {
  const s = STATUS[key] || STATUS.open
  return html`<span class="cc-st cc-st-${key in STATUS ? key : 'open'}"><i class="bi bi-${s.icon}" aria-hidden="true"></i>${s.word}</span>`
}

// One rounded cell per task; the label reads each task's state aloud.
export const berths = (progress) => html`<span class="cc-berths" role="img" aria-label="${progress.map((p) => `${p.taskId} ${STATUS[p.status].word}`).join(', ')}">${progress.map((p) => html`<span class="${p.status}" title="${p.taskId}: ${STATUS[p.status].word}">${p.taskId.slice(1)}</span>`)}</span>`
