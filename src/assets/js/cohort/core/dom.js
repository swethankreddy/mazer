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

export const setHTML = (el, frag) => { el.innerHTML = String(frag) }

export function debounce(fn, ms = 200) {
  let t
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms) }
}
