import Ajv from 'ajv'
import schema from './ocr.schema.json'
import type {ScanResult} from './types'

const validate = new Ajv({strictTypes: false, strictNumbers: true}).compile<ScanResult>(schema)
export function isScanResult(value: unknown): value is ScanResult {
  return validate(value) && value.regions.every(({box: [x0,y0,x1,y1]}) => x0 < x1 && y0 < y1)
}

export function normalizeReference(input: string): string {
  if (/[^A-Za-z0-9 \t-\r]/.test(input)) throw new Error('Unsupported reference character')
  const result = input.trim().toLowerCase().replace(/\s+/g, ' ')
  if (!result) throw new Error('Empty reference')
  return result
}
