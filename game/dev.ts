import {mountGame} from './src'
import type {Checkpoint, GameDeps, Mission} from '../shared/types'

const checkpointData: Array<{mission: Mission; rawOcr: string}> = [
  {mission: {
    id: 'mock-library-hours',
    title: 'Library hours notice',
    imageUrl: '',
    reference: 'LIBRARY SERVICES OPEN AT NINE',
    cue: 'normal',
  }, rawOcr: 'LIBRARY SERVICES OPEN AT NINE'},
  {mission: {
    id: 'mock-reader-access',
    title: 'Reader access notice',
    imageUrl: '',
    reference: 'RESTORE ACCESS FOR EVERY READER',
    cue: 'drift',
  }, rawOcr: ''},
  {mission: {
    id: 'mock-safe-route',
    title: 'Accessible route advisory',
    imageUrl: '',
    reference: 'FOLLOW THE BLUE ROUTE TO SAFETY',
    cue: 'junction',
  }, rawOcr: 'FOLLOW THE BLUE ROUTE TO SAFTY'},
]

function imageFor(text: string): string {
  const escaped = text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="260" viewBox="0 0 960 260"><rect width="960" height="260" rx="24" fill="#f3e6c5"/><rect x="24" y="24" width="912" height="212" rx="16" fill="#fff9e9" stroke="#25344a" stroke-width="6"/><text x="480" y="110" text-anchor="middle" font-family="Arial,sans-serif" font-size="36" font-weight="700" fill="#132237">COMMUNITY NOTICE</text><text x="480" y="176" text-anchor="middle" font-family="Arial,sans-serif" font-size="30" fill="#132237">${escaped}</text></svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

checkpointData.forEach(item => { item.mission.imageUrl = imageFor(item.mission.reference) })

function makeCheckpoint(index: number): Checkpoint {
  const {mission, rawOcr} = checkpointData[index]
  const isError = !rawOcr
  return {
    mission,
    scan: {
      version: 1,
      requestId: `b1000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
      source: 'mock',
      status: isError ? 'error' : 'ok',
      image: {width: 960, height: 260},
      regions: rawOcr ? [{box: [.07, .52, .93, .76], text: rawOcr, detectionScore: .98}] : [],
      text: rawOcr,
      metrics: null,
      error: isError ? {code: 'INTERNAL', message: 'The mock provider returned an empty OCR result for this known image.'} : null,
    },
  }
}

const report = document.querySelector<HTMLElement>('#session-report')!
const root = document.querySelector<HTMLElement>('#game-root')!
const failOnceOnSecond = new URLSearchParams(window.location.search).has('fail-once')
let failedSecondRequest = false
const deps: GameDeps = {
  mode: 'mock',
  settings: {textScale: 1, reducedMotion: false, highContrast: false, muted: true, untimed: false},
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
      }, 350)
      signal.addEventListener('abort', onAbort, {once: true})
      if (signal.aborted) onAbort()
    })
    return makeCheckpoint(index)
  },
  onFinish(summary) {
    report.textContent = `B1 mock race complete.\\n${JSON.stringify(summary, null, 2)}`
  },
  onExit() {
    report.textContent = 'Rally exited. Exit cleanup completed.'
  },
}

mountGame(root, deps)
