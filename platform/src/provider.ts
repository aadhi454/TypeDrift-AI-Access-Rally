import {isScanResult, normalizeReference} from '../../shared/contract'
import type {Mission, ScanResult, Settings} from '../../shared/types'

export const missions: Mission[] = [
  {id:'metro', title:'Metro entrance', reference:'metro gate 7', cue:'normal', imageUrl:new URL('../content/sign0.png', import.meta.url).href},
  {id:'bend', title:'Waterfront bend', reference:'keep left', cue:'drift', imageUrl:new URL('../content/sign1.png', import.meta.url).href},
  {id:'bridge', title:'Bridge junction', reference:'river road 42', cue:'junction', imageUrl:new URL('../content/sign2.png', import.meta.url).href},
]

export function preferences(raw: string | null): Settings {
  let data
  try { data = JSON.parse(raw || '{}') } catch { data = {} }
  return {
    textScale:[1.25,1.5].includes(data?.textScale) ? data.textScale : 1,
    highContrast:data?.highContrast === true, reducedMotion:data?.reducedMotion === true,
    untimed:data?.untimed !== false, muted:data?.muted !== false,
  }
}

export function local(url: URL) {
  return url.hostname === '127.0.0.1' && url.protocol === 'http:' && url.searchParams.get('native') === '1'
}

export function curated(mission: Mission): ScanResult {
  const text = normalizeReference(mission.reference)
  return {version:1, requestId:crypto.randomUUID(), source:'curated', status:'ok',
    image:{width:750,height:320}, text, regions:[{text,box:[0,0,1,1],detectionScore:null}],
    error:null, metrics:null}
}

export function validate(value: unknown, id:string, signal:AbortSignal) {
  signal.throwIfAborted()
  if (!isScanResult(value) || value.requestId !== id || value.source !== 'openvino')
    throw Error('Invalid or stale native response. Retry the scan.')
  if (value.error) throw Error(value.error.code + ' · ' + value.error.message)
  return value
}

export async function session() {
  const res = await fetch('/api/v1/session', {signal:AbortSignal.timeout(10000), redirect:'error'})
  const data = await res.json()
  if (!res.ok || data.version !== 1 || data.mode !== 'native' || typeof data.token !== 'string' || !data.token)
    throw Error('Unable to connect to the Windows launcher.')
  return {token:data.token as string, settings:preferences(JSON.stringify(data.settings))}
}

export async function scan(blob:Blob, token:string, cancel:AbortSignal) {
  const id = crypto.randomUUID()
  const signal = AbortSignal.any([cancel, AbortSignal.timeout(10000)])
  try {
    const res = await fetch('/api/v1/scan', {method:'POST', body:blob, signal, redirect:'error',
      headers:{'X-Request-Id':id, 'X-Session-Token':token}})
    const result = validate(await res.json(), id, signal)
    if (!res.ok) throw Error('Scan failed. Retry or restart the launcher.')
    return result
  } catch (e) {
    if (signal.reason?.name === 'TimeoutError') throw Error('Scan timed out. CPU work may still be running. Retry shortly.')
    throw e
  }
}

export function approvedText(text:string, approved:boolean) {
  return approved && text.trim() ? new Blob([text], {type:'text/plain;charset=utf-8'}) : null
}
