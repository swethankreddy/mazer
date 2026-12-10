// Page state lives in the URL, so a filtered view can be shared or reloaded.
export function readParams(defaults) {
  const q = new URLSearchParams(location.search)
  const out = { ...defaults }
  for (const k of Object.keys(defaults)) if (q.has(k)) out[k] = typeof defaults[k] === 'number' ? Number(q.get(k)) || defaults[k] : q.get(k)
  return out
}

export function writeParams(state, defaults) {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(state)) if (v !== '' && v != null && v !== defaults[k]) q.set(k, v)
  const next = `${location.pathname}${q.toString() ? '?' + q : ''}`
  if (next !== location.pathname + location.search) history.replaceState(null, '', next)
}

export function toQuery(state) {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(state)) if (v !== '' && v != null) q.set(k, v)
  return q.toString()
}
