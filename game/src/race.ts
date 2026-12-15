import {normalizeReference} from '../../shared/contract'
import type {Mode, ScanResult} from '../../shared/types'

export {normalizeReference}

export interface TypingProgress {
  typed: string
  attemptedChars: number
  acceptedChars: number
  correctAttempts: number
  errors: number
  corrections: number
}

export interface BotProfile {
  id: string
  label: string
  paceCpm: number
}

export interface RaceScore {
  wpm: number
  accuracy: number
  rank: number
}

export type RouteChoice = 'safe' | 'bold'

export interface WordRange {
  index: number
  start: number
  end: number
}

export interface RaceMechanics {
  cleanStreak: number
  nitroReady: boolean
  nitroUntil: number
  nitroCount: number
  perfectDrifts: number
  driftWord: WordRange | null
  driftComplete: boolean
  driftClean: boolean
  bonusPoints: number
  routeChoice: RouteChoice
  routeChosen: boolean
  routeChoiceApplied: boolean
}

export const NITRO_STREAK_LENGTH = 10
export const NITRO_DURATION_MS = 1_600
export const CLUTCH_STALL_MS = 420
export const DRIFT_DURATION_MS = 900

export function getWordRanges(text: string): WordRange[] {
  const ranges: WordRange[] = []
  const matcher = /\S+/g
  let match: RegExpExecArray | null
  while ((match = matcher.exec(text)) !== null) {
    ranges.push({index: ranges.length, start: match.index, end: match.index + match[0].length})
  }
  return ranges
}

export function createRaceMechanics(target: string, driftMarked: boolean): RaceMechanics {
  const words = getWordRanges(target)
  return {
    cleanStreak: 0,
    nitroReady: false,
    nitroUntil: 0,
    nitroCount: 0,
    perfectDrifts: 0,
    driftWord: driftMarked && words.length ? words[Math.floor((words.length - 1) / 2)] : null,
    driftComplete: false,
    driftClean: true,
    bonusPoints: 0,
    routeChoice: 'safe',
    routeChosen: false,
    routeChoiceApplied: false,
  }
}

export function advanceRaceMechanics(
  current: RaceMechanics,
  before: TypingProgress,
  after: TypingProgress,
  target: string,
  now: number,
): RaceMechanics {
  const state = {...current}
  const hadNitroCharge = current.nitroReady
  const wrongAttempt = after.errors > before.errors
  const corrected = after.corrections > before.corrections
  const accepted = after.acceptedChars > before.acceptedChars

  if (wrongAttempt || corrected) state.cleanStreak = 0
  else if (accepted) {
    state.cleanStreak++
    if (state.cleanStreak >= NITRO_STREAK_LENGTH) state.nitroReady = true
  }

  if (wrongAttempt && current.driftWord && before.typed.length >= current.driftWord.start && before.typed.length < current.driftWord.end) {
    state.driftClean = false
  }
  if (corrected && current.driftWord && before.typed.length > current.driftWord.start && before.typed.length <= current.driftWord.end) {
    state.driftClean = false
  }

  if (accepted) {
    const completedWord = getWordRanges(target).some(word => after.typed.length === word.end && before.typed.length < word.end)
    if (completedWord && hadNitroCharge) {
      state.nitroReady = false
      state.cleanStreak = 0
      state.nitroCount++
      state.nitroUntil = now + NITRO_DURATION_MS
    }
    const driftWord = current.driftWord
    if (driftWord && !current.driftComplete && after.typed.length === driftWord.end && before.typed.length < driftWord.end) {
      state.driftComplete = true
      if (state.driftClean) {
        state.perfectDrifts++
        state.bonusPoints += 10
      }
    }
  }
  return state
}

export function setRouteChoice(state: RaceMechanics, choice: RouteChoice): RaceMechanics {
  if (state.routeChoice === choice && state.routeChosen) return state
  return {...state, routeChoice: choice, routeChosen: true}
}

export function completeRouteChoice(state: RaceMechanics): RaceMechanics {
  if (state.routeChoiceApplied) return state
  return {
    ...state,
    routeChoiceApplied: true,
    bonusPoints: state.bonusPoints + (state.routeChoice === 'bold' ? 15 : 5),
  }
}

export function isNitroActive(state: RaceMechanics, now: number): boolean {
  return state.nitroUntil > now
}

export function isUnknownRealityScan(mode: Mode, scan: Pick<ScanResult, 'source' | 'status'>, reference: string): boolean {
  return mode === 'native' && scan.source === 'openvino' && scan.status === 'ok' && reference.trim() === ''
}

export function isCurrentRequest(request: AbortController, current: AbortController | null, destroyed: boolean): boolean {
  return !destroyed && !request.signal.aborted && request === current
}

export interface GamePerformanceSnapshot {
  renderedFrames: number
  averageFrameMs: number
  maxFrameMs: number
  averageFrameIntervalMs: number
  maxFrameIntervalMs: number
  averageFps: number
  inputEvents: number
  averageUiResponseMs: number
  maxUiResponseMs: number
}

export function createPerformanceRecorder() {
  let renderedFrames = 0
  let frameTotal = 0
  let maxFrameMs = 0
  let frameIntervalCount = 0
  let frameIntervalTotal = 0
  let maxFrameIntervalMs = 0
  let inputEvents = 0
  let uiTotal = 0
  let maxUiResponseMs = 0
  return {
    recordFrame(milliseconds: number, intervalMs = 0) {
      if (!Number.isFinite(milliseconds) || milliseconds < 0) return
      renderedFrames++
      frameTotal += milliseconds
      maxFrameMs = Math.max(maxFrameMs, milliseconds)
      if (Number.isFinite(intervalMs) && intervalMs > 0) {
        frameIntervalCount++
        frameIntervalTotal += intervalMs
        maxFrameIntervalMs = Math.max(maxFrameIntervalMs, intervalMs)
      }
    },
    recordUiResponse(milliseconds: number) {
      if (!Number.isFinite(milliseconds) || milliseconds < 0) return
      inputEvents++
      uiTotal += milliseconds
      maxUiResponseMs = Math.max(maxUiResponseMs, milliseconds)
    },
    snapshot(): GamePerformanceSnapshot {
      return {
        renderedFrames,
        averageFrameMs: renderedFrames ? frameTotal / renderedFrames : 0,
        maxFrameMs,
        averageFrameIntervalMs: frameIntervalCount ? frameIntervalTotal / frameIntervalCount : 0,
        maxFrameIntervalMs,
        averageFps: frameIntervalCount ? 1000 / (frameIntervalTotal / frameIntervalCount) : 0,
        inputEvents,
        averageUiResponseMs: inputEvents ? uiTotal / inputEvents : 0,
        maxUiResponseMs,
      }
    },
  }
}

export function createFrameLoop(
  requestFrame: (callback: FrameRequestCallback) => number,
  cancelFrame: (handle: number) => void,
  onFrame: (time: number) => void,
) {
  let handle: number | null = null
  let running = false
  const tick: FrameRequestCallback = time => {
    handle = null
    if (!running) return
    onFrame(time)
    if (running) handle = requestFrame(tick)
  }
  return {
    start() {
      if (running) return
      running = true
      handle = requestFrame(tick)
    },
    stop() {
      if (!running) return
      running = false
      if (handle !== null) cancelFrame(handle)
      handle = null
    },
    get running() { return running },
  }
}

export function emptyTypingProgress(): TypingProgress {
  return {typed: '', attemptedChars: 0, acceptedChars: 0, correctAttempts: 0, errors: 0, corrections: 0}
}

export function applyRaceKey(state: TypingProgress, target: string, key: string): TypingProgress {
  if (key === 'Backspace') {
    if (!state.typed.length) return state
    return {...state, typed: state.typed.slice(0, -1), corrections: state.corrections + 1}
  }
  if (key.length !== 1 || !/^[\x20-\x7e]$/.test(key)) return state
  const attemptedChars = state.attemptedChars + 1
  if (key.toLowerCase() !== target[state.typed.length]) {
    return {...state, attemptedChars, errors: state.errors + 1}
  }
  return {
    ...state,
    typed: state.typed + key.toLowerCase(),
    attemptedChars,
    acceptedChars: state.acceptedChars + 1,
    correctAttempts: state.correctAttempts + 1,
  }
}

export function createBotProfiles(seed: string): BotProfile[] {
  let hash = 2166136261
  for (const character of seed) {
    hash ^= character.charCodeAt(0)
    hash = Math.imul(hash, 16777619)
  }
  return Array.from({length: 4}, (_, index) => {
    const pace = 110 + ((hash >>> (index * 5)) & 0x7f)
    return {id: `bot-${index + 1}`, label: `BOT 0${index + 1}`, paceCpm: pace}
  })
}

export function calculateBotProgress(profiles: BotProfile[], activeMs: number, totalChars: number): number[] {
  if (totalChars <= 0) return profiles.map(() => 1)
  return profiles.map(profile => Math.min(1, Math.max(0, activeMs * profile.paceCpm / (totalChars * 60_000))))
}

export function calculateRank(playerProgress: number, botProgress: number[]): number {
  return 1 + botProgress.filter(progress => progress > playerProgress).length
}

export function calculateScore(
  acceptedChars: number,
  correctAttempts: number,
  attemptedChars: number,
  activeMs: number,
  playerProgress: number,
  botProgress: number[],
): RaceScore {
  const minutes = Math.max(0, activeMs) / 60_000
  return {
    wpm: minutes > 0 ? Math.round(acceptedChars / 5 / minutes) : 0,
    accuracy: attemptedChars > 0 ? Math.round(correctAttempts / attemptedChars * 100) : 100,
    rank: calculateRank(playerProgress, botProgress),
  }
}

export class ActiveClock {
  private accumulatedMs = 0
  private resumedAt: number | null = null

  start(now: number): void {
    this.accumulatedMs = 0
    this.resumedAt = now
  }

  pause(now: number): void {
    if (this.resumedAt === null) return
    this.accumulatedMs += Math.max(0, now - this.resumedAt)
    this.resumedAt = null
  }

  resume(now: number): void {
    if (this.resumedAt !== null) return
    this.resumedAt = now
  }

  elapsed(now: number): number {
    return this.accumulatedMs + (this.resumedAt === null ? 0 : Math.max(0, now - this.resumedAt))
  }

  get running(): boolean {
    return this.resumedAt !== null
  }
}

export function createCleanupRegistry() {
  const callbacks = new Set<() => void>()
  let disposed = false
  return {
    add(callback: () => void): void {
      if (disposed) {
        callback()
        return
      }
      callbacks.add(callback)
    },
    dispose(): void {
      if (disposed) return
      disposed = true
      for (const callback of [...callbacks].reverse()) callback()
      callbacks.clear()
    },
    get disposed(): boolean {
      return disposed
    },
  }
}

export function createFinishOnce<T>(callback: (result: T) => void): (result: T) => boolean {
  let finished = false
  return result => {
    if (finished) return false
    finished = true
    callback(result)
    return true
  }
}
