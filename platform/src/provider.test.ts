import {it,expect} from 'vitest'
import {isScanResult} from '../../shared/contract'
import {missions,local,curated,validate,approvedText,preferences} from './provider'

it('never opts public pages or plain loopback into native mode',()=>{
  expect(local(new URL('https://example.org/?native=1'))).toBe(false)
  expect(local(new URL('http://127.0.0.1:8080/'))).toBe(false)
  expect(local(new URL('http://127.0.0.1:8080/?native=1'))).toBe(true)
})
it.each(missions)('validates curated $id without measurements',mission=>{
  const result = curated(mission)
  expect(isScanResult(result)).toBe(true)
  expect(result.metrics).toBeNull()
  expect(result.source).toBe('curated')
})
it('rejects stale, canceled, malformed and non-native results',()=>{
  const result = curated(missions[0])
  const control = new AbortController()
  const empty = {...result,source:'openvino',text:'',regions:[],status:'no_text',
    metrics:{device:'CPU',models:['test'],totalMs:1,detectionMs:1,recognitionMs:0}}
  expect(validate(empty,result.requestId,control.signal)).toBe(empty)
  expect(()=>validate(empty,crypto.randomUUID(),control.signal)).toThrow()
  expect(()=>validate(result,result.requestId,control.signal)).toThrow()
  expect(()=>validate({},result.requestId,control.signal)).toThrow()
  control.abort()
  expect(()=>validate(empty,result.requestId,control.signal)).toThrow()
})
it('exports only reviewed nonempty UTF-8',async()=>{
  expect(approvedText('  ',true)).toBeNull()
  expect(approvedText('text',false)).toBeNull()
  expect(await approvedText('हिन्दी',true)?.text()).toBe('हिन्दी')
})
it('loads settings defensively',()=>{
  expect(preferences('{')).toEqual(preferences(null))
  expect(preferences('{"textScale":9,"muted":"false","image":"bad"}')).toEqual(preferences(null))
  expect(preferences('{"textScale":1.5}').textScale).toBe(1.5)
})
