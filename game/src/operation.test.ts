import {describe, expect, it} from 'vitest'
import {assignment, confirmation, fullyRestored, lineDuration, transmission} from './operation'

describe('Operation Restore Nova', () => {
  it('keeps the dispatch within the introductory time budget', () => {
    const seconds = transmission.length * lineDuration / 1000
    expect(seconds).toBeGreaterThanOrEqual(10)
    expect(seconds).toBeLessThanOrEqual(20)
  })

  it.each([
    ['metro', 'gate', 'metro gate 7'],
    ['bend', 'lane', 'keep left'],
    ['bridge', 'road', 'river road 42'],
  ])('gives %s a purpose without supplying the answer', (id, purpose, answer) => {
    expect(assignment(id)).toContain(purpose)
    expect(assignment(id).toLowerCase()).not.toContain(answer)
    expect(confirmation(id)).toContain('access restored')
  })

  it('uses neutral prompts for other providers', () => {
    expect(assignment('other')).toContain('source')
    expect(confirmation('other')).toContain('verified')
  })

  it('reserves the online finale for a fully verified route', () => {
    expect(fullyRestored(0, 0, false)).toBe(false)
    expect(fullyRestored(3, 2, false)).toBe(false)
    expect(fullyRestored(3, 2, true)).toBe(false)
    expect(fullyRestored(3, 3, true)).toBe(false)
    expect(fullyRestored(3, 3, false)).toBe(true)
  })
})
