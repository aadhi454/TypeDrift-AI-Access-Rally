import {mountGame} from '../../game/src'
import type {ScanResult, RaceSummary} from '../../shared/types'
import {approvedText, curated, local, missions, preferences, scan, session} from './provider'
import './shell.css'

const root = document.querySelector('main')!
const native = local(new URL(location.href))
const key = 'typedrift.preferences.v1'
let token = ''
let settings = preferences(null)
let saving = Promise.resolve()
try { if (!native) settings = preferences(localStorage.getItem(key)) } catch { /* Private browsing */ }
const el = <T extends HTMLElement = HTMLElement>(id:string) => document.getElementById(id) as T
const check = (id:string) => el<HTMLInputElement>(id)
function focus(id:string) { el(id).focus() }

function download(text:string, approved:boolean) {
  const blob = approvedText(text, approved)
  if (!blob) return
  const link = document.createElement('a')
  link.download = 'Access-Rally.txt'
  link.href = URL.createObjectURL(blob)
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

function metrics(result:ScanResult) {
  const m = result.metrics
  return m ? 'OpenVINO · ' + m.device + ' · ' + m.totalMs.toFixed(1) + ' ms total · detection ' +
    m.detectionMs.toFixed(1) + ' ms · recognition ' + m.recognitionMs.toFixed(1) + ' ms · ' + m.models.join(' / ') : ''
}

function home() {
  root.innerHTML = `<section class="shell">
    <header><strong>/// &nbsp; ACCESS RALLY</strong><span>${native?'Windows · Native OCR':'Curated practice · Noncompetitive'}</span></header>
    <div class="grid"><article>
    <h1 tabindex="-1" id="title">TypeDrift <em>AI</em></h1>
    <p>Restore three city signs. Type what you see to accelerate, drift through the bend and choose your route.</p>
    <p>${native?'OpenVINO reads each sign locally. Check its draft against the image.':'Preverified text accompanies every sign. Live Reality Scan requires the Windows app.'}</p>
    <button id="race">Enter rally →</button>
    ${native?'<button id="reality">Reality Scan</button><button id="quit">Quit app</button>':''}
    <p role="status" id="status"></p></article>
    <aside><h2>Accessibility</h2>
    <label>Text size <select id="size"><option value="1">100%</option><option value="1.25">125%</option><option value="1.5">150%</option></select></label>
    <label><input type="checkbox" id="highContrast"> High contrast</label>
    <label><input type="checkbox" id="reducedMotion"> Reduced motion</label>
    <label><input type="checkbox" id="muted"> Mute sounds</label>
    <label><input type="checkbox" id="untimed"> Untimed practice</label>
    <button id="reset">Reset settings</button></aside></div></section>`
  const size = el<HTMLSelectElement>('size')
  size.value = String(settings.textScale)
  size.onchange = () => { settings.textScale = Number(size.value) as 1|1.25|1.5; apply() }
  for (const name of ['highContrast','reducedMotion','muted','untimed'] as const) {
    check(name).checked = settings[name]
    check(name).onchange = () => { settings[name] = check(name).checked; apply() }
  }
  function apply() {
    root.style.setProperty('--scale', String(settings.textScale))
    root.classList.toggle('contrast',settings.highContrast)
    const body = JSON.stringify(settings)
    if (native) {
      saving = saving.then(async () => {
        const response = await fetch('/api/v1/settings',{method:'POST',body,signal:AbortSignal.timeout(3000),
          headers:{'X-Session-Token':token}})
        if (!response.ok) throw Error()
      }).catch(() => { if (el('status')) el('status').textContent = 'Settings could not be saved.' })
    } else {
      try { localStorage.setItem(key, body) } catch { /* In-memory only */ }
    }
  }
  apply()
  el('reset').onclick = () => { settings = preferences(null); home() }
  el('race').onclick = race
  if (native) {
    el('reality').onclick = reality
    el('quit').onclick = async () => {
      try {
        await saving
        const res = await fetch('/api/v1/quit',{method:'POST',headers:{'X-Session-Token':token},signal:AbortSignal.timeout(5000)})
        if (!res.ok) throw Error()
        root.textContent = 'Rally closed. You can close this tab.'
      } catch { el('status').textContent = 'Quit failed. Close the launcher console.' }
    }
  }
  focus('title')
}

function race() {
  root.innerHTML = '<div id="game"></div><div class="shell" id="results" hidden></div>'
  const readings = new Map<string,string>()
  const game = mountGame(el('game'), {
    missions, mode:native?'native':'curated', settings,
    async getCheckpoint(id, signal) {
      const mission = missions.find(m => m.id === id)!
      signal.throwIfAborted()
      if (!native) return {mission,scan:curated(mission)}
      const image = await fetch(mission.imageUrl,{signal})
      if (!image.ok) throw Error('Sign image unavailable.')
      const result = await scan(await image.blob(),token,signal)
      readings.set(id, mission.title + ' · ' + metrics(result))
      return {mission,scan:result}
    },
    onFinish(summary:RaceSummary) {
      const out = el('results')
      out.hidden = false
      out.innerHTML = '<h2>Verification report</h2><p id="stats"></p><pre id="readings"></pre><pre id="verified"></pre><button id="save">Export verified text (.txt)</button>'
      const accuracy = summary.attemptedChars ? (100*summary.correctAttempts/summary.attemptedChars).toFixed(1)+'%' : 'N/A'
      const wpm = summary.elapsedMs ? Math.round(summary.acceptedChars*12000/summary.elapsedMs) : 'N/A'
      el('stats').textContent = (native?'Native':'Noncompetitive practice')+' · Typing accuracy '+accuracy+' · WPM '+wpm
      el('readings').textContent = [...readings.values()].join('\n')
      const text = summary.verifiedText.join('\n')
      el('verified').textContent = text || 'No completed signs to export.'
      check('save').disabled = !text.trim()
      el('save').onclick = () => download(text,true)
    },
    onExit() { game.destroy(); home() },
  })
}

function reality() {
  root.innerHTML = `<section class="shell">
    <header><strong>Reality Scan</strong><button id="back">Back to home</button></header>
    <div class="grid"><article><label>Local PNG or JPEG · up to 5 MiB and 12 MP
    <input type="file" id="file" accept="image/png,image/jpeg"></label>
    <img hidden id="preview" alt="Selected sign for review">
    <button id="scan" disabled>Scan image</button><button id="cancel" disabled>Cancel</button>
    <p id="status" role="status"></p></article>
    <aside><h2>OCR draft · Unscored</h2><pre id="raw"></pre><p id="metrics"></p>
    <label>Correct the transcription<textarea rows="4" id="draft" disabled></textarea></label>
    <label><input id="confirm" type="checkbox" disabled> I reviewed this text against the image</label>
    <button id="save" disabled>Export reviewed text (.txt)</button></aside></div></section>`
  const file = check('file'), confirm = check('confirm'), draft = el<HTMLTextAreaElement>('draft')
  const preview = el<HTMLImageElement>('preview'), status = el('status')
  const run = check('scan'), cancel = check('cancel'), save = check('save')
  let url = '', current:AbortController|undefined
  function clear() {
    current?.abort()
    current = undefined
    draft.value = el('raw').textContent = el('metrics').textContent = ''
    confirm.checked = false
    draft.disabled = confirm.disabled = save.disabled = cancel.disabled = true
    run.disabled = !url
  }
  function dispose() {
    clear()
    if (url) URL.revokeObjectURL(url)
    url = ''
    preview.hidden = run.disabled = true
    preview.removeAttribute('src')
  }
  el('back').onclick = () => { dispose(); home() }
  file.onchange = () => {
    dispose()
    const image = file.files?.[0]
    status.textContent = ''
    if (!image) return
    if (!['image/png','image/jpeg'].includes(image.type) || !image.size || image.size > 5242880) {
      status.textContent = 'Select a nonempty PNG or JPEG up to 5 MiB.'
      return
    }
    preview.src = url = URL.createObjectURL(image)
    preview.hidden = run.disabled = false
  }
  cancel.onclick = () => { clear(); status.textContent = 'Canceled. Local processing may still finish.' }
  run.onclick = async () => {
    clear()
    const request = current = new AbortController()
    run.disabled = true
    cancel.disabled = false
    status.textContent = 'Scanning locally…'
    try {
      const result = await scan(file.files![0],token,request.signal)
      if (current !== request) return
      status.textContent = result.status === 'no_text' ? 'No text found. Transcribe manually or choose another image.' : 'Compare the draft with your sign.'
      el('raw').textContent = result.text
      el('metrics').textContent = metrics(result)
      draft.value = result.text
      draft.disabled = false
      updateReview()
      draft.focus()
    } catch (error) {
      if (current === request) status.textContent = String(error) + ' Select Scan image to retry.'
    } finally {
      if (current === request) { run.disabled = false; cancel.disabled = true }
    }
  }
  function updateReview() {
    confirm.checked = false
    confirm.disabled = !draft.value.trim()
    save.disabled = true
  }
  draft.oninput = updateReview
  confirm.onchange = () => { save.disabled = !confirm.checked || !draft.value.trim() }
  save.onclick = () => download(draft.value,confirm.checked)
  file.focus()
}

async function start() {
  if (native) {
    try { ({token,settings} = await session()) } catch {
      root.innerHTML = '<section class="shell" role="alert">Native session unavailable. Check the launcher. <button id="retry">Retry</button></section>'
      el('retry').onclick = start
      return
    }
  }
  home()
}
void start()
