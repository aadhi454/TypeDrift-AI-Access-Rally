import {normalizeReference} from '../../shared/contract'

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
