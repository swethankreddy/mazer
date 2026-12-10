import { html } from '../core/dom.js'

export const STATUS = {
  rev: { code: 'REV', word: 'In review', icon: 'hourglass-split' },
  chg: { code: 'CHG', word: 'Changes requested', icon: 'arrow-repeat' },
  due: { code: 'DUE', word: 'Overdue', icon: 'exclamation-circle' },
  apv: { code: 'APV', word: 'Approved', icon: 'check2' },
  open: { code: 'OPEN', word: 'Not due yet', icon: 'dash' },
}

// Icon + code + word: status is never carried by colour alone.
export const statusBadge = (key) => {
  const s = STATUS[key] || STATUS.open
  return html`<span class="cc-st cc-st-${key}"><b><i class="bi bi-${s.icon}" aria-hidden="true"></i>${s.code}</b>${s.word}</span>`
}

// One small cell per task, like berths on a chart.
export const berths = (progress) => html`<span class="cc-berths" role="img" aria-label="${progress.map((p) => `${p.taskId} ${STATUS[p.status].word}`).join(', ')}">${progress.map((p) => html`<span class="${p.status}" title="${p.taskId}: ${STATUS[p.status].word}">${p.taskId.slice(1)}</span>`)}</span>`
