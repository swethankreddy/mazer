// Mock REST API over data.json.
// Routes (all JSON):
//   GET   /overview
//   GET   /submissions?q=&status=&task=&mentor=&sort=&dir=&page=&per=
//   GET   /submissions/:id
//   PATCH /submissions/:id      { status, scores, feedback } | any subset (used by Undo)
//   GET   /interns?q=&mentor=&sort=&dir=
//   GET   /interns/:id
//   POST  /interns             { name, mentorId, college, branch, year, passOut } -> 201-style intern | 400/409
//   GET   /tasks
//   GET   /meta
//   GET   /search?q=           { interns, submissions, tasks } (5 each), for the top bar and command palette
//   GET   /notifications       { items: [{ id, kind, title, body, at, href }] }, newest first
//   GET   /me                  the signed-in mentor and their workload
// Reviews you make are stored in localStorage ("cc:patches") and interns you add
// in "cc:interns", both layered on top of the file, which is never modified.

const DATA_URL = new URL('assets/static/data/data.json', document.baseURI).href
const PATCH_KEY = 'cc:patches'
const ADDED_KEY = 'cc:interns'
const H = 3600e3
const DAY = 24 * H
const TZ = 'Asia/Kolkata'

let base = null

async function load() {
  if (!base) {
    const res = await fetch(DATA_URL)
    if (!res.ok) throw new Error(`Couldn't load data.json (${res.status}).`)
    base = await res.json()
  }
  return base
}

const readPatches = () => { try { return JSON.parse(localStorage.getItem(PATCH_KEY) || '{}') } catch { return {} } }
const writePatches = (p) => localStorage.setItem(PATCH_KEY, JSON.stringify(p))
const readAdded = () => { try { return JSON.parse(localStorage.getItem(ADDED_KEY) || '[]') } catch { return [] } }
const writeAdded = (list) => localStorage.setItem(ADDED_KEY, JSON.stringify(list))
export const resetData = () => { localStorage.removeItem(PATCH_KEY); localStorage.removeItem(ADDED_KEY) }
export const patchCount = () => Object.keys(readPatches()).length
export const addedCount = () => readAdded().length

// The file plus anything added in this browser, so every route sees one data set.
const withAdded = (d) => ({ ...d, interns: [...d.interns, ...readAdded()] })

// ---- Tables ----------------------------------------------------------------
// Each top-level array in data.json is a table, read with the same verbs as
// KeshavSoft's file-based JSON store (@keshavsoft/kschema): get, findByPk, filterByColumns.
export function table(d, name) {
  const rows = d[name] || []
  return {
    get: () => rows,
    findByPk: (id) => rows.find((r) => r.id === id),
    filterByColumns: (cols) => rows.filter((r) => Object.entries(cols).every(([k, v]) => v === '' || v == null || r[k] === v)),
  }
}

// ---- Derived model -------------------------------------------------------
function model(d) {
  const asOf = new Date(d.cohort.asOf)
  const patches = readPatches()
  const interns = table(d, 'interns'), tasks = table(d, 'tasks'), mentors = table(d, 'mentors')
  const internById = { get: interns.findByPk }
  const taskById = { get: tasks.findByPk }
  const mentorById = { get: mentors.findByPk }

  const subs = d.submissions.map((raw) => {
    const s = { ...raw, ...(patches[raw.id] || {}) }
    const intern = internById.get(s.internId)
    const task = taskById.get(s.taskId)
    const deadline = new Date(task.deadline)
    let waitH = 0
    if (s.status === 'rev') waitH = (asOf - new Date(s.submittedAt)) / H
    if (s.status === 'due') waitH = (asOf - deadline) / H
    if (s.status === 'chg') waitH = (asOf - new Date(s.reviewedAt || asOf)) / H
    const lateDays = s.status === 'due'
      ? Math.max(1, Math.round((asOf - deadline) / DAY))
      : s.submittedAt && new Date(s.submittedAt) > deadline ? Math.ceil((new Date(s.submittedAt) - deadline) / DAY) : 0
    return {
      ...s,
      waitH: Math.max(0, Math.round(waitH)),
      lateDays,
      intern: { id: intern.id, name: intern.name, mentorId: intern.mentorId },
      task: { id: task.id, title: task.title },
      mentor: mentorById.get(intern.mentorId)?.name,
    }
  })
  return { d, asOf, subs, internById, taskById, mentorById }
}

const dayKey = (date) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(date) // YYYY-MM-DD
function weekStart(asOf) {
  const local = new Date(dayKey(asOf) + 'T00:00:00+05:30')
  const dow = (new Date(local.getTime() + 5.5 * H).getUTCDay() + 6) % 7 // Monday = 0
  return new Date(local - dow * DAY)
}
const avg = (xs) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null)
const statusRank = { due: 0, rev: 1, chg: 2, apv: 3 }

function sortBy(list, key, dir) {
  const mult = dir === 'asc' ? 1 : -1
  const val = {
    id: (s) => s.id,
    intern: (s) => s.intern.name,
    task: (s) => s.task.id,
    submitted: (s) => (s.submittedAt ? +new Date(s.submittedAt) : 0),
    wait: (s) => s.waitH,
    score: (s) => (s.score ?? -1),
    status: (s) => statusRank[s.status],
  }[key] || ((s) => s.waitH)
  return [...list].sort((a, b) => {
    const x = val(a), y = val(b)
    return (typeof x === 'string' ? x.localeCompare(y) : x - y) * mult || a.id.localeCompare(b.id)
  })
}

// ---- Routes --------------------------------------------------------------
function overview(m) {
  const { d, asOf, subs } = m
  const wk = weekStart(asOf)
  const waiting = sortBy(subs.filter((s) => s.status === 'rev'), 'wait', 'desc')
  const overdue = sortBy(subs.filter((s) => s.status === 'due'), 'wait', 'desc')
  const days = [...Array(7)].map((_, i) => {
    const date = new Date(asOf - (6 - i) * DAY)
    return { date: dayKey(date), label: new Intl.DateTimeFormat('en-IN', { weekday: 'short', timeZone: TZ }).format(date), n: 0 }
  })
  for (const s of subs) {
    if (!s.submittedAt) continue
    const k = dayKey(new Date(s.submittedAt))
    const day = days.find((x) => x.date === k)
    if (day) day.n++
  }
  const counts = countStatuses(subs)
  return {
    cohort: { ...d.cohort, interns: d.interns.length, mentors: d.mentors.length },
    totals: {
      waiting: waiting.length,
      approvedThisWeek: subs.filter((s) => s.status === 'apv' && new Date(s.reviewedAt) >= wk).length,
      avgScore: avg(subs.filter((s) => s.score != null).map((s) => s.score)),
      overdue: overdue.length,
    },
    counts,
    oldestWaiting: waiting[0] || null,
    atRisk: overdue.slice(0, 5),
    daily: days,
  }
}

function countStatuses(list) {
  const c = { all: list.length, rev: 0, chg: 0, due: 0, apv: 0 }
  for (const s of list) c[s.status]++
  return c
}

function listSubmissions(m, q) {
  const text = (q.get('q') || '').trim().toLowerCase()
  const task = q.get('task') || ''
  const mentor = q.get('mentor') || ''
  let list = m.subs.filter((s) =>
    (!text || s.id.toLowerCase().includes(text) || s.intern.name.toLowerCase().includes(text)) &&
    (!task || s.taskId === task) &&
    (!mentor || s.intern.mentorId === mentor))
  const counts = countStatuses(list)
  const status = q.get('status') || 'all'
  if (status !== 'all') list = list.filter((s) => s.status === status)
  list = sortBy(list, q.get('sort') || 'wait', q.get('dir') || 'desc')
  const per = Math.min(100, Math.max(5, +q.get('per') || 20))
  const pages = Math.max(1, Math.ceil(list.length / per))
  const page = Math.min(pages, Math.max(1, +q.get('page') || 1))
  return { items: list.slice((page - 1) * per, page * per), total: list.length, page, pages, per, counts }
}

function internSummary(m, intern) {
  const mine = m.subs.filter((s) => s.internId === intern.id)
  const byTask = Object.fromEntries(m.d.tasks.map((t) => [t.id, mine.find((s) => s.taskId === t.id) || null]))
  const progress = m.d.tasks.map((t) => {
    const s = byTask[t.id]
    return { taskId: t.id, status: s ? s.status : 'open', id: s?.id || null, score: s?.score ?? null }
  })
  const last = mine.filter((s) => s.submittedAt).map((s) => +new Date(s.submittedAt))
  return {
    ...intern,
    mentor: m.mentorById.get(intern.mentorId)?.name,
    progress,
    approved: mine.filter((s) => s.status === 'apv').length,
    overdue: mine.filter((s) => s.status === 'due').length,
    avgScore: avg(mine.filter((s) => s.score != null).map((s) => s.score)),
    lastSubmittedAt: last.length ? new Date(Math.max(...last)).toISOString() : null,
  }
}

function listInterns(m, q) {
  const text = (q.get('q') || '').trim().toLowerCase()
  let items = table(m.d, 'interns').filterByColumns({ mentorId: q.get('mentor') || '', college: q.get('college') || '' })
    .filter((i) => !text || i.name.toLowerCase().includes(text))
    .map((i) => internSummary(m, i))
  const key = q.get('sort') || 'name'
  const dir = q.get('dir') === 'desc' ? -1 : 1
  const val = { name: (i) => i.name, approved: (i) => i.approved, score: (i) => i.avgScore ?? -1, overdue: (i) => i.overdue, mentor: (i) => i.mentor }[key] || ((i) => i.name)
  items.sort((a, b) => { const x = val(a), y = val(b); return (typeof x === 'string' ? x.localeCompare(y) : x - y) * dir || a.name.localeCompare(b.name) })
  return { items, total: items.length }
}

function listTasks(m) {
  const n = m.d.interns.length
  return {
    items: m.d.tasks.map((t) => {
      const mine = m.subs.filter((s) => s.taskId === t.id)
      const c = countStatuses(mine)
      const reviewed = c.apv + c.chg
      return {
        ...t,
        open: new Date(t.deadline) > m.asOf,
        interns: n,
        submitted: mine.filter((s) => s.submittedAt).length,
        counts: c,
        passRate: reviewed ? Math.round((c.apv / reviewed) * 100) : null,
        avgScore: avg(mine.filter((s) => s.score != null).map((s) => s.score)),
      }
    }),
  }
}

const EDITABLE = ['status', 'scores', 'score', 'feedback', 'reviewedAt', 'reviewerId']

function patchSubmission(m, id, body) {
  const raw = m.d.submissions.find((s) => s.id === id)
  if (!raw) throw notFound(`Submission ${id}`)
  if (body.status && !['apv', 'chg', 'rev', 'due'].includes(body.status)) throw new Error(`Unknown status "${body.status}".`)
  const patches = readPatches()
  const next = { ...(patches[id] || {}) }
  for (const k of EDITABLE) if (k in body) next[k] = body[k]
  if (body.scores && !('score' in body)) next.score = Object.values(body.scores).reduce((a, b) => a + b, 0)
  if ((body.status === 'apv' || body.status === 'chg') && !('reviewedAt' in body)) {
    next.reviewedAt = new Date(+m.asOf + 60e3).toISOString()
    next.reviewerId = 'M1'
  }
  patches[id] = next
  writePatches(patches)
  return model(m.d).subs.find((s) => s.id === id)
}

const BRANCHES = ['CSE', 'ECE', 'EEE', 'IT', 'MECH', 'CIVIL', 'AI&DS']
const YEARS = ['1st year', '2nd year', '3rd year', '4th year']

// Same checks the form runs, repeated here because a server must never trust the client.
function createIntern(d, body) {
  const clean = (v) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '')
  const intern = {
    name: clean(body.name),
    mentorId: clean(body.mentorId),
    year: clean(body.year),
    branch: clean(body.branch),
    college: clean(body.college),
    passOut: Number(body.passOut),
  }
  const errors = {}
  const duplicate = d.interns.find((i) => i.name.toLowerCase() === intern.name.toLowerCase())
  if (intern.name.length < 3 || intern.name.length > 60) errors.name = 'Enter the full name (3 to 60 characters).'
  else if (!/^[\p{L} .'-]+$/u.test(intern.name)) errors.name = 'Use letters, spaces, dots, apostrophes or hyphens only.'
  else if (duplicate) errors.name = `${duplicate.name} is already in this batch.`
  if (!d.mentors.some((m) => m.id === intern.mentorId)) errors.mentorId = 'Choose a mentor.'
  if (!YEARS.includes(intern.year)) errors.year = 'Choose a year.'
  if (!BRANCHES.includes(intern.branch)) errors.branch = 'Choose a branch.'
  if (intern.college.length < 3 || intern.college.length > 80) errors.college = 'Enter the college name.'
  const now = new Date(d.cohort.asOf).getFullYear()
  if (!Number.isInteger(intern.passOut) || intern.passOut < now || intern.passOut > now + 5) errors.passOut = `Enter a year from ${now} to ${now + 5}.`
  if (Object.keys(errors).length) {
    const e = new Error(duplicate && errors.name ? errors.name : 'Some fields need attention.')
    e.status = duplicate && errors.name ? 409 : 400
    e.fields = errors
    throw e
  }
  const next = Math.max(...d.interns.map((i) => +i.id.slice(1))) + 1
  intern.id = 'I' + String(next).padStart(2, '0')
  intern.handle = intern.name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  writeAdded([...readAdded(), intern])
  return intern
}

// ---- Top bar: search, notifications, signed-in mentor -----------------------
const ME = 'M1' // reviews made in this demo are recorded as this mentor (see patchSubmission)

function search(m, q) {
  const text = (q.get('q') || '').trim().toLowerCase()
  if (!text) return { interns: [], submissions: [], tasks: [] }
  const has = (...xs) => xs.some((x) => String(x || '').toLowerCase().includes(text))
  // Names match on any word start ("zo" finds Zoya Qureshi), IDs anywhere ("031" finds T4-031).
  const starts = (name) => String(name).toLowerCase().split(/\s+/).some((w) => w.startsWith(text)) || String(name).toLowerCase().startsWith(text)
  // Rank: name starts with the query, then any name word does, then college matches.
  const rank = (i) => (String(i.name).toLowerCase().startsWith(text) ? 0 : starts(i.name) ? 1 : 2)
  const interns = m.d.interns.filter((i) => starts(i.name) || has(i.college)).sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name)).slice(0, 5)
    .map((i) => ({ id: i.id, name: i.name, college: i.college, mentor: m.mentorById.get(i.mentorId)?.name }))
  const submissions = sortBy(m.subs.filter((x) => has(x.id) || starts(x.intern.name)), 'wait', 'desc').slice(0, 5)
    .map((x) => ({ id: x.id, status: x.status, intern: x.intern.name, task: x.task.title }))
  const tasks = m.d.tasks.filter((t) => has(t.id, t.title, t.skill)).slice(0, 5)
    .map((t) => ({ id: t.id, title: t.title, skill: t.skill, week: t.week }))
  return { interns, submissions, tasks }
}

// Events derived from the data, as a real backend would log them: hand-ins in the last
// three days, tasks that went overdue in the last week, and reviews by the other mentors.
function notifications(m) {
  const { asOf } = m
  const since = (iso, days) => iso && asOf - new Date(iso) <= days * DAY && asOf - new Date(iso) >= 0
  const items = []
  for (const s of m.subs) {
    if (s.submittedAt && s.status === 'rev' && since(s.submittedAt, 3)) {
      items.push({ id: `sub:${s.id}`, kind: 'submitted', title: `${s.intern.name} handed in ${s.task.title}`, body: `${s.id}${s.attempt > 1 ? `, attempt ${s.attempt}` : ''}, waiting for review`, at: s.submittedAt, href: `submissions.html?review=${s.id}` })
    }
    const deadline = m.taskById.get(s.taskId).deadline
    if (s.status === 'due' && since(deadline, 7)) {
      items.push({ id: `due:${s.id}`, kind: 'overdue', title: `${s.intern.name} missed ${s.task.title}`, body: `${s.id}, nothing handed in`, at: deadline, href: `interns.html?intern=${s.internId}` })
    }
    if (s.reviewedAt && s.reviewerId && s.reviewerId !== ME && since(s.reviewedAt, 2)) {
      const who = m.mentorById.get(s.reviewerId)?.name
      items.push({ id: `rev:${s.id}`, kind: s.status === 'apv' ? 'approved' : 'changes', title: `${who} ${s.status === 'apv' ? 'approved' : 'requested changes on'} ${s.id}`, body: `${s.intern.name}, ${s.task.title}${s.score != null ? `, ${s.score}/10` : ''}`, at: s.reviewedAt, href: `submissions.html?review=${s.id}` })
    }
  }
  items.sort((a, b) => new Date(b.at) - new Date(a.at))
  return { items: items.slice(0, 20), asOf: asOf.toISOString() }
}

function me(m) {
  const mentor = m.mentorById.get(ME)
  const mine = m.d.interns.filter((i) => i.mentorId === ME).map((i) => i.id)
  const subs = m.subs.filter((s) => mine.includes(s.internId))
  return {
    id: mentor.id,
    name: mentor.name,
    role: 'Mentor',
    email: `${mentor.name.toLowerCase().replace(/\s+/g, '.')}@example.org`,
    interns: mine.length,
    waiting: subs.filter((s) => s.status === 'rev').length,
    reviewed: m.subs.filter((s) => s.reviewerId === ME).length,
  }
}

function notFound(what) { const e = new Error(`${what} was not found.`); e.status = 404; return e }

export async function handle(method, path, body) {
  const d = withAdded(await load())
  const url = new URL(path, 'http://mock.local')
  const parts = url.pathname.split('/').filter(Boolean)
  const m = model(d)
  const q = url.searchParams

  if (method === 'GET' && path === '/meta') return { cohort: d.cohort, mentors: d.mentors, tasks: d.tasks, criteria: d.criteria, colleges: [...new Set(d.interns.map((i) => i.college))].sort(), counts: countStatuses(m.subs) }
  if (method === 'GET' && parts[0] === 'overview') return overview(m)
  if (parts[0] === 'submissions') {
    if (method === 'GET' && !parts[1]) return listSubmissions(m, q)
    const s = m.subs.find((x) => x.id === parts[1])
    if (method === 'GET') { if (!s) throw notFound(`Submission ${parts[1]}`); return { ...s, criteria: d.criteria } }
    if (method === 'PATCH') return patchSubmission(m, parts[1], body || {})
  }
  if (method === 'POST' && parts[0] === 'interns' && !parts[1]) return createIntern(d, body || {})
  if (method === 'GET' && parts[0] === 'interns') {
    if (!parts[1]) return listInterns(m, q)
    const i = m.internById.get(parts[1])
    if (!i) throw notFound(`Intern ${parts[1]}`)
    return { ...internSummary(m, i), submissions: sortBy(m.subs.filter((s) => s.internId === i.id), 'task', 'asc') }
  }
  if (method === 'GET' && parts[0] === 'tasks') return listTasks(m)
  if (method === 'GET' && parts[0] === 'search') return search(m, q)
  if (method === 'GET' && parts[0] === 'notifications') return notifications(m)
  if (method === 'GET' && parts[0] === 'me') return me(m)
  throw notFound(`${method} ${url.pathname}`)
}
