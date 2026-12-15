import {describe, expect, it, vi} from 'vitest'
import {
  ActiveClock,
  applyRaceKey,
  calculateBotProgress,
  calculateRank,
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
  isCurrentRequest,
  isUnknownRealityScan,
  normalizeReference,
  setRouteChoice,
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

describe('B2 signature racing mechanics', () => {
  it('charges after ten clean characters and boosts only after the following word completes', () => {
    const target = 'abcdefghij klm'
    let typing = emptyTypingProgress()
    let mechanics = createRaceMechanics(target, false)
    let now = 1_000
    for (const key of 'abcdefghij') {
      const next = applyRaceKey(typing, target, key)
      mechanics = advanceRaceMechanics(mechanics, typing, next, target, now++)
      typing = next
    }
    expect(mechanics.nitroReady).toBe(true)
    expect(mechanics.nitroCount).toBe(0)
    expect(typing.typed).toBe('abcdefghij')
    expect(typing.typed).not.toBe(target)

    const wrong = applyRaceKey(typing, target, 'x')
    mechanics = advanceRaceMechanics(mechanics, typing, wrong, target, now++)
    typing = wrong
    expect(mechanics.cleanStreak).toBe(0)
    expect(mechanics.nitroReady).toBe(true)

    for (const key of ' klm') {
      const next = applyRaceKey(typing, target, key)
      mechanics = advanceRaceMechanics(mechanics, typing, next, target, now++)
      typing = next
    }
    expect(typing.typed).toBe(target)
    expect(mechanics.nitroCount).toBe(1)
    expect(isNitroActive(mechanics, now)).toBe(true)
    expect(isNitroActive(mechanics, now + 1_600)).toBe(false)
  })

  it('resets the clean-character streak on a wrong attempt', () => {
    const target = 'abcdefghijk'
    let typing = emptyTypingProgress()
    let mechanics = createRaceMechanics(target, false)
    for (const key of 'abcdefghi') {
      const next = applyRaceKey(typing, target, key)
      mechanics = advanceRaceMechanics(mechanics, typing, next, target, 10)
      typing = next
    }
    const wrong = applyRaceKey(typing, target, 'x')
    mechanics = advanceRaceMechanics(mechanics, typing, wrong, target, 11)
    expect(mechanics.cleanStreak).toBe(0)
    expect(mechanics.nitroReady).toBe(false)
  })

  it('marks one drift word and awards only a clean verified completion', () => {
    const target = 'one two three'
    const mechanics = createRaceMechanics(target, true)
    expect(mechanics.driftWord).toEqual({index: 1, start: 4, end: 7})
    let typing = emptyTypingProgress()
    let state = mechanics
    for (const key of 'one two') {
      const next = applyRaceKey(typing, target, key)
      state = advanceRaceMechanics(state, typing, next, target, 20)
      typing = next
    }
    expect(typing.typed).toBe('one two')
    expect(state.driftComplete).toBe(true)
    expect(state.perfectDrifts).toBe(1)
    expect(state.bonusPoints).toBe(10)

    let imperfect = createRaceMechanics(target, true)
    let partial = emptyTypingProgress()
    for (const key of 'one x') {
      const next = applyRaceKey(partial, target, key)
      imperfect = advanceRaceMechanics(imperfect, partial, next, target, 30)
      partial = next
    }
    for (const key of 'two') {
      const next = applyRaceKey(partial, target, key)
      imperfect = advanceRaceMechanics(imperfect, partial, next, target, 31)
      partial = next
    }
    expect(imperfect.perfectDrifts).toBe(0)
    expect(imperfect.bonusPoints).toBe(0)
  })

  it('keeps route choices separate from text validity and awards the selected route once', () => {
    const target = 'safe route'
    let mechanics = createRaceMechanics(target, false)
    mechanics = setRouteChoice(mechanics, 'safe')
    mechanics = setRouteChoice(mechanics, 'bold')
    expect(mechanics.bonusPoints).toBe(0)
    mechanics = completeRouteChoice(mechanics)
    mechanics = completeRouteChoice(mechanics)
    expect(mechanics.routeChoice).toBe('bold')
    expect(mechanics.bonusPoints).toBe(15)

    let typing = emptyTypingProgress()
    for (const key of target) typing = applyRaceKey(typing, target, key)
    expect(typing.typed).toBe(target)
  })

  it('keeps unknown native Reality Scan text out of scoring', () => {
    expect(isUnknownRealityScan('native', {source: 'openvino', status: 'ok'}, '')).toBe(true)
    expect(isUnknownRealityScan('native', {source: 'openvino', status: 'no_text'}, '')).toBe(false)
    expect(isUnknownRealityScan('native', {source: 'openvino', status: 'ok'}, 'known notice')).toBe(false)
    expect(isUnknownRealityScan('mock', {source: 'mock', status: 'ok'}, '')).toBe(false)
  })

  it('ignores aborted, superseded, and post-exit provider responses', () => {
    const current = new AbortController()
    const stale = new AbortController()
    expect(isCurrentRequest(current, current, false)).toBe(true)
    expect(isCurrentRequest(stale, current, false)).toBe(false)
    expect(isCurrentRequest(current, current, true)).toBe(false)
    current.abort()
    expect(isCurrentRequest(current, current, false)).toBe(false)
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

describe('B3 playtest performance recorder', () => {
  it('records active frame intervals, render time, and input response', () => {
    const recorder = createPerformanceRecorder()
    recorder.recordFrame(4, 16)
    recorder.recordFrame(8, 20)
    recorder.recordUiResponse(2)
    recorder.recordUiResponse(6)
    recorder.recordFrame(Number.NaN)
    recorder.recordUiResponse(-1)
    expect(recorder.snapshot()).toEqual({
      renderedFrames: 2,
      averageFrameMs: 6,
      maxFrameMs: 8,
      averageFrameIntervalMs: 18,
      maxFrameIntervalMs: 20,
      averageFps: 1000 / 18,
      inputEvents: 2,
      averageUiResponseMs: 4,
      maxUiResponseMs: 6,
    })
  })
})

describe('active rendering lifecycle', () => {
  it('does not duplicate animation requests and cancels each paused loop', () => {
    const callbacks = new Map<number, FrameRequestCallback>()
    const cancelled: number[] = []
    const drawn: number[] = []
    let nextHandle = 1
    const loop = createFrameLoop(
      callback => {
        const handle = nextHandle++
        callbacks.set(handle, callback)
        return handle
      },
      handle => {
        cancelled.push(handle)
        callbacks.delete(handle)
      },
      time => drawn.push(time),
    )

    loop.start()
    loop.start()
    expect(callbacks.size).toBe(1)
    const firstHandle = callbacks.keys().next().value!
    const firstCallback = callbacks.get(firstHandle)!
    callbacks.delete(firstHandle)
    firstCallback(16)
    expect(drawn).toEqual([16])
    expect(callbacks.size).toBe(1)
    loop.stop()
    expect(loop.running).toBe(false)
    expect(callbacks.size).toBe(0)
    expect(cancelled).toEqual([2])

    loop.start()
    expect(callbacks.size).toBe(1)
    loop.stop()
    expect(callbacks.size).toBe(0)
    expect(cancelled).toEqual([2, 3])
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
