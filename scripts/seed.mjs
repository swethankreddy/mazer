// Generates src/assets/static/data/data.json: a fictional intern cohort.
// Deterministic: same seed, same file. Run with `npm run seed`.
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const SEED = 625
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
const rand = mulberry32(SEED)
const pick = (arr) => arr[Math.floor(rand() * arr.length)]
const between = (a, b) => a + rand() * (b - a)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

const IST = '+05:30'
const at = (d, t = '00:00') => new Date(`${d}T${t}:00${IST}`)
const iso = (date) => date.toISOString()
const H = 3600e3

const asOf = at('2026-12-11', '09:40')
const cohort = {
  name: 'Front-end internship',
  batch: 'Dec 2026',
  startDate: '2026-11-02',
  weeks: 10,
  currentWeek: 6,
  asOf: iso(asOf),
  note: 'Sample data for the KeshavSoft Task 3 assessment. Every name and link is fictional.',
}

const mentors = [
  { id: 'M1', name: 'Rohan Kulkarni' },
  { id: 'M2', name: 'Sneha Iyer' },
  { id: 'M3', name: 'Farhan Ali' },
]

const tasks = [
  { id: 'T1', title: 'Company website', skill: 'HTML and CSS', week: 1, deadline: iso(at('2026-11-08', '23:59')) },
  { id: 'T2', title: 'Landing page', skill: 'Bootstrap 5 layout', week: 2, deadline: iso(at('2026-11-15', '23:59')) },
  { id: 'T3', title: 'Admin dashboard', skill: 'Customise a template, bind data', week: 4, deadline: iso(at('2026-11-29', '23:59')) },
  { id: 'T4', title: 'Git and deployment', skill: 'Branches, PRs, Netlify', week: 5, deadline: iso(at('2026-12-06', '23:59')) },
  { id: 'T5', title: 'API integration', skill: 'fetch, async, error states', week: 7, deadline: iso(at('2026-12-20', '23:59')) },
  { id: 'T6', title: 'Capstone', skill: 'Plan, build and present', week: 10, deadline: iso(at('2027-01-10', '23:59')) },
]

const first = ['Aarav','Diya','Ishaan','Ananya','Kabir','Meera','Vivaan','Saanvi','Arjun','Myra','Reyansh','Anika','Advait','Kiara','Vihaan','Ira','Aditya','Sana','Krish','Tara','Rudra','Navya','Atharv','Pari','Dhruv','Riya','Yash','Aisha','Neel','Zoya','Om','Kavya','Arnav','Nisha','Shaurya','Lavanya','Aryan','Prisha','Harsh','Tanvi','Rehan','Ishita','Siddharth','Pooja','Varun','Sneha','Karthik','Divya']
const last = ['Mehta','Nair','Verma','Sharma','Reddy','Joshi','Rao','Pillai','Das','Iyer','Kulkarni','Qureshi','Menon','Gupta','Bose','Patel','Shetty','Chopra','Naidu','Saxena','Banerjee','Hegde','Kapoor','Thomas']
const slug = (s) => s.toLowerCase().replace(/[^a-z]+/g, '-')

// College and pass-out year mirror the fields on KeshavSoft's intern registration form.
// College names are fictional. Derived from the index so the random sequence (and every
// other value in the file) stays the same.
const COLLEGES = ['Riverside Institute of Technology', 'Lakeview Engineering College', 'Northfield University', 'Hillcrest College of Engineering', 'Eastbrook Institute', 'Palm Grove Technical University']
const PASS_OUT = { '2nd year': 2029, '3rd year': 2028, '4th year': 2027 }

const interns = first.map((f, i) => {
  const name = `${f} ${last[(i * 7) % last.length]}`
  return {
    id: `I${String(i + 1).padStart(2, '0')}`,
    name,
    handle: slug(name),
    mentorId: mentors[i % 3].id,
    year: pick(['2nd year', '3rd year', '3rd year', '4th year']),
    branch: pick(['CSE', 'CSE', 'IT', 'ECE']),
    strength: Math.round(between(0.4, 1) * 100) / 100,
    college: COLLEGES[(i * 7 + Math.floor(i / 4)) % COLLEGES.length],
  }
}).map((i) => ({ ...i, passOut: PASS_OUT[i.year] }))

const CRITERIA = ['layout', 'data', 'responsive', 'code', 'readme']
const notesGood = ['Clean structure and it works on a phone. Nice README.', 'Good use of the grid. Keep the commit messages this clear.', 'Solid. The empty and error states are a nice touch.', 'Well done. Small nit: alt text on two images.']
const notesFix = ['The layout breaks below 400px. Check the table on a phone.', 'Data is hard-coded in the HTML. Load it from the JSON file.', 'README is missing setup steps. Add how to run it.', 'Several console errors on load. Fix them and resubmit.']

// Per-task behaviour: chance an intern has not submitted, and how much of the queue is reviewed.
const plan = {
  T1: { miss: 0.01, reviewed: 1.0 },
  T2: { miss: 0.03, reviewed: 1.0 },
  T3: { miss: 0.07, reviewed: 0.94 },
  T4: { miss: 0.12, reviewed: 0.7 },
  T5: { miss: 1, early: 0.18 },
}

const submissions = []
for (const task of tasks.slice(0, 5)) {
  const dl = new Date(task.deadline)
  const rows = []
  for (const intern of interns) {
    const p = plan[task.id]
    const s = intern.strength
    let rec = { internId: intern.id, taskId: task.id, submittedAt: null, status: null, scores: null, score: null, feedback: '', reviewedAt: null, reviewerId: null, attempt: 1 }
    if (task.id === 'T5') {
      if (rand() < p.early * s * 1.6) { rec.submittedAt = iso(new Date(asOf - between(2, 70) * H)); rec.status = 'rev' }
      else continue // not due yet: not shown in the queue
    } else if (rand() < p.miss * (1.6 - s) * 1.3) {
      rec.status = 'due'
    } else {
      const lateness = rand() < (1 - s) * 0.5 ? between(2, 60) : -between(1, 70)
      let sub = new Date(+dl + lateness * H)
      if (sub > asOf) sub = new Date(+asOf - between(2, 30) * H)
      rec.submittedAt = iso(sub)
      const reviewed = +sub < +asOf - 5 * 24 * H || (rand() < p.reviewed && +sub < +asOf - 6 * H)
      if (!reviewed) rec.status = 'rev'
      else {
        const scores = Object.fromEntries(CRITERIA.map((c) => [c, clamp(Math.round(0.6 + s * 1.8 + between(-0.8, 0.5)), 0, 2)]))
        const score = Object.values(scores).reduce((a, b) => a + b, 0)
        rec.scores = scores
        rec.score = score
        rec.status = score >= 7 ? 'apv' : 'chg'
        rec.feedback = rec.status === 'apv' ? pick(notesGood) : pick(notesFix)
        const rv = new Date(Math.min(+asOf - between(1, 20) * H, +sub + between(6, 90) * H))
        rec.reviewedAt = iso(rv)
        rec.reviewerId = intern.mentorId
      }
    }
    rows.push(rec)
  }
  // IDs follow submission order; unsubmitted work is numbered last.
  rows.sort((a, b) => (a.submittedAt ? +new Date(a.submittedAt) : Infinity) - (b.submittedAt ? +new Date(b.submittedAt) : Infinity))
  rows.forEach((r, i) => {
    const intern = interns.find((x) => x.id === r.internId)
    r.id = `${task.id}-${String(i + 1).padStart(3, '0')}`
    r.repoUrl = `https://git.example.org/${intern.handle}/${task.id.toLowerCase()}-${slug(task.title)}`
    r.liveUrl = `https://${intern.handle}.example.org/${task.id.toLowerCase()}/`
    submissions.push({ id: r.id, ...r })
  })
}

const data = { cohort, mentors, tasks, criteria: [
  { key: 'layout', label: 'Matches the layout' },
  { key: 'data', label: 'Bound to data' },
  { key: 'responsive', label: 'Responsive on phones' },
  { key: 'code', label: 'Code quality' },
  { key: 'readme', label: 'README explains it' },
], interns: interns.map(({ strength, ...i }) => i), submissions }

const out = resolve(dirname(fileURLToPath(import.meta.url)), '../src/assets/static/data/data.json')
writeFileSync(out, JSON.stringify(data, null, 2) + '\n')
const count = (st) => submissions.filter((s) => s.status === st).length
console.log(`data.json: ${interns.length} interns, ${submissions.length} submissions (rev ${count('rev')}, apv ${count('apv')}, chg ${count('chg')}, due ${count('due')})`)
