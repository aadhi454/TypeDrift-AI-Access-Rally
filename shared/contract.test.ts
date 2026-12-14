import {describe, expect, it} from 'vitest'
import {isScanResult, normalizeReference} from './contract'
import valid from './fixtures/valid.json'
import invalid from './fixtures/invalid.json'
import normalization from './fixtures/normalization.json'

describe('ScanResult v1', () => {
  it.each(valid)('accepts fixture %#', value => expect(isScanResult(value)).toBe(true))
  it.each(invalid)('rejects fixture %#', value => expect(isScanResult(value)).toBe(false))
  it.each([NaN, Infinity, -Infinity])('rejects timing %s', totalMs => {
    const native = valid.find(v => v.metrics)!
    expect(isScanResult({...native, metrics: {...native.metrics, totalMs}})).toBe(false)
  })
})
it.each(normalization)('normalizes %j', (value, expected) => {
  if (expected === null) expect(() => normalizeReference(value!)).toThrow()
  else expect(normalizeReference(value!)).toBe(expected)
})
