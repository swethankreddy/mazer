// Settings: data source, network simulation, local reviews.
import { $, $$ } from '../core/dom.js'
import { getSettings, saveSettings } from '../api/settings.js'
import { resetData, patchCount, addedCount } from '../api/mock.js'
import { refreshCounts } from '../core/boot.js'
import { plural } from '../core/format.js'
import { toast } from '../components/toast.js'

const form = $('#settings')
const url = $('#baseURL')

function fill() {
  const s = getSettings()
  $(`input[name="source"][value="${s.source}"]`).checked = true
  url.value = s.baseURL
  $('#latency').value = String(s.latency)
  $('#failRate').value = String(s.failRate)
  toggle()
  const n = patchCount(), a = addedCount()
  const parts = [n && `${plural(n, 'submission')} reviewed`, a && `${plural(a, 'intern')} added`].filter(Boolean)
  $('#patch-count').textContent = parts.length ? `${parts.join(', ')} in this browser.` : 'Nothing changed in this browser yet.'
  $('#reset').disabled = !(n || a)
}

function toggle() {
  const remote = $('input[name="source"]:checked').value === 'remote'
  $('#remote-fields').hidden = !remote
  $$('#latency, #failRate').forEach((el) => { el.disabled = remote })
}

$$('input[name="source"]').forEach((r) => r.addEventListener('change', toggle))
url.addEventListener('input', () => { url.classList.remove('is-invalid'); $('#baseURL-hint').classList.remove('is-error'); $('#baseURL-hint').textContent = 'Requests go to this URL plus the paths listed below.' })

form.addEventListener('submit', async (e) => {
  e.preventDefault()
  const source = $('input[name="source"]:checked').value
  const baseURL = url.value.trim().replace(/\/+$/, '')
  if (source === 'remote' && !/^https?:\/\/\S+$/.test(baseURL)) {
    url.classList.add('is-invalid')
    $('#baseURL-hint').classList.add('is-error')
    $('#baseURL-hint').textContent = 'Enter a full URL starting with https://'
    url.focus()
    return
  }
  saveSettings({ source, baseURL, latency: +$('#latency').value, failRate: +$('#failRate').value })
  document.dispatchEvent(new Event('cc:settings')) // the top bar's data-source pill updates at once
  await refreshCounts()
  toast(source === 'remote' ? `Saved. Screens now read from ${baseURL}.` : 'Saved. Screens read the sample data.')
})

$('#reset').addEventListener('click', async () => {
  resetData()
  fill()
  await refreshCounts()
  toast('Local changes discarded. The sample data is back to its original state.')
})

fill()
