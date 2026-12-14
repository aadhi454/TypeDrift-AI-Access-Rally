import {isScanResult} from '../../shared/contract'
import type {Checkpoint, GameDeps, RaceSummary, Settings} from '../../shared/types'
import {
  ActiveClock,
  applyRaceKey,
  calculateBotProgress,
  calculateScore,
  createBotProfiles,
  createCleanupRegistry,
  createFinishOnce,
  emptyTypingProgress,
  normalizeReference,
  type BotProfile,
  type TypingProgress,
} from './race'
import {createGameScene, type GameScene} from './scene'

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
.td-game__center{text-align:center;padding:clamp(1rem,3vw,2.2rem)}
.td-game__center .td-game__actions{justify-content:center;margin-top:1rem}
.td-game__sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
@media(max-width:780px){.td-game__layout{grid-template-columns:1fr}.td-game__scene-wrap,.td-game__scene{min-height:16rem}}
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
  style.textContent = styles
  const app = element('section', 'td-game')
  app.dataset.contrast = String(deps.settings.highContrast)
  app.setAttribute('aria-label', 'TypeDrift recovery rally')
  const shell = element('div', 'td-game__shell')
  const header = element('header', 'td-game__header')
  const titleBlock = element('div')
  titleBlock.append(element('div', 'td-game__eyebrow', 'TypeDrift · Access Rally'))
  titleBlock.append(element('h2', 'td-game__title', 'Recovery Rally'))
  const badge = element('span', 'td-game__badge', `${deps.mode.toUpperCase()} · ${deps.settings.untimed ? 'Practice' : 'Timed'}`)
  header.append(titleBlock, badge)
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
  let animationFrame = 0
  let timerId = 0
  let destroyed = false
  let exitCalled = false
  let lastScore = {wpm: 0, accuracy: 100, rank: 1}
  let latestBotProgress = profiles.map(() => 0)

  const fireFinish = createFinishOnce((summary: RaceSummary) => deps.onFinish(summary))
  const clearTimer = () => {
    if (timerId) window.clearInterval(timerId)
    timerId = 0
  }
  const disposeScene = () => {
    scene?.dispose()
    scene = null
    sceneHost = null
  }
  cleanup.add(() => { controller?.abort(); controller = null })
  cleanup.add(clearTimer)
  cleanup.add(() => { if (animationFrame) window.cancelAnimationFrame(animationFrame); animationFrame = 0 })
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
    const score = refreshScore()
    const progress = content.querySelector<HTMLElement>('.td-game__progress')
    const fill = content.querySelector<HTMLElement>('.td-game__progress span')
    if (fill) fill.style.width = `${playerProgress() * 100}%`
    if (progress) progress.setAttribute('aria-valuenow', String(Math.round(playerProgress() * 100)))
    const values = content.querySelectorAll<HTMLElement>('[data-stat]')
    values.forEach(node => {
      if (node.dataset.stat === 'clock') node.textContent = settings.untimed ? 'Practice' : timeLabel(activeMs())
      if (node.dataset.stat === 'wpm') node.textContent = String(score.wpm)
      if (node.dataset.stat === 'accuracy') node.textContent = `${score.accuracy}%`
      if (node.dataset.stat === 'rank') node.textContent = `${ordinal(score.rank)} / 5`
      if (node.dataset.stat === 'errors') node.textContent = String(errors)
      if (node.dataset.stat === 'fps') node.textContent = node.textContent || '…'
    })
    const botRows = content.querySelectorAll<HTMLElement>('[data-bot]')
    botRows.forEach((row, index) => {
      const botProgress = latestBotProgress[index] ?? 0
      const fillNode = row.querySelector<HTMLElement>('.td-game__bot-progress span')
      const place = row.querySelector<HTMLElement>('small')
      if (fillNode) fillNode.style.width = `${botProgress * 100}%`
      if (place) place.textContent = `${Math.round(botProgress * 100)}%`
    })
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
    panel.append(element('h3', '', 'Rival grid'))
    panel.append(list)
  }
  const addStats = (panel: HTMLElement) => {
    const stats = element('div', 'td-game__stats')
    for (const [key, label, value] of [
      ['clock', settings.untimed ? 'Practice' : 'Active time', settings.untimed ? 'Practice' : timeLabel(activeMs())],
      ['wpm', 'WPM', String(lastScore.wpm)],
      ['accuracy', 'Accuracy', `${lastScore.accuracy}%`],
      ['rank', 'Position', `${ordinal(lastScore.rank)} / 5`],
      ['errors', 'Errors', String(errors)],
      ['fps', 'Rendered FPS', '…'],
    ]) {
      const stat = element('div', 'td-game__stat')
      stat.append(element('strong', '', value))
      const valueNode = stat.querySelector('strong')!
      valueNode.dataset.stat = key
      stat.append(element('span', '', label))
      stats.append(stat)
    }
    panel.append(stats)
  }
  const buildRaceLayout = (paused = false) => {
    const layout = element('div', 'td-game__layout')
    sceneHost = element('div', 'td-game__scene-wrap')
    sceneHost.setAttribute('aria-label', 'Three dimensional race track with your car and four labeled bots')
    scene = createGameScene(sceneHost, profiles)
    const panel = element('section', 'td-game__panel')
    panel.setAttribute('aria-labelledby', 'td-checkpoint-title')
    if (checkpoint) {
      panel.append(element('div', 'td-game__eyebrow', `Checkpoint ${missionIndex + 1} of ${deps.missions.length}`))
      const title = element('h2', '', checkpoint.mission.title)
      title.id = 'td-checkpoint-title'
      panel.append(title)
      panel.append(element('span', 'td-game__tag', checkpoint.mission.cue))
      appendSourceAndOcr(panel, checkpoint)
    }
    panel.append(element('h3', '', 'Restore the source'))
    panel.append(element('p', '', 'Type the text you can verify from the source image. The OCR output stays visible as a comparison aid.'))
    const progress = element('div', 'td-game__progress')
    progress.setAttribute('role', 'progressbar')
    progress.setAttribute('aria-label', 'Race completion')
    progress.setAttribute('aria-valuemin', '0')
    progress.setAttribute('aria-valuemax', '100')
    progress.append(element('span'))
    panel.append(progress)
    const input = element('input', 'td-game__input')
    input.type = 'text'
    input.autocomplete = 'off'
    input.autocapitalize = 'off'
    input.spellcheck = false
    input.value = typing.typed
    input.readOnly = !checkpoint || target.length === 0
    input.setAttribute('aria-label', 'Type the text restored from the source image')
    input.placeholder = target.length === 0 ? 'No text reference for this checkpoint' : 'Type the source text…'
    panel.append(input)
    const notice = element('div', 'td-game__notice', paused
      ? 'Paused. The race clock is stopped.'
      : target.length === 0 ? 'No text is expected. Confirm the empty OCR checkpoint to continue.' : 'Correct characters advance the race. Use Backspace to revise accepted characters.')
    notice.dataset.notice = ''
    notice.setAttribute('role', 'status')
    panel.append(notice)
    addStats(panel)
    addBotRows(panel)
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
    layout.append(sceneHost, panel)
    content.replaceChildren(layout)
    updateRaceHud()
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
  const renderBriefing = () => {
    view = 'briefing'
    content.replaceChildren()
    const card = element('section', 'td-game__panel td-game__center')
    card.setAttribute('aria-labelledby', 'td-briefing-heading')
    const title = element('h2', '', 'Line up for the rally')
    title.id = 'td-briefing-heading'
    card.append(title)
    card.append(element('p', '', deps.missions.length === 3
      ? 'Three checkpoints are ready. Read each source image and its raw OCR output, then restore the text without revealing the stored answer.'
      : `${deps.missions.length} checkpoint${deps.missions.length === 1 ? '' : 's'} supplied. B1 is calibrated for a three-checkpoint mock race.`))
    card.append(element('p', '', 'Four deterministic BOT rivals share the track. The race timer starts only after the first source is ready and pauses for checkpoint loading, manual pause, and tab hiding.'))
    const actions = element('div', 'td-game__actions')
    const start = button('Load first checkpoint')
    start.disabled = deps.missions.length === 0
    start.addEventListener('click', () => { void loadCheckpoint(0) })
    const exit = button('Exit', true)
    exit.addEventListener('click', exitGame)
    actions.append(start, exit)
    card.append(actions)
    content.append(card)
  }
  const renderLoading = (message: string) => {
    view = 'loading'
    content.replaceChildren()
    const card = element('section', 'td-game__panel td-game__center')
    card.setAttribute('role', 'status')
    card.append(element('h2', '', 'Loading checkpoint'))
    card.append(element('p', '', message))
    const exit = button('Exit rally', true)
    exit.addEventListener('click', exitGame)
    card.append(exit)
    content.append(card)
  }
  const renderReady = () => {
    view = 'ready'
    content.replaceChildren()
    if (!checkpoint) return
    const card = element('section', 'td-game__panel')
    card.append(element('div', 'td-game__eyebrow', `Checkpoint ${missionIndex + 1} of ${deps.missions.length} · Source: ${checkpoint.scan.source.toUpperCase()}`))
    card.append(element('h2', '', checkpoint.mission.title))
    card.append(element('span', 'td-game__tag', checkpoint.mission.cue))
    appendSourceAndOcr(card, checkpoint)
    card.append(element('p', '', 'The stored answer remains hidden. Inspect the source and restore what you can verify.'))
    const actions = element('div', 'td-game__actions')
    const start = button(missionIndex === 0 ? 'Start race' : 'Continue race')
    start.addEventListener('click', startRace)
    const exit = button('Exit rally', true)
    exit.addEventListener('click', exitGame)
    actions.append(start, exit)
    card.append(actions)
    content.append(card)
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
    card.append(element('h2', '', 'Checkpoint could not load'))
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
  }
  const renderResult = () => {
    view = 'result'
    content.replaceChildren()
    const card = element('section', 'td-game__panel td-game__center')
    card.setAttribute('aria-labelledby', 'td-result-heading')
    const title = element('h2', '', 'Rally complete')
    title.id = 'td-result-heading'
    card.append(title)
    card.append(element('p', '', `All ${deps.missions.length} checkpoints are verified. Source: ${deps.mode.toUpperCase()}.`))
    const score = refreshScore()
    const stats = element('div', 'td-game__stats')
    for (const [value, label] of [
      [ordinal(score.rank) + ' / 5', 'Final position'],
      [String(score.wpm), 'WPM'],
      [`${score.accuracy}%`, 'Accuracy'],
      [String(errors), 'Errors'],
      [String(corrections), 'Corrections'],
      [timeLabel(activeMs()), 'Active time'],
    ]) {
      const stat = element('div', 'td-game__stat')
      stat.append(element('strong', '', value), element('span', '', label))
      stats.append(stat)
    }
    card.append(stats)
    const actions = element('div', 'td-game__actions')
    const exit = button('Return to platform')
    exit.addEventListener('click', exitGame)
    actions.append(exit)
    card.append(actions)
    content.append(card)
  }
  const finishRace = () => {
    if (view === 'result' || view === 'exited') return
    clock.pause(performance.now())
    const score = refreshScore()
    renderResult()
    const summary: RaceSummary = {
      version: 1,
      mode: deps.mode,
      missionIds,
      elapsedMs: Math.max(0, Math.round(activeMs())),
      acceptedChars,
      attemptedChars,
      correctAttempts,
      verifiedText: [...verifiedText],
      nitroCount: 0,
      perfectDrifts: 0,
      rank: score.rank,
      completed: true,
    }
    fireFinish(summary)
  }
  const loadCheckpoint = async (index: number) => {
    if (destroyed || cleanup.disposed) return
    missionIndex = index
    controller?.abort()
    const requestController = new AbortController()
    controller = requestController
    renderLoading(`Requesting checkpoint ${index + 1} from the injected ${deps.mode.toUpperCase()} provider. The clock is paused.`)
    try {
      const result = await deps.getCheckpoint(deps.missions[index].id, requestController.signal)
      if (requestController.signal.aborted || controller !== requestController || destroyed) return
      if (!result || result.mission.id !== deps.missions[index].id || !isScanResult(result.scan)) {
        throw new Error('The provider returned a checkpoint outside the frozen v1 contract.')
      }
      checkpoint = result
      if (result.mission.reference.trim() === '' && result.scan.status === 'no_text') target = ''
      else target = normalizeReference(result.mission.reference)
      typing = emptyTypingProgress()
      renderReady()
    } catch (error) {
      if (requestController.signal.aborted || controller !== requestController || destroyed) return
      renderError(error instanceof Error ? error.message : 'The provider failed without an error message.')
    } finally {
      if (controller === requestController) controller = null
    }
  }
  const retryCurrentCheckpoint = async () => {
    clock.pause(performance.now())
    await loadCheckpoint(missionIndex)
  }
  const pauseRace = () => {
    if (view !== 'racing') return
    clock.pause(performance.now())
    renderPaused()
    announce('Race paused. Active time is stopped.')
  }
  const resumeRace = () => {
    if (view !== 'paused') return
    clock.resume(performance.now())
    view = 'racing'
    buildRaceLayout(false)
    announce('Race resumed.')
  }
  const startRace = () => {
    if (view !== 'ready') return
    if (!raceStarted) {
      clock.start(performance.now())
      raceStarted = true
    } else clock.resume(performance.now())
    view = 'racing'
    buildRaceLayout(false)
    announce('Race started. Type only the text you can verify from the source.')
  }
  const completeCheckpoint = async () => {
    if (view !== 'racing' || !checkpoint || typing.typed !== target) return
    verifiedText.push(target)
    verifiedCharCount += target.length
    clock.pause(performance.now())
    if (missionIndex + 1 >= deps.missions.length) {
      finishRace()
      return
    }
    await loadCheckpoint(missionIndex + 1)
  }
  const handleRaceKey = (key: string) => {
    if (view !== 'racing' || !target.length) return
    const previous = typing
    typing = applyRaceKey(typing, target, key)
    attemptedChars += typing.attemptedChars - previous.attemptedChars
    acceptedChars += typing.acceptedChars - previous.acceptedChars
    correctAttempts += typing.correctAttempts - previous.correctAttempts
    errors += typing.errors - previous.errors
    corrections += typing.corrections - previous.corrections
    const input = content.querySelector<HTMLInputElement>('.td-game__input')
    if (input) input.value = typing.typed
    updateRaceHud()
    if (typing.errors > previous.errors) setNotice(`Character rejected. Error ${errors}. You can retry it or press Backspace to revise accepted text.`)
    else if (typing.corrections > previous.corrections) setNotice('Last accepted character removed. Retype it to continue.')
    else setNotice('Character accepted.')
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
  const startAnimation = () => {
    if (animationFrame || destroyed) return
    const loop = (time: number) => {
      if (destroyed) return
      const score = refreshScore(time)
      const speed = Math.min(240, 55 + score.wpm * 2)
      const fps = scene?.frame(time, view === 'racing' && !settings.reducedMotion, speed, latestBotProgress) ?? 0
      const fpsNode = content.querySelector<HTMLElement>('[data-stat="fps"]')
      if (fpsNode) fpsNode.textContent = fps ? String(fps) : '…'
      if (view === 'racing') updateRaceHud()
      animationFrame = window.requestAnimationFrame(loop)
    }
    animationFrame = window.requestAnimationFrame(loop)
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
    if (view === 'racing' || view === 'paused') updateRaceHud()
  }

  renderBriefing()
  startAnimation()

  return {
    destroy() {
      if (destroyed) return
      destroyed = true
      cleanup.dispose()
    },
    updateSettings,
  }
}
