// Add intern: Bootstrap 5 offcanvas form -> POST /interns.
// The browser's constraint validation runs first (required, minlength, pattern, min/max);
// whatever the API still rejects (for example a duplicate name, 409) is shown on the same field.
import { api } from '../api/client.js'
import { $, $$, html, setHTML } from '../core/dom.js'
import { toast } from './toast.js'

const MESSAGES = {
  name: { valueMissing: 'Enter the full name.', tooShort: 'Enter the full name (3 to 60 characters).', patternMismatch: 'Use letters, spaces, dots, apostrophes or hyphens only.' },
  college: { valueMissing: 'Enter the college name.', tooShort: 'Enter the college name.' },
  branch: { valueMissing: 'Choose a branch.' },
  year: { valueMissing: 'Choose a year.' },
  passOut: { valueMissing: 'Enter the pass-out year.', rangeUnderflow: 'Enter a year from 2026 to 2031.', rangeOverflow: 'Enter a year from 2026 to 2031.', badInput: 'Enter a year from 2026 to 2031.', stepMismatch: 'Enter a whole year.' },
  mentorId: { valueMissing: 'Choose a mentor.' },
}

const CHECKS = ['valueMissing', 'badInput', 'tooShort', 'tooLong', 'patternMismatch', 'rangeUnderflow', 'rangeOverflow', 'stepMismatch', 'typeMismatch']
const firstFailure = (v) => CHECKS.find((k) => v[k])

function showError(field, message) {
  field.setCustomValidity(message || '')
  field.classList.toggle('is-invalid', !!message)
  field.setAttribute('aria-invalid', message ? 'true' : 'false')
  $(`#add-${field.name}-err`).textContent = message || ''
}

function check(field) {
  field.setCustomValidity('')
  const v = field.validity
  const key = v.valid ? null : firstFailure(v)
  showError(field, key ? MESSAGES[field.name]?.[key] || field.validationMessage : '')
  return !key
}

/**
 * @param {{ mentors: {id:string,name:string}[], colleges: string[], onAdded: (intern) => void }} opts
 */
export function initAddIntern({ mentors, colleges, onAdded }) {
  const el = $('#cc-add')
  const form = $('#cc-add-form')
  const alert = $('#add-alert')
  const submit = $('#add-submit')
  const fields = $$('input, select', form)
  const drawer = window.bootstrap.Offcanvas.getOrCreateInstance(el)

  setHTML($('#add-mentor'), html`<option value="">Choose</option>${mentors.map((m) => html`<option value="${m.id}">${m.name}</option>`)}`)
  setHTML($('#add-colleges'), html`${colleges.map((c) => html`<option value="${c}"></option>`)}`)

  // Validate a field once the person leaves it, then live while they fix it.
  for (const f of fields) {
    f.addEventListener('blur', () => { if (f.value || f.classList.contains('is-invalid')) check(f) })
    f.addEventListener(f.tagName === 'SELECT' ? 'change' : 'input', () => { if (f.classList.contains('is-invalid')) check(f) })
  }

  el.addEventListener('shown.bs.offcanvas', () => $('#add-name').focus())
  el.addEventListener('hidden.bs.offcanvas', () => {
    form.reset()
    fields.forEach((f) => showError(f, ''))
    alert.hidden = true
    $('#add-intern').focus()
  })

  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    alert.hidden = true
    const bad = fields.filter((f) => !check(f))
    if (bad.length) { bad[0].focus(); return }

    const body = Object.fromEntries(new FormData(form))
    body.passOut = Number(body.passOut)
    submit.disabled = true
    submit.textContent = 'Adding…'
    try {
      const intern = await api.post('/interns', body)
      drawer.hide()
      toast(`${intern.name} added to the batch.`)
      onAdded(intern)
    } catch (err) {
      const named = Object.entries(err.fields || {}).map(([name, msg]) => {
        const f = form.elements[name]
        if (f) showError(f, msg)
        return f
      }).filter(Boolean)
      if (named.length) named[0].focus()
      else { alert.textContent = err.message; alert.hidden = false }
    } finally {
      submit.disabled = false
      submit.textContent = 'Add intern'
    }
  })
}
