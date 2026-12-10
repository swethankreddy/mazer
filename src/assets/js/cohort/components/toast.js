import { $, html, setHTML } from '../core/dom.js'

// Short confirmation with an optional Undo. Errors stay until dismissed.
export function toast(message, { undo, error = false, ms = 6000 } = {}) {
  const stack = $('#cc-toasts')
  if (!stack) return
  const el = document.createElement('div')
  el.className = `cc-note${error ? ' is-error' : ''}`
  el.setAttribute('role', error ? 'alert' : 'status')
  setHTML(el, html`<span>${message}</span>${undo ? html`<button type="button">Undo</button>` : error ? html`<button type="button">Dismiss</button>` : ''}`)
  const close = () => { el.classList.add('is-out'); setTimeout(() => el.remove(), 160) }
  el.querySelector('button')?.addEventListener('click', async () => { close(); if (undo) await undo() })
  stack.append(el)
  if (!error) setTimeout(close, ms)
}
