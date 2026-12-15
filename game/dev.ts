import {mountGame} from './src'
import type {Checkpoint, GameDeps, Mission} from '../shared/types'

const checkpointData: Array<{mission: Mission; rawOcr: string; status: 'ok' | 'no_text'}> = [
  {mission: {
    id: 'mock-library-hours',
    title: 'Library hours notice',
    imageUrl: '',
    reference: 'LIBRARY SERVICES OPEN AT NINE',
    cue: 'normal',
  }, rawOcr: 'LIBRARY SERVICES OPEN AT NINE', status: 'ok'},
  {mission: {
    id: 'mock-reader-access',
    title: 'Reader access notice',
    imageUrl: '',
    reference: 'RESTORE ACCESS FOR EVERY READER',
    cue: 'drift',
  }, rawOcr: 'RESTORE ACCESS FOR EVERY READER', status: 'ok'},
  {mission: {
    id: 'mock-safe-route',
    title: 'Accessible route advisory',
    imageUrl: '',
    reference: 'FOLLOW THE BLUE ROUTE TO SAFETY',
    cue: 'junction',
  }, rawOcr: 'FOLLOW THE BLUE ROUTE TO SAFTY', status: 'ok'},
  {mission: {
    id: 'mock-no-text',
    title: 'Quiet notice board',
    imageUrl: '',
    reference: '',
    cue: 'normal',
  }, rawOcr: '', status: 'no_text'},
]

function imageFor(text: string): string {
  const escaped = text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="260" viewBox="0 0 960 260"><rect width="960" height="260" rx="24" fill="#f3e6c5"/><rect x="24" y="24" width="912" height="212" rx="16" fill="#fff9e9" stroke="#25344a" stroke-width="6"/><text x="480" y="110" text-anchor="middle" font-family="Arial,sans-serif" font-size="36" font-weight="700" fill="#132237">COMMUNITY NOTICE</text><text x="480" y="176" text-anchor="middle" font-family="Arial,sans-serif" font-size="30" fill="#132237">${escaped}</text></svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

checkpointData.forEach(item => { item.mission.imageUrl = imageFor(item.mission.reference) })

function makeCheckpoint(index: number): Checkpoint {
  const {mission, rawOcr} = checkpointData[index]
  return {
    mission,
    scan: {
      version: 1,
      requestId: `b1000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
      source: 'mock',
      status: checkpointData[index].status,
      image: {width: 960, height: 260},
      regions: rawOcr ? [{box: [.07, .52, .93, .76], text: rawOcr, detectionScore: .98}] : [],
      text: rawOcr,
      metrics: null,
      error: null,
    },
  }
}

const report = document.querySelector<HTMLElement>('#session-report')!
const performanceReport = document.querySelector<HTMLElement>('#performance-report')!
const root = document.querySelector<HTMLElement>('#game-root')!
const failOnceOnSecond = new URLSearchParams(window.location.search).has('fail-once')
const slowProvider = new URLSearchParams(window.location.search).has('slow')
let failedSecondRequest = false
let game: ReturnType<typeof mountGame> | null = null
let diagnosticsTimer = 0
const accessible = new URLSearchParams(window.location.search).has('accessible')
const deps: GameDeps = {
  mode: 'mock',
  settings: {textScale: accessible ? 1.5 : 1, reducedMotion: accessible, highContrast: accessible, muted: true, untimed: false},
  missions: checkpointData.map(item => item.mission),
  async getCheckpoint(id, signal) {
    const index = checkpointData.findIndex(item => item.mission.id === id)
    if (index < 0) throw new Error(`Unknown mock checkpoint: ${id}`)
    if (failOnceOnSecond && index === 1 && !failedSecondRequest) {
      failedSecondRequest = true
      throw new Error('Deterministic harness failure. Retry this checkpoint to continue.')
    }
    await new Promise<void>((resolve, reject) => {
      const onAbort = () => {
        window.clearTimeout(timer)
        reject(new DOMException('Checkpoint request aborted.', 'AbortError'))
      }
      const timer = window.setTimeout(() => {
        signal.removeEventListener('abort', onAbort)
        resolve()
      }, slowProvider ? 5_000 : 350)
      signal.addEventListener('abort', onAbort, {once: true})
      if (signal.aborted) onAbort()
    })
    return makeCheckpoint(index)
  },
  onFinish(summary) {
    report.textContent = `B3 mock race complete.\\n${JSON.stringify({summary, diagnostics: game?.getDiagnostics()}, null, 2)}`
    window.clearInterval(diagnosticsTimer)
  },
  onExit() {
    report.textContent = 'Rally exited. Exit cleanup completed.'
    window.clearInterval(diagnosticsTimer)
  },
}

game = mountGame(root, deps)
diagnosticsTimer = window.setInterval(() => {
  if (game) performanceReport.textContent = `Active-game frame interval, render time, and input response (local machine):\\n${JSON.stringify(game.getDiagnostics(), null, 2)}`
}, 1_000)
