import {assignment, confirmation, createSignal, fullyRestored, missionStrip, transmission} from './operation'
import {runBriefing} from './briefing'
import operationStyles from './operation.css?inline'
import {isScanResult} from '../../shared/contract'
import raceStyles from './rally.css?inline'
import type {Checkpoint, GameDeps, RaceSummary, Settings} from '../../shared/types'
import {
  ActiveClock,
  applyRaceKey,
  calculateBotProgress,
  calculateScore,
  advanceRaceMechanics,
  completeRouteChoice,
  createBotProfiles,
  createCleanupRegistry,
  createFinishOnce,
  createFrameLoop,
  createPerformanceRecorder,
  createRaceMechanics,
  emptyTypingProgress,
  isNitroActive,
  NITRO_STREAK_LENGTH,
  NITRO_DURATION_MS,
  isCurrentRequest,
  isUnknownRealityScan,
  normalizeReference,
  type BotProfile,
  type RaceMechanics,
  type RouteChoice,
  type TypingProgress,
  CLUTCH_STALL_MS,
  DRIFT_DURATION_MS,
  setRouteChoice,
} from './race'
import {createGameScene, simulatedSpeed, type GameScene} from './scene'

type GameView = 'briefing' | 'loading' | 'ready' | 'racing' | 'paused' | 'error' | 'result' | 'exited'

const styles = `
.td-game {
  --td-bg:#08111f;--td-panel:#111e31;--td-panel-2:#172840;--td-ink:#f3f7ff;
  --td-muted:#bdcbe0;--td-accent:#63f1d0;--td-accent-ink:#071b18;--td-line:#3a4e68;
  --td-warn:#ffe082;--td-danger:#ff8996;
  color:var(--td-ink);background:var(--td-bg);color-scheme:dark;
  border-radius:1rem;padding:clamp(.85rem,2.5vw,1.5rem);
  font:400 1rem/1.45 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif
}
.td-game[data-contrast="true"]{--td-bg:#000;--td-panel:#000;--td-panel-2:#101010;--td-ink:#fff;--td-muted:#fff;--td-accent:#ff0;--td-accent-ink:#000;--td-line:#fff;--td-warn:#ff0;--td-danger:#ff9b9b}
.td-game,.td-game *{box-sizing:border-box}
.td-game__shell{max-width:78rem;margin:auto}
.td-game__header,.td-game__row,.td-game__stats,.td-game__actions{display:flex;align-items:center;gap:.7rem;flex-wrap:wrap}
.td-game__header{justify-content:space-between;margin-bottom:.85rem}
.td-game__eyebrow{color:var(--td-accent);font-size:.78em;font-weight:850;letter-spacing:.14em;text-transform:uppercase}
.td-game__title{margin:.1rem 0 0;font-size:1.55em;line-height:1.12}
.td-game__badge,.td-game__tag{border:1px solid var(--td-line);border-radius:99px;padding:.28rem .65rem;color:var(--td-muted);font-size:.82em}
.td-game__layout{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(18rem,.9fr);gap:.9rem}
.td-game__scene-wrap{position:relative;min-height:22rem;overflow:hidden;border:1px solid var(--td-line);border-radius:.85rem;background:#08111f}
.td-game__scene{display:block;width:100%;height:100%;min-height:22rem}
.td-game__scene-fallback{position:absolute;inset:0;display:grid;place-items:center;text-align:center;padding:1.2rem;color:var(--td-muted);background:linear-gradient(#0e2036,#101a2b)}
.td-game__scene-fallback[hidden]{display:none}
.td-game__panel{min-width:0;border:1px solid var(--td-line);border-radius:.85rem;background:var(--td-panel);padding:1rem}
.td-game__panel h2,.td-game__panel h3{margin:0 0 .55rem}
.td-game__panel p{color:var(--td-muted);margin:.35rem 0 .7rem}
.td-game__stats{margin:.7rem 0}
.td-game__stat{flex:1 1 5.3rem;min-width:5.3rem;background:var(--td-panel-2);border-radius:.55rem;padding:.5rem .65rem}
.td-game__stat strong{display:block;font-size:1.04em}
.td-game__stat span{display:block;color:var(--td-muted);font-size:.77em}
.td-game__progress{height:.62rem;border:1px solid var(--td-line);border-radius:99px;background:#030811;overflow:hidden}
.td-game__progress>span{display:block;height:100%;width:0;background:var(--td-accent)}
.td-game__raw{max-height:7.5rem;min-height:2.8rem;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;border:1px solid var(--td-line);border-radius:.5rem;background:#050b14;color:var(--td-ink);padding:.65rem;font:600 .96em/1.4 ui-monospace,SFMono-Regular,Consolas,monospace}
.td-game__mission-image{display:block;width:100%;max-height:10rem;object-fit:contain;margin:.55rem 0;border-radius:.45rem;background:#050b14}
.td-game__input{width:100%;min-height:3rem;margin:.55rem 0 .4rem;padding:.65rem .75rem;border:2px solid var(--td-line);border-radius:.55rem;background:#050b14;color:var(--td-ink);font:inherit;font-size:1.05em}
.td-game__input:focus,.td-game button:focus-visible{outline:3px solid var(--td-warn);outline-offset:3px}
.td-game__input[readonly]{opacity:.8}
.td-game button{border:0;border-radius:.6rem;padding:.68rem .9rem;background:var(--td-accent);color:var(--td-accent-ink);font:inherit;font-weight:850;cursor:pointer}
.td-game button.secondary{border:1px solid var(--td-line);background:var(--td-panel-2);color:var(--td-ink)}
.td-game button:disabled{cursor:not-allowed;opacity:.58}
.td-game__notice{min-height:1.5em;margin:.35rem 0;color:var(--td-warn);font-weight:750}
.td-game__notice[data-error="true"]{color:var(--td-danger)}
.td-game__bots{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.45rem;margin:.55rem 0}
.td-game__bot{display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:.4rem;border:1px solid var(--td-line);border-radius:.48rem;padding:.36rem .45rem;background:var(--td-panel-2);font-size:.78em}
.td-game__bot strong{white-space:nowrap}
.td-game__bot small{color:var(--td-muted)}
.td-game__bot-progress{height:.42rem;overflow:hidden;border-radius:99px;background:#040912;border:1px solid var(--td-line)}
.td-game__bot-progress span{display:block;height:100%;background:#a8c9ff}
.td-game__mechanics{display:flex;flex-wrap:wrap;gap:.45rem;margin:.6rem 0}
.td-game__mechanics span{border:1px solid var(--td-line);border-radius:.45rem;padding:.35rem .55rem;background:var(--td-panel-2);font-weight:750}
.td-game__route{display:flex;gap:.5rem;align-items:center;flex-wrap:wrap;margin:.55rem 0;padding:.6rem;border:1px solid var(--td-line);border-radius:.55rem}
.td-game__route legend{padding:0 .3rem;color:var(--td-accent);font-weight:850}
.td-game__route button[aria-pressed="true"]{outline:2px solid var(--td-warn);outline-offset:2px}
.td-game__recovery{border-left:4px solid var(--td-warn);padding:.45rem .65rem;background:var(--td-panel-2);color:var(--td-warn);font-weight:800}
.td-game__recovery[hidden]{display:none}
.td-game__restoration{margin:.75rem auto;padding:.85rem 1.2rem;max-width:32rem;border:1px solid var(--td-accent);border-radius:.7rem;background:linear-gradient(110deg,#102b36,#1c4c4a,#d6a546);color:#fff;font-weight:850;box-shadow:0 0 1.4rem #63f1d044}
.td-game__center{text-align:center;padding:clamp(1rem,3vw,2.2rem)}
.td-game__center .td-game__actions{justify-content:center;margin-top:1rem}
.td-game__actions button{max-width:100%}
.td-game__sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
@media(max-width:780px){.td-game__layout{grid-template-columns:1fr}.td-game__scene-wrap,.td-game__scene{min-height:16rem}}
@media(max-width:440px){.td-game__actions{align-items:stretch;flex-direction:column}.td-game__actions button{width:100%}.td-game__stats{gap:.45rem}.td-game__stat{flex-basis:5rem;min-width:5rem}.td-game__bots{grid-template-columns:1fr}}
@media(prefers-reduced-motion:reduce){.td-game *, .td-game *::before,.td-game *::after{scroll-behavior:auto!important;animation-duration:.01ms!important;transition-duration:.01ms!important}}
`

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

function button(label: string, secondary = false): HTMLButtonElement {
  const node = element('button', secondary ? 'secondary' : '', label)
  node.type = 'button'
  return node
}

function timeLabel(milliseconds: number): string {
  const totalSeconds = Math.floor(milliseconds / 1000)
  return `${String(Math.floor(totalSeconds / 60)).padStart(2, '0')}:${String(totalSeconds % 60).padStart(2, '0')}`
}

function ordinal(rank: number): string {
  return rank === 1 ? '1st' : rank === 2 ? '2nd' : rank === 3 ? '3rd' : `${rank}th`
}

export function mountGame(root: HTMLElement, deps: GameDeps) {
  const cleanup = createCleanupRegistry()
  const clock = new ActiveClock()
  const profiles: BotProfile[] = createBotProfiles(deps.missions.map(mission => mission.id).join('/'))
  const totalReferenceChars = deps.missions.reduce((sum, mission) => {
    try { return sum + normalizeReference(mission.reference).length } catch { return sum }
  }, 0)
  const missionIds = deps.missions.map(mission => mission.id)
  const style = element('style')
  style.textContent = styles + raceStyles + operationStyles
  const app = element('section', 'td-game')
  app.dataset.contrast = String(deps.settings.highContrast)
  app.setAttribute('aria-label', 'TypeDrift recovery rally')
  const shell = element('div', 'td-game__shell')
  const header = element('header', 'td-game__header')
  const titleBlock = element('div')
  titleBlock.append(element('div', 'td-game__eyebrow', 'TypeDrift · Access Rally'))
  titleBlock.append(element('h2', 'td-game__title', 'Recovery Rally'))
  const badge = element('span', 'td-game__badge', `${deps.mode.toUpperCase()} · ${deps.settings.untimed ? 'Practice' : 'Timed'}`)
  header.append(titleBlock)
  const content = element('div')
  const live = element('div', 'td-game__sr-only')
  live.setAttribute('aria-live', 'polite')
  live.setAttribute('aria-atomic', 'true')
  shell.append(header, content, live)
  app.append(style, shell)
  root.append(app)

  let view: GameView = 'briefing'
  let settings: Settings = {...deps.settings}
  let missionIndex = 0
  let checkpoint: Checkpoint | null = null
  let target = ''
  let typing: TypingProgress = emptyTypingProgress()
  let mechanics: RaceMechanics = createRaceMechanics('', false)
  let verifiedText: string[] = []
  let verifiedCharCount = 0
  let raceStarted = false
  let attemptedChars = 0
  let acceptedChars = 0
  let correctAttempts = 0
  let errors = 0
  let corrections = 0
  let scene: GameScene | null = null
  let sceneHost: HTMLElement | null = null
  let controller: AbortController | null = null
  let animationLoop: ReturnType<typeof createFrameLoop> | null = null
  let timerId = 0
  let loadingTimer = 0
  let stalledUntil = 0
  let driftUntil = 0
  const verified = new Set<number>()
  const power = () => verified.size / Math.max(1, deps.missions.length)
  const routeStrip = (current = -1) => missionStrip(deps.missions, verified, current)
  let briefing: ReturnType<typeof runBriefing> | undefined
  const signal = createSignal()
  cleanup.add(signal.close)
  cleanup.add(() => briefing?.stop())
  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
  const reduced = () => settings.reducedMotion || motionPreference.matches
  let hasUnscoredScan = false
  let unknownScan = false
  let destroyed = false
  let exitCalled = false
  let lastScore = {wpm: 0, accuracy: 100, rank: 1}
  let latestBotProgress = profiles.map(() => 0)
  const performanceRecorder = createPerformanceRecorder()

  const restored = () => fullyRestored(deps.missions.length, verified.size, hasUnscoredScan)
  const sound = button('Sound', true)
  const updateSound = () => {
    sound.textContent = settings.muted ? 'Sound off' : 'Sound on'
    sound.setAttribute('aria-pressed', String(!settings.muted))
    if (settings.muted) signal.close()
  }
  sound.setAttribute('aria-label', 'Mission sounds')
  sound.addEventListener('click', () => {
    settings.muted = !settings.muted
    updateSound()
    if (!settings.muted) signal.play([494, 740])
  })
  updateSound()
  const controls = element('div', 'nova-controls')
  controls.append(badge, sound)
  header.append(controls)
  const fireFinish = createFinishOnce((summary: RaceSummary) => deps.onFinish(summary))
  const clearTimer = () => {
    if (timerId) window.clearInterval(timerId)
    timerId = 0
  }
  const clearLoadingTimer = () => {
    if (loadingTimer) window.clearTimeout(loadingTimer)
    loadingTimer = 0
  }
  const disposeScene = () => {
    scene?.dispose()
    scene = null
    sceneHost = null
  }
  cleanup.add(() => { controller?.abort(); controller = null })
  cleanup.add(clearTimer)
  cleanup.add(clearLoadingTimer)
  cleanup.add(() => animationLoop?.stop())
  cleanup.add(disposeScene)
  cleanup.add(() => app.remove())

  const activeMs = (now = performance.now()) => clock.elapsed(now)
  const playerProgress = () => totalReferenceChars > 0
    ? Math.min(1, (verifiedCharCount + typing.typed.length) / totalReferenceChars)
    : (missionIndex >= deps.missions.length ? 1 : 0)
  const refreshScore = (now = performance.now()) => {
    latestBotProgress = calculateBotProgress(profiles, activeMs(now), totalReferenceChars)
    lastScore = calculateScore(acceptedChars, correctAttempts, attemptedChars, activeMs(now), playerProgress(), latestBotProgress)
    return lastScore
  }
  const announce = (message: string) => { live.textContent = message }
  const setNotice = (message: string, error = false) => {
    const notice = content.querySelector<HTMLElement>('[data-notice]')
    if (notice) {
      notice.textContent = message
      notice.dataset.error = String(error)
    }
    announce(message)
  }
  const updateRaceHud = () => {
    const now = performance.now()
    const score = refreshScore(now)
    const nitroActive = isNitroActive(mechanics, now)
    const meter = content.querySelector<HTMLElement>('.td-game__charge')
    if (meter) {
      const level = nitroActive ? (mechanics.nitroUntil-now)/NITRO_DURATION_MS
        : mechanics.nitroReady ? 1 : mechanics.cleanStreak/NITRO_STREAK_LENGTH
      meter.style.setProperty('--charge', Math.min(1,level)*100+'%')
      meter.dataset.active = String(nitroActive)
    }
    const progress = content.querySelector<HTMLElement>('.td-game__progress')
    const fill = content.querySelector<HTMLElement>('.td-game__progress span')
    if (fill) fill.style.width = `${playerProgress() * 100}%`
    if (progress) progress.setAttribute('aria-valuenow', String(Math.round(playerProgress() * 100)))
    const values = content.querySelectorAll<HTMLElement>('[data-stat]')
    values.forEach(node => {
      if (node.dataset.stat === 'clock') node.textContent = settings.untimed ? 'Practice' : timeLabel(activeMs())
      if (node.dataset.stat === 'speed') node.textContent = String(Math.round(simulatedSpeed(score.wpm, nitroActive, now < stalledUntil)))
      if (node.dataset.stat === 'accuracy') node.textContent = `${score.accuracy}%`
      if (node.dataset.stat === 'rank') node.textContent = `${ordinal(score.rank)} / 5`
      if (node.dataset.stat === 'progress') node.textContent = Math.round(playerProgress()*100)+'%'
      if (node.dataset.stat === 'errors') node.textContent = String(errors)
      if (node.dataset.stat === 'render') node.textContent = node.textContent || '…'
      if (node.dataset.stat === 'bonus') node.textContent = String(mechanics.bonusPoints)
    })
    const botRows = content.querySelectorAll<HTMLElement>('[data-bot]')
    botRows.forEach((row, index) => {
      const botProgress = latestBotProgress[index] ?? 0
      const fillNode = row.querySelector<HTMLElement>('.td-game__bot-progress span')
      const place = row.querySelector<HTMLElement>('small')
      if (fillNode) fillNode.style.width = `${botProgress * 100}%`
      if (place) place.textContent = `${Math.round(botProgress * 100)}%`
    })
    const status = content.querySelector<HTMLElement>('[data-mechanics]')
    if (status) {
      const nitro = nitroActive ? 'Nitro boost · Clean typing' : mechanics.nitroReady ? 'Nitro charged · next word boosts' : `Nitro ${Math.min(mechanics.cleanStreak, NITRO_STREAK_LENGTH)}/${NITRO_STREAK_LENGTH} clean characters`
      const drift = mechanics.driftWord
        ? mechanics.driftComplete
          ? (mechanics.driftClean ? 'Perfect drift · Word verified' : 'Drift word verified')
          : `Marked drift word · word ${mechanics.driftWord.index + 1}`
        : ''
      const route = checkpoint?.mission.cue === 'junction' ? `${mechanics.routeChoice.toUpperCase()} route` : ''
      status.textContent = [nitro,drift,route].filter(Boolean).join(' \u00b7 ')
    }
    const recovery = content.querySelector<HTMLElement>('[data-recovery]')
    if (recovery && now >= stalledUntil) recovery.hidden = true
  }
  const makeImage = (source: Checkpoint): HTMLImageElement | null => {
    if (!source.mission.imageUrl) return null
    const image = element('img', 'td-game__mission-image')
    image.alt = `Source image for ${source.mission.title}`
    image.src = source.mission.imageUrl
    image.loading = 'eager'
    image.addEventListener('error', () => {
      image.replaceWith(element('p', '', 'Source image could not be displayed. The checkpoint can still be completed.'))
    }, {once: true})
    return image
  }
  const appendSourceAndOcr = (panel: HTMLElement, source: Checkpoint) => {
    panel.append(element('div', 'td-game__row', `Source: ${source.scan.source.toUpperCase()} · OCR status: ${source.scan.status.replace('_', ' ')}`))
    const image = makeImage(source)
    if (image) panel.append(image)
    panel.append(element('h3', '', 'Raw OCR output'))
    const raw = element('pre', 'td-game__raw', source.scan.text.length ? source.scan.text : '[empty OCR result]')
    raw.setAttribute('aria-label', `Raw OCR output: ${source.scan.text.length ? source.scan.text : 'empty result'}`)
    panel.append(raw)
  }
  const addBotRows = (panel: HTMLElement) => {
    const list = element('div', 'td-game__bots')
    list.setAttribute('aria-label', 'Four deterministic rival bots')
    profiles.forEach((profile, index) => {
      const row = element('div', 'td-game__bot')
      row.dataset.bot = profile.id
      row.append(element('strong', '', profile.label))
      const track = element('div', 'td-game__bot-progress')
      track.setAttribute('aria-hidden', 'true')
      track.append(element('span'))
      row.append(track, element('small', '', `${Math.round((latestBotProgress[index] ?? 0) * 100)}%`))
      list.append(row)
    })

    panel.append(list)
  }
  const addStats = (panel: HTMLElement, hud: HTMLElement) => {
    const stats = element('div', 'td-game__stats')
    for (const [key, label, value] of [
      ['clock', settings.untimed ? 'Mode' : 'Active time', settings.untimed ? 'Practice' : timeLabel(activeMs())],
      ['speed', 'km/h', String(Math.round(55 + lastScore.wpm * 2))],
      ['accuracy', 'Accuracy', `${lastScore.accuracy}%`],
      ['rank', 'Position', `${ordinal(lastScore.rank)} / 5`],
      ['errors', 'Errors', String(errors)],
      ['render', 'Latest frame · ms', '…'],
      ['bonus', 'Rally bonus', String(mechanics.bonusPoints)],
    ]) {
      const stat = element('div', 'td-game__stat')
      stat.append(element('strong', '', value))
      const valueNode = stat.querySelector('strong')!
      valueNode.dataset.stat = key
      stat.append(element('span', '', label))
      stat.dataset.dial = key
      if (['clock','rank','speed'].includes(key)) hud.append(stat)
      else stats.append(stat)
    }
    panel.append(stats)
  }
  const buildRaceLayout = (paused = false) => {
    const layout = element('div', 'td-game__layout')
    const track = element('div','td-game__track')
    if (!sceneHost) return
    const hud = element('div','td-game__hud')
    const city = element('div','td-game__city', `City online · ${Math.round(power()*100)}%`)
    const charge = element('div','td-game__charge','Nitro')
    hud.append(city,charge)
    track.append(sceneHost,hud)
    scene?.setRouteChoice(checkpoint?.mission.cue === 'junction' && mechanics.routeChosen ? mechanics.routeChoice : null)
    const panel = element('section', 'td-game__panel')
    panel.setAttribute('aria-labelledby', 'td-checkpoint-title')
    if (checkpoint) {
      panel.append(element('div', 'td-game__eyebrow', `Checkpoint ${missionIndex + 1} of ${deps.missions.length}  /  ${checkpoint.mission.cue}`))
      const title = element('h2', '', checkpoint.mission.title)
      title.id = 'td-checkpoint-title'
      panel.append(title)
      panel.append(element('p', 'nova-task', assignment(checkpoint.mission.id)))
      appendSourceAndOcr(panel, checkpoint)
    }
    panel.append(element('h3', '', 'Restore the source'))

    const progress = element('div', 'td-game__progress')
    progress.setAttribute('role', 'progressbar')
    progress.setAttribute('aria-label', 'Race completion')
    progress.setAttribute('aria-valuemin', '0')
    progress.setAttribute('aria-valuemax', '100')
    progress.append(element('span'))
    const completion = element('div','td-game__completion')
    const percent = element('strong')
    percent.dataset.stat='progress'
    completion.append('Race',progress,percent)
    track.append(completion)
    const input = element('input', 'td-game__input')
    input.type = 'text'
    input.autocomplete = 'off'
    input.autocapitalize = 'off'
    input.spellcheck = false
    input.value = typing.typed
    input.readOnly = paused || !checkpoint || target.length === 0
    input.setAttribute('aria-label', 'Type the text restored from the source image')
    input.placeholder = target.length === 0 ? 'No text reference for this checkpoint' : 'Type the source text…'
    panel.append(input)
    const notice = element('div', 'td-game__notice', paused
      ? 'Paused. The race clock is stopped.'
      : target.length === 0 ? 'No text is expected. Confirm the empty OCR checkpoint to continue.' : 'Backspace to revise · Esc to pause')
    notice.dataset.notice = ''
    notice.setAttribute('role', 'status')
    panel.append(notice)
    const mechanicStatus = element('div', 'td-game__mechanics')
    mechanicStatus.dataset.mechanics = ''
    mechanicStatus.setAttribute('aria-label', 'Race mechanics status')
    panel.append(mechanicStatus)
    const recovery = element('div', 'td-game__recovery', 'Keep typing. Accepted text is safe.')
    recovery.dataset.recovery = ''
    recovery.setAttribute('role', 'status')
    recovery.hidden = performance.now() >= stalledUntil
    panel.append(recovery)

    addStats(panel,hud)
    addBotRows(track)
    track.append(routeStrip(missionIndex))
    const actions = element('div', 'td-game__actions')
    if (paused) {
      const resume = button('Resume race')
      resume.addEventListener('click', resumeRace)
      const retry = button('Retry checkpoint', true)
      retry.addEventListener('click', () => { void retryCurrentCheckpoint() })
      actions.append(resume, retry)
    } else {
      const pause = button('Pause race', true)
      pause.addEventListener('click', pauseRace)
      if (target.length === 0) {
        const confirmEmpty = button('Confirm empty OCR')
        confirmEmpty.addEventListener('click', () => { void completeCheckpoint() })
        actions.append(confirmEmpty)
      }
      actions.append(pause)
    }
    const exit = button('Exit rally', true)
    exit.addEventListener('click', exitGame)
    actions.append(exit)
    panel.append(actions)
    layout.append(track, panel)
    content.replaceChildren(layout)
    scene?.render()
    updateRaceHud()
    if (paused) actions.querySelector<HTMLButtonElement>('button')?.focus()
    if (!paused && view === 'racing') window.requestAnimationFrame(() => input.focus())
    input.addEventListener('keydown', event => {
      if (view !== 'racing' || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return
      if (event.key === 'Escape') {
        event.preventDefault()
        pauseRace()
        return
      }
      if (event.key !== 'Backspace' && (event.key.length !== 1 || !/^[\x20-\x7e]$/.test(event.key))) return
      event.preventDefault()
      handleRaceKey(event.key)
    })
    input.addEventListener('paste', event => {
      if (view !== 'racing') return
      event.preventDefault()
      const pasted = event.clipboardData?.getData('text') ?? ''
      for (const key of pasted) {
        if (view !== 'racing') break
        handleRaceKey(key)
      }
    })
  }
  const panorama = (title: string, accent: string, label: string) => {
    const stage = element('div', 'nova-stage')
    const copy = element('div', 'nova-copy')
    const heading = element('h2', 'nova-title', title + ' ')
    heading.append(element('em', '', accent))
    copy.append(element('div', 'td-game__eyebrow', label), heading)
    stage.append(copy)
    if (sceneHost) stage.append(sceneHost)
    return {stage, heading, copy}
  }
  const dispatch = (text: string) => {
    const radio = element('div', 'nova-radio')
    const body = element('div')
    const line = element('p', '', text)
    line.setAttribute('role', 'status')
    body.append(element('div', 'td-game__eyebrow', 'Iona  /  Nova Dispatch'), line)
    radio.append(body)
    return {radio, line}
  }
  const renderBriefing = () => {
    view = 'briefing'
    const card = element('section', 'nova-card')
    card.setAttribute('aria-labelledby', 'td-briefing-heading')
    sceneHost = element('div', 'td-game__scene-wrap')
    sceneHost.setAttribute('aria-label', 'Your cyan sports car and four rivals on the Nova city circuit')
    sceneHost.setAttribute('role', 'img')
    scene = createGameScene(sceneHost, profiles)
    const {stage, heading, copy} = panorama('Restore', 'Nova', 'Operation')
    heading.setAttribute('aria-label', 'Operation Restore Nova')
    heading.id = 'td-briefing-heading'
    copy.append(element('div', 'nova-call', 'Access Driver  /  Mission briefing'))
    const {radio, line} = dispatch('')
    const actions = element('div', 'td-game__actions')
    const skip = button('Skip intro', true)
    const start = button('Load first checkpoint')
    start.disabled = deps.missions.length === 0
    start.addEventListener('click', () => {
      briefing?.finish()
      briefing = undefined
      if (!settings.muted) signal.play([370, 554])
      void loadCheckpoint(0)
    })
    const exit = button('Exit', true)
    exit.addEventListener('click', exitGame)
    actions.append(skip, start, exit)
    radio.append(actions)
    const guide = element('details', 'nova-guide')
    guide.append(element('summary', '', 'Briefing transcript and driving controls'))
    for (const message of transmission) guide.append(element('p', '', message))
    guide.append(element('p', '', 'Drive the cyan car against four rivals. Ten clean characters charge nitro. Complete the next word to boost. Verify the marked word without errors for a perfect drift. Routes affect bonus points only. Esc pauses while typing.'))
    card.append(stage, radio, routeStrip(), guide)
    content.replaceChildren(card)
    scene?.render()
    briefing = runBriefing(scene, reduced, line, skip, start, card)
    const first = skip.hidden ? start : skip
    first.focus({preventScroll: true})
  }
  const renderLoading = (message: string) => {
    view = 'loading'
    content.replaceChildren()
    const card = element('section', 'td-game__panel td-game__center')
    card.setAttribute('role', 'status')
    const title = element('h2', '', 'Loading checkpoint')
    title.tabIndex = -1
    card.append(title)
    card.append(element('p', '', message))
    const slow = element('p', '', 'Race time is stopped while the provider responds.')
    slow.dataset.slow = ''
    card.append(slow)
    const retry = button('Retry checkpoint')
    retry.addEventListener('click', () => { void loadCheckpoint(missionIndex) })
    card.append(retry)
    const exit = button('Exit rally', true)
    exit.addEventListener('click', exitGame)
    card.append(exit)
    content.append(card)
    title.focus({preventScroll: true})
  }
  const renderReady = () => {
    view = 'ready'
    content.replaceChildren()
    if (!checkpoint) return
    const card = element('section', 'td-game__panel nova-ready')
    card.append(routeStrip(missionIndex))
    if (verified.has(missionIndex - 1)) {
      const previous = deps.missions[missionIndex - 1]
      card.append(element('div', 'nova-confirm', '✓ ' + confirmation(previous.id)))
    }
    const review = element('div', 'nova-review')
    const task = element('div', 'nova-objective')
    const scan = element('div', 'nova-scan')
    task.append(element('div', 'td-game__eyebrow', `Checkpoint ${missionIndex + 1} of ${deps.missions.length} · ${checkpoint.mission.cue}`))
    const title = element('h2', '', checkpoint.mission.title)
    title.tabIndex = -1
    task.append(title)
    if (!unknownScan) task.append(dispatch(assignment(checkpoint.mission.id)).radio)
    task.append(element('p', '', unknownScan
      ? 'This Reality Scan has no known reference and cannot be scored. Continue without entering or revealing an answer.'
      : 'Check the draft against the sign. Type what you see when the race starts.'))
    appendSourceAndOcr(scan, checkpoint)
    review.append(task, scan)
    card.append(review)
    if (!unknownScan && checkpoint.mission.cue === 'junction') {
      const route = element('fieldset', 'td-game__route')
      route.append(element('legend', '', 'Choose a route · bonus only'))
      const safe = button('SAFE route', !(mechanics.routeChosen && mechanics.routeChoice === 'safe'))
      safe.setAttribute('aria-pressed', String(mechanics.routeChosen && mechanics.routeChoice === 'safe'))
      safe.addEventListener('click', () => chooseRoute('safe'))
      const bold = button('BOLD route', !(mechanics.routeChosen && mechanics.routeChoice === 'bold'))
      bold.setAttribute('aria-pressed', String(mechanics.routeChosen && mechanics.routeChoice === 'bold'))
      bold.addEventListener('click', () => chooseRoute('bold'))
      route.append(safe, bold)
      card.append(route)
    }
    const actions = element('div', 'td-game__actions')
    if (unknownScan) {
      const skip = button('Continue without scoring this scan')
      skip.addEventListener('click', () => { void skipUnknownScan() })
      actions.append(skip)
    } else {
      const start = button(missionIndex === 0 ? 'Start race' : 'Continue race')
      start.disabled = checkpoint.mission.cue === 'junction' && !mechanics.routeChosen
      start.addEventListener('click', startRace)
      actions.append(start)
    }
    const exit = button('Exit rally', true)
    exit.addEventListener('click', exitGame)
    actions.append(exit)
    card.append(actions)
    content.append(card)
    title.focus()
  }
  const renderPaused = () => {
    view = 'paused'
    buildRaceLayout(true)
  }
  const renderError = (message: string) => {
    view = 'error'
    content.replaceChildren()
    const card = element('section', 'td-game__panel td-game__center')
    card.setAttribute('role', 'alert')
    const title = element('h2', '', 'Checkpoint could not load')
    title.tabIndex = -1
    card.append(title)
    card.append(element('p', '', message))
    card.append(element('p', '', 'The active race clock is stopped. Retry the same checkpoint or leave the rally.'))
    const actions = element('div', 'td-game__actions')
    const retry = button('Retry checkpoint')
    retry.addEventListener('click', () => { void loadCheckpoint(missionIndex) })
    const exit = button('Exit rally', true)
    exit.addEventListener('click', exitGame)
    actions.append(retry, exit)
    card.append(actions)
    content.append(card)
    title.focus({preventScroll: true})
  }
  const renderResult = () => {
    view = 'result'
    content.replaceChildren()
    const card = element('section', 'nova-card nova-result')
    card.setAttribute('aria-labelledby', 'td-result-heading')
    const complete = restored()
    const {stage, heading: title, copy} = panorama(
      complete ? 'Nova' : 'Rally', complete ? 'online' : 'complete',
      complete ? 'Mission accomplished' : 'Mission report',
    )
    title.id = 'td-result-heading'
    title.tabIndex = -1
    copy.append(element('div', 'nova-call', `${verified.size} / ${deps.missions.length} verified · ${deps.mode.toUpperCase()}`))
    const {radio} = dispatch(complete
      ? 'The train doors close. The night bus rounds the bend. Across the bridge, one last driver finds the way home. Thank you, Driver.'
      : 'An unknown scan was skipped without scoring. Only verified checkpoints count toward restoration.')
    card.append(stage, radio, routeStrip())
    const score = refreshScore()
    const stats = element('div', 'td-game__stats')
    for (const [value, label] of [
      [hasUnscoredScan ? 'Unscored' : ordinal(score.rank) + ' / 5', 'Final position'],
      [String(Math.round(simulatedSpeed(score.wpm, false, false))), 'Final speed · sim km/h'],
      [`${score.accuracy}%`, 'Accuracy'],
      [String(errors), 'Errors'],
      [String(corrections), 'Corrections'],
      [String(mechanics.nitroCount), 'Nitro boosts'],
      [String(mechanics.perfectDrifts), 'Perfect drifts'],
      [String(mechanics.bonusPoints), 'Rally bonus'],
      [timeLabel(activeMs()), 'Active time'],
    ]) {
      const stat = element('div', 'td-game__stat')
      stat.append(element('strong', '', value), element('span', '', label))
      stats.append(stat)
    }
    if (sceneHost && scene) {
      scene.setRouteChoice(null)
      scene.restoreCity(power(),false)
    }
    card.append(stats)
    card.append(element('strong', 'nova-signature', 'TypeDrift AI: Access Rally'))
    card.append(element('div', 'nova-motto', 'Race. Restore. Make information accessible.'))
    const actions = element('div', 'td-game__actions')
    const exit = button('Return to platform')
    exit.addEventListener('click', exitGame)
    actions.append(exit)
    card.append(actions)
    content.append(card)
    title.focus()
  }
  const finishRace = () => {
    if (view === 'result' || view === 'exited') return
    animationLoop?.stop()
    clock.pause(performance.now())
    const score = refreshScore()
    renderResult()
    scene?.render()
    const summary: RaceSummary = {
      version: 1,
      mode: deps.mode,
      missionIds,
      elapsedMs: Math.max(0, Math.round(activeMs())),
      acceptedChars,
      attemptedChars,
      correctAttempts,
      verifiedText: [...verifiedText],
      nitroCount: mechanics.nitroCount,
      perfectDrifts: mechanics.perfectDrifts,
      rank: hasUnscoredScan ? null : score.rank,
      completed: true,
    }
    fireFinish(summary)
  }
  const loadCheckpoint = async (index: number) => {
    if (destroyed || cleanup.disposed) return
    animationLoop?.stop()
    if (!deps.missions[index]) {
      renderError('The requested checkpoint is not part of this rally.')
      return
    }
    missionIndex = index
    controller?.abort()
    clearLoadingTimer()
    const requestController = new AbortController()
    controller = requestController
    renderLoading(`Requesting checkpoint ${index + 1} from the injected ${deps.mode.toUpperCase()} provider. The clock is paused.`)
    loadingTimer = window.setTimeout(() => {
      if (controller === requestController && view === 'loading') {
        const slow = content.querySelector<HTMLElement>('[data-slow]')
        if (slow) slow.textContent = 'Still waiting for the provider. Race time remains stopped; retry or exit whenever you choose.'
      }
    }, 2_500)
    try {
      const result = await deps.getCheckpoint(deps.missions[index].id, requestController.signal)
      if (!isCurrentRequest(requestController, controller, destroyed)) return
      if (!result || result.mission.id !== deps.missions[index].id || !isScanResult(result.scan)) {
        throw new Error('The provider returned a checkpoint outside the frozen v1 contract.')
      }
      if (result.scan.status === 'error') throw new Error(result.scan.error?.message || 'The OCR provider returned an error. Retry this checkpoint or exit.')
      checkpoint = result
      unknownScan = isUnknownRealityScan(deps.mode, result.scan, result.mission.reference)
      if (unknownScan) target = ''
      else if (result.mission.reference.trim() === '' && result.scan.status === 'no_text') target = ''
      else target = normalizeReference(result.mission.reference)
      typing = emptyTypingProgress()
      const checkpointMechanics = createRaceMechanics(target, result.mission.cue === 'drift')
      mechanics = {
        ...mechanics,
        driftWord: checkpointMechanics.driftWord,
        driftComplete: false,
        driftClean: true,
      }
      renderReady()
    } catch (error) {
      if (!isCurrentRequest(requestController, controller, destroyed)) return
      renderError(error instanceof Error ? error.message : 'The provider failed without an error message.')
    } finally {
      if (isCurrentRequest(requestController, controller, destroyed)) {
        clearLoadingTimer()
        controller = null
      }
    }
  }
  const retryCurrentCheckpoint = async () => {
    clock.pause(performance.now())
    await loadCheckpoint(missionIndex)
  }
  const chooseRoute = (choice: RouteChoice) => {
    if (view !== 'ready' || mechanics.routeChoiceApplied || checkpoint?.mission.cue !== 'junction') return
    mechanics = setRouteChoice(mechanics, choice)
    scene?.setRouteChoice(choice)
    content.querySelectorAll<HTMLButtonElement>('.td-game__route button').forEach(routeButton => {
      const selected = routeButton.textContent?.toLowerCase().startsWith(choice) ?? false
      routeButton.setAttribute('aria-pressed', String(selected))
      routeButton.disabled = false
    })
    const start = [...content.querySelectorAll<HTMLButtonElement>('button')].find(node => /^(Start|Continue) race$/.test(node.textContent ?? ''))
    if (start) start.disabled = false
    updateRaceHud()
    announce(`${choice.toUpperCase()} route selected. Route presentation and bonus may change; required text is unchanged.`)
  }
  const skipUnknownScan = async () => {
    if (view !== 'ready' || !unknownScan) return
    hasUnscoredScan = true
    unknownScan = false
    clock.pause(performance.now())
    if (missionIndex + 1 >= deps.missions.length) {
      finishRace()
      return
    }
    await loadCheckpoint(missionIndex + 1)
  }
  const pauseRace = () => {
    if (view !== 'racing') return
    animationLoop?.stop()
    clock.pause(performance.now())
    renderPaused()
    announce('Race paused. Active time is stopped.')
  }
  const resumeRace = () => {
    if (view !== 'paused') return
    clock.resume(performance.now())
    view = 'racing'
    buildRaceLayout(false)
    startAnimation()
    announce('Race resumed.')
  }
  const startRace = () => {
    if (view !== 'ready') return
    if (checkpoint?.mission.cue === 'junction' && !mechanics.routeChosen) {
      announce('Choose the SAFE or BOLD route before starting this junction checkpoint.')
      return
    }
    if (!raceStarted) {
      clock.start(performance.now())
      raceStarted = true
    } else clock.resume(performance.now())
    view = 'racing'
    buildRaceLayout(false)
    startAnimation()
    announce('Race started. Type only the text you can verify from the source.')
  }
  const completeCheckpoint = async () => {
    if (view !== 'racing' || !checkpoint || typing.typed !== target) return
    verifiedText.push(target)
    verifiedCharCount += target.length
    verified.add(missionIndex)
    announce(confirmation(checkpoint.mission.id))
    if (!settings.muted) signal.play(restored() ? [370, 494, 554, 740] : [554, 740])

    if (checkpoint.mission.cue === 'junction') mechanics = completeRouteChoice(mechanics)
    scene?.restoreCity(power(), !reduced())
    clock.pause(performance.now())
    if (missionIndex + 1 >= deps.missions.length) {
      finishRace()
      return
    }
    await loadCheckpoint(missionIndex + 1)
  }
  const handleRaceKey = (key: string) => {
    if (view !== 'racing' || !target.length) return
    const inputStarted = performance.now()
    const previous = typing
    typing = applyRaceKey(typing, target, key)
    attemptedChars += typing.attemptedChars - previous.attemptedChars
    acceptedChars += typing.acceptedChars - previous.acceptedChars
    correctAttempts += typing.correctAttempts - previous.correctAttempts
    errors += typing.errors - previous.errors
    corrections += typing.corrections - previous.corrections
    const now = performance.now()
    const driftWasComplete = mechanics.driftComplete
    mechanics = advanceRaceMechanics(mechanics, previous, typing, target, now)
    if (typing.errors > previous.errors) stalledUntil = now + CLUTCH_STALL_MS
    if (!driftWasComplete && mechanics.driftComplete && mechanics.perfectDrifts > 0) driftUntil = now + DRIFT_DURATION_MS
    const input = content.querySelector<HTMLInputElement>('.td-game__input')
    if (input) input.value = typing.typed
    if (typing.errors > previous.errors) setNotice(`Engine stall · Error ${errors} · Streak reset`)
    else if (typing.corrections > previous.corrections) setNotice('Last accepted character removed. Retype it to continue.')
    else setNotice('Character accepted.')
    const recovery = content.querySelector<HTMLElement>('[data-recovery]')
    if (recovery && typing.errors > previous.errors) recovery.hidden = false
    updateRaceHud()
    performanceRecorder.recordUiResponse(performance.now() - inputStarted)
    if (typing.typed === target) void completeCheckpoint()
  }
  const exitGame = () => {
    if (exitCalled) return
    exitCalled = true
    view = 'exited'
    destroyed = true
    cleanup.dispose()
    deps.onExit()
  }
  let lastActiveFrameTime: number | null = null
  let lastHudUpdate = 0
  let lastRenderMs = 0
  animationLoop = createFrameLoop(
    callback => window.requestAnimationFrame(callback),
    handle => window.cancelAnimationFrame(handle),
    time => {
      if (destroyed || view !== 'racing') {
        animationLoop?.stop()
        return
      }
      const frameInterval = lastActiveFrameTime === null ? 0 : time - lastActiveFrameTime
      lastActiveFrameTime = time
      const score = refreshScore(time)
      const nitro = isNitroActive(mechanics, time)
      const stalled = time < stalledUntil
      const speed = simulatedSpeed(score.wpm, nitro, stalled)
      const renderMs = scene?.frame(time, !reduced(), speed, latestBotProgress, {
        progress: playerProgress(),
        nitro,
        stalled,
        drifting: !settings.reducedMotion && time < driftUntil,
      })
      if (renderMs !== undefined) {
        lastRenderMs = renderMs
        performanceRecorder.recordFrame(renderMs, frameInterval)
      }
      if (time - lastHudUpdate >= 100) {
        updateRaceHud()
        const renderNode = content.querySelector<HTMLElement>('[data-stat="render"]')
        if (renderNode && renderMs !== undefined) renderNode.textContent = lastRenderMs.toFixed(2)
        lastHudUpdate = time
      }
    },
  )
  const startAnimation = () => {
    if (destroyed || view !== 'racing') return
    lastActiveFrameTime = null
    lastHudUpdate = 0
    animationLoop?.start()
  }
  const onVisibilityChange = () => {
    if (document.hidden && view === 'racing') pauseRace()
  }
  document.addEventListener('visibilitychange', onVisibilityChange)
  cleanup.add(() => document.removeEventListener('visibilitychange', onVisibilityChange))

  const updateSettings = (next: Settings) => {
    settings = {...next}
    app.dataset.contrast = String(settings.highContrast)
    app.style.fontSize = `${settings.textScale}em`
    badge.textContent = `${deps.mode.toUpperCase()} · ${settings.untimed ? 'Practice' : 'Timed'}`
    if (view === 'briefing' && reduced()) briefing?.finish()
    app.dataset.reduced = String(settings.reducedMotion)
    updateSound()
    if (view === 'racing' || view === 'paused') updateRaceHud()
  }

  app.style.fontSize = `${settings.textScale}em`
  app.dataset.reduced = String(settings.reducedMotion)
  renderBriefing()
  return {
    destroy() {
      if (destroyed) return
      destroyed = true
      cleanup.dispose()
    },
    updateSettings,
    getDiagnostics() { return performanceRecorder.snapshot() },
  }
}
