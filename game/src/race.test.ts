import {describe, expect, it, vi} from 'vitest'
import {
  ActiveClock,
  applyRaceKey,
  calculateBotProgress,
  calculateRank,
  calculateScore,
  createBotProfiles,
  createCleanupRegistry,
  createFinishOnce,
  emptyTypingProgress,
  normalizeReference,
} from './race'

describe('race reference normalization', () => {
  it('lowercases ASCII and collapses permitted whitespace', () => {
    expect(normalizeReference('  TURN\tLEFT\nAT   12  ')).toBe('turn left at 12')
  })

  it.each(['', '   ', 'café', 'turn-left', 'a.b'])('rejects unsupported reference %j', value => {
    expect(() => normalizeReference(value)).toThrow()
  })
})

describe('per-character race progress', () => {
  it('advances only matching characters and counts errors', () => {
    const wrong = applyRaceKey(emptyTypingProgress(), 'race', 'x')
    expect(wrong.typed).toBe('')
    expect(wrong.errors).toBe(1)
    expect(wrong.attemptedChars).toBe(1)

    const right = applyRaceKey(wrong, 'race', 'R')
    expect(right.typed).toBe('r')
    expect(right.acceptedChars).toBe(1)
    expect(right.correctAttempts).toBe(1)
  })

  it('supports explicit backspace correction and re-entry', () => {
    const first = applyRaceKey(emptyTypingProgress(), 'go', 'g')
    const corrected = applyRaceKey(first, 'go', 'Backspace')
    expect(corrected.typed).toBe('')
    expect(corrected.corrections).toBe(1)
    expect(corrected.acceptedChars).toBe(1)

    const reentered = applyRaceKey(corrected, 'go', 'g')
    expect(reentered.typed).toBe('g')
    expect(reentered.attemptedChars).toBe(2)
  })

  it('does not advance non-character keys', () => {
    expect(applyRaceKey(emptyTypingProgress(), 'a', 'Enter')).toEqual(emptyTypingProgress())
  })
})

describe('deterministic race scoring', () => {
  it('creates four repeatable bot pace profiles from the same seed', () => {
    const first = createBotProfiles('checkpoint-a/checkpoint-b/checkpoint-c')
    expect(first).toHaveLength(4)
    expect(first.map(bot => bot.label)).toEqual(['BOT 01', 'BOT 02', 'BOT 03', 'BOT 04'])
    expect(createBotProfiles('checkpoint-a/checkpoint-b/checkpoint-c')).toEqual(first)
    expect(createBotProfiles('other-seed')).not.toEqual(first)
  })

  it('caps bot progress and orders rank against four bots', () => {
    const bots = createBotProfiles('seed')
    expect(calculateBotProgress(bots, 0, 300)).toEqual([0, 0, 0, 0])
    expect(calculateBotProgress(bots, 60_000_000, 300)).toEqual([1, 1, 1, 1])
    expect(calculateRank(.5, [.2, .6, .7, .1])).toBe(3)
  })

  it('reports WPM, accuracy, and rank from actual race counters', () => {
    expect(calculateScore(50, 50, 60, 60_000, .5, [.2, .6, .7, .1])).toEqual({
      wpm: 10,
      accuracy: 83,
      rank: 3,
    })
    expect(calculateScore(0, 0, 0, 0, 0, [0, 0, 0, 0])).toEqual({
      wpm: 0,
      accuracy: 100,
      rank: 1,
    })
  })
})

describe('active race clock', () => {
  it('excludes checkpoint waits and pauses', () => {
    const clock = new ActiveClock()
    clock.start(100)
    expect(clock.elapsed(1_100)).toBe(1_000)
    clock.pause(1_100)
    expect(clock.running).toBe(false)
    expect(clock.elapsed(8_100)).toBe(1_000)
    clock.resume(8_100)
    expect(clock.elapsed(9_600)).toBe(2_500)
    clock.pause(9_600)
    expect(clock.elapsed(20_000)).toBe(2_500)
  })
})

describe('finish and teardown lifecycle', () => {
  it('calls the result callback once', () => {
    const onFinish = vi.fn()
    const finish = createFinishOnce(onFinish)
    expect(finish({rank: 1})).toBe(true)
    expect(finish({rank: 2})).toBe(false)
    expect(onFinish).toHaveBeenCalledTimes(1)
    expect(onFinish).toHaveBeenCalledWith({rank: 1})
  })

  it('runs exit cleanup once in reverse registration order', () => {
    const cleanup = createCleanupRegistry()
    const calls: string[] = []
    cleanup.add(() => calls.push('timer'))
    cleanup.add(() => calls.push('renderer'))
    cleanup.add(() => calls.push('controller'))
    cleanup.dispose()
    cleanup.dispose()
    expect(calls).toEqual(['controller', 'renderer', 'timer'])
    expect(cleanup.disposed).toBe(true)
    cleanup.add(() => calls.push('late'))
    expect(calls.at(-1)).toBe('late')
  })
})
