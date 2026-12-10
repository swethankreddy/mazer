// Times are shown relative to the cohort's "as of" moment from the data,
// so the sample always reads the same way whenever it is opened.
const TZ = 'Asia/Kolkata'
let asOf = new Date()
export const setAsOf = (iso) => { asOf = new Date(iso) }

const dayKey = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d)
const time = (d) => new Intl.DateTimeFormat('en-IN', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(d)
const weekday = (d) => new Intl.DateTimeFormat('en-IN', { timeZone: TZ, weekday: 'short' }).format(d)
const dayMonth = (d) => new Intl.DateTimeFormat('en-IN', { timeZone: TZ, day: 'numeric', month: 'short' }).format(d)

export function when(iso) {
  if (!iso) return 'Not yet'
  const d = new Date(iso)
  const days = Math.round((new Date(dayKey(asOf)) - new Date(dayKey(d))) / 864e5)
  if (days === 0) return `Today ${time(d)}`
  if (days === 1) return `Yesterday ${time(d)}`
  if (days > 1 && days < 7) return `${weekday(d)} ${time(d)}`
  return dayMonth(d)
}

export const shortDate = (iso) => (iso ? dayMonth(new Date(iso)) : '')
export const waitShort = (h) => (h < 24 ? `${h}h` : `${Math.round(h / 24)}d`)
export function waitLong(h) {
  if (h < 24) return `${h} hour${h === 1 ? '' : 's'}`
  const d = Math.round(h / 24)
  return `${d} day${d === 1 ? '' : 's'}`
}
export const plural = (n, word, many = word + 's') => `${n} ${n === 1 ? word : many}`
