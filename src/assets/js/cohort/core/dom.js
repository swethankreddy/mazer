export const $ = (sel, root = document) => root.querySelector(sel)
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)]

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ESC[c])

// Raw HTML marker, for trusted fragments built by our own templates.
class Raw { constructor(s) { this.s = s } toString() { return this.s } }
export const raw = (s) => new Raw(s)

// Tagged template: interpolated values are escaped unless wrapped in raw() or an array of raw().
export function html(strings, ...values) {
  let out = strings[0]
  values.forEach((v, i) => {
    const part = Array.isArray(v) ? v.map((x) => (x instanceof Raw ? x.s : esc(x))).join('') : v instanceof Raw ? v.s : esc(v)
    out += part + strings[i + 1]
  })
  return raw(out)
}

// Containers that start with a first-paint skeleton carry data-sk (see partials/skeletons.html).
// The first real fill removes it and fades the content in once; later fills are instant.
export function setHTML(el, frag) {
  el.innerHTML = String(frag)
  if (el.hasAttribute('data-sk')) {
    el.removeAttribute('data-sk')
    // Safari (WebKit) leaves table rows unpainted after an opacity animation on <tbody>/<thead>
    // until something forces a repaint (e.g. hovering a row). So never animate table parts:
    // fade the block that wraps the table instead.
    const target = /^(TBODY|THEAD|TFOOT|TR|TABLE)$/.test(el.tagName) ? el.closest('.table-responsive') || el.closest('table').parentElement : el
    target.classList.add('cc-in')
    target.addEventListener('animationend', () => target.classList.remove('cc-in'), { once: true })
  }
}

// After a load finishes (or fails), clear any inline placeholder that nothing filled,
// so an error never leaves grey bars shimmering forever.
export function settle(root = document) {
  root.querySelectorAll('.cc-sk-text').forEach((el) => el.remove())
  // A block that never received data (its request failed): empty it rather than leave it pulsing.
  // The error message itself is shown by the page, next to the part that failed.
  root.querySelectorAll('[data-sk]').forEach((el) => { el.removeAttribute('data-sk'); el.innerHTML = '' })
}

export function debounce(fn, ms = 200) {
  let t
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms) }
}
