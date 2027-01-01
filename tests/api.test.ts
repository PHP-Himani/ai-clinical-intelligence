import test from 'node:test'
import assert from 'node:assert/strict'
import {createApp} from '../server/src/app.ts'
import {input,example} from './sample.ts'

async function send(body:unknown,output:()=>unknown=()=>example){
 const server=createApp(async()=>{
  const value=output()
  return typeof value==='string'?value:JSON.stringify(value)
 }).listen(0,'127.0.0.1')
 await new Promise(resolve=>server.once('listening',resolve))
 try{
 const r=await fetch('http://127.0.0.1:'+server.address().port+'/api/v1/clinical-analysis',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)})
 return {status:r.status,...await r.json()}
 }finally{server.close()}
}
for(const body of [{clinicalSummary:''},{clinicalSummary:42},{clinicalSummary:'x'.repeat(10001)},{clinicalSummary:input.clinicalSummary+' name@example.com'}]){
 test('reject invalid case '+JSON.stringify(body).slice(0,60),async()=>assert.equal((await send(body)).status,422))
}
test('valid case',async()=>assert.deepEqual((await send(input)).data,example))
test('Groq offline',async()=>assert.equal((await send(input,()=>{throw Error('private')})).status,503))
test('retry malformed JSON once',async()=>{
 let calls=0
 assert.equal((await send(input,()=>{calls++;return 'bad'})).status,502)
 assert.equal(calls,2)
})
test('recover after retry',async()=>{
 let calls=0
 assert.equal((await send(input,()=>calls++?example:'bad')).status,200)
})
for(const [name,output] of Object.entries({
 missing:{},age:{...example,patient_context:{age:55,sex:null}},
 invented:{...example,symptoms_extracted:{...example.symptoms_extracted,negative:[{name:'headache',duration:null,severity:null}]}},
 dose:{...example,clinical_summary:'Take 20 mg daily'}
}))test('reject '+name,async()=>assert.equal((await send(input,()=>output)).status,502))
test('independent emergency override',async()=>{
 const r=await send({clinicalSummary:input.clinicalSummary+' Now gasping for air.'})
 assert.equal(r.data.urgency_assessment.level,'emergency')
})

test('Groq strict schema and targeted retry without echoing unsupported text',async t=>{
 const {groq}=await import('../server/src/modules/clinical-analysis/clinical.provider.ts')
 const {analyze}=await import('../server/src/modules/clinical-analysis/clinical.service.ts')
 const calls=[]
 t.mock.method(globalThis,'fetch',async(_url,options)=>{
  calls.push(JSON.parse(options.body))
  const output=calls.length===1?structuredClone(example):{supporting_findings_0:[0]}
  if(calls.length===1)output.differential_diagnoses[0].supporting_findings=['unsupported private text']
  return Response.json({choices:[{finish_reason:'stop',message:{role:'assistant',content:JSON.stringify(output)}}]})
 })
 const data=await analyze({clinicalSummary:'Fever. '+input.clinicalSummary},groq('synthetic','openai/gpt-oss-20b'),new AbortController().signal)
 assert.deepEqual(data,example)
 assert.equal(calls.length,2)
 assert.equal(calls[0].response_format.json_schema.strict,true)
 assert.equal(calls[0].response_format.json_schema.schema.additionalProperties,false)
 assert.deepEqual(calls[1].response_format.json_schema.schema.required,['supporting_findings_0'])
 assert.match(calls[1].messages[0].content,/Exact source quotes required for differential_diagnoses.supporting_findings/)
 assert.doesNotMatch(JSON.stringify(calls[1]),/unsupported private text/)
})
test('schema error reveals field without unexpected key or clinical text',async()=>{
 const r=await send(input,()=>({...example,clinical_summary:null,privateKey:'secret detail'}))
 assert.equal(r.status,502)
 assert.match(r.error,/clinical_summary/)
 assert.doesNotMatch(r.error,/privateKey|secret detail/)
})
test('line wrapping does not invalidate evidence',async()=>{
 const r=await send({clinicalSummary:'Fever for three\n  days with fatigue.'})
 assert.equal(r.status,200)
})

test('strict schema rejection retries in JSON mode and still verifies evidence',async t=>{
 const {groq}=await import('../server/src/modules/clinical-analysis/clinical.provider.ts')
 const {analyze}=await import('../server/src/modules/clinical-analysis/clinical.service.ts')
 const modes=[]
 t.mock.method(globalThis,'fetch',async(_url,options)=>{
  const body=JSON.parse(options.body)
  modes.push(body.response_format.type)
  if(modes.length===1)return Response.json({error:{message:'unsupported schema',code:'unsupported_json_schema'}},{status:400})
  assert.match(body.messages[0].content,/JSON schema:/)
  return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify(example)}}]})
 })
 assert.deepEqual(await analyze(input,groq('test','openai/gpt-oss-20b'),new AbortController().signal),example)
 assert.deepEqual(modes,['json_schema','json_object'])
})
test('Groq auth, model, quota and outage errors stay distinct and private',async t=>{
 const {groq}=await import('../server/src/modules/clinical-analysis/clinical.provider.ts')

 let status=0
 const mock=t.mock.method(globalThis,'fetch',async()=>Response.json({error:{message:'private detail'}},{status}))
 const provider=groq('test','openai/gpt-oss-20b')
 for(const [code,expected] of [[401,/key/],[403,/permissions/],[404,/model/],[429,/quota/],[408,/timed out/],[504,/timed out/],[503,/HTTP 503/]]){
  status=code
  await assert.rejects(provider(input,new AbortController().signal),e=>expected.test(e.message)&&!e.message.includes('private'))
 }
 assert.equal(mock.mock.callCount(),7)
})


test('single text fields become lists and review is enforced by server',async()=>{
 const {doctor_review_required,...model}=example
 const r=await send(input,()=>({...model,clinical_considerations:'Review history',limitations:'No examination'}))
 assert.equal(r.status,200)
 assert.deepEqual(r.data.clinical_considerations,['Review history'])
 assert.deepEqual(r.data.limitations,['No examination'])
 assert.equal(r.data.doctor_review_required,true)
})
test('missing final fields require real content on retry',async()=>{
 const {analyze}=await import('../server/src/modules/clinical-analysis/clinical.service.ts')
 const {clinical_considerations,limitations,doctor_review_required,...partial}=example
 const result=await analyze(input,async(_input,_signal,hint)=>{
  if(!hint)return JSON.stringify(partial)
  assert.match(hint,/clinical_considerations as a top-level array/)
  assert.match(hint,/limitations as a top-level array/)
  return JSON.stringify({...partial,clinical_considerations,limitations})
 },new AbortController().signal)
 assert.deepEqual(result,example)
})
test('never fabricate missing limitations or accept a review override',async()=>{
 for(const patch of [{limitations:null},{limitations:[]},{clinical_considerations:{}},{doctor_review_required:false}]){
  assert.equal((await send(input,()=>({...example,...patch}))).status,502)
 }
})

test('Groq repairs the three missing sections without replacing the assessment',async t=>{
 const {groq}=await import('../server/src/modules/clinical-analysis/clinical.provider.ts')
 const {analyze}=await import('../server/src/modules/clinical-analysis/clinical.service.ts')
 const {suggested_investigations,clinical_considerations,limitations,doctor_review_required,...rest}=example
 const calls=[]
 t.mock.method(globalThis,'fetch',async(_url,options)=>{
  calls.push(JSON.parse(options.body))
  const payload=calls.length===1?rest:{
   suggested_investigations,clinical_considerations,limitations,
   urgency_assessment:{level:'routine'},clinical_summary:'Replacement'
  }
  return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify(payload)}}]})
 })
 const data=await analyze(input,groq('test','openai/gpt-oss-20b'),new AbortController().signal)
 assert.deepEqual(data,example)
 assert.equal(calls.length,2)
 const schema=calls[1].response_format.json_schema.schema
 assert.deepEqual(schema.required,['suggested_investigations','clinical_considerations','limitations'])
 assert.deepEqual(Object.keys(schema.properties),schema.required)
})
test('repair after fallback uses only the missing section and enforces safety',async t=>{
 const {groq}=await import('../server/src/modules/clinical-analysis/clinical.provider.ts')
 const {analyze}=await import('../server/src/modules/clinical-analysis/clinical.service.ts')
 const calls=[]
 t.mock.method(globalThis,'fetch',async(_url,options)=>{
  calls.push(JSON.parse(options.body))
  const payload=calls.length===1?{...example,limitations:null}:{limitations:['Take 20 mg daily']}
  return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify(payload)}}]})
 })
 await assert.rejects(analyze(input,groq('test','json-only'),new AbortController().signal),/Safety check failed/)
 const schema=JSON.parse(calls[1].messages[0].content.split('JSON schema: ')[1].split(' Schema mismatch')[0])
 assert.deepEqual(schema.required,['limitations'])
})
test('do not display a truncated assessment even if it parses',async t=>{
 const {groq}=await import('../server/src/modules/clinical-analysis/clinical.provider.ts')
 t.mock.method(globalThis,'fetch',async()=>Response.json({choices:[{finish_reason:'length',message:{content:JSON.stringify(example)}}]}))
 await assert.rejects(groq('test','openai/gpt-oss-20b')(input,new AbortController().signal),/output limit/)
})
test('single investigation retains all supplied fields',async()=>{
 const item={name:'Synthetic test',reason:'Synthetic reason',evaluates:'Synthetic finding',limitations:'Limited'}
 const r=await send(input,()=>({...example,suggested_investigations:item}))
 assert.deepEqual(r.data.suggested_investigations,[item])
})

test('reserve the section repair when the reported mismatch occurs on attempt two',async()=>{
 let n=0
 const r=await send(input,()=>{
  n++
  if(n===1)return 'invalid'
  if(n===2)return {...example,suggested_investigations:null,clinical_considerations:null,limitations:null}
  return {suggested_investigations:[],clinical_considerations:[],limitations:example.limitations}
 })
 assert.equal(n,3)
 assert.deepEqual(r.data,example)
})

test('clinicalSummary HTTP request preserves documented demographics and requires review',async()=>{
 const clinicalSummary='A 35-year-old male reports '+input.clinicalSummary
 const context={age:35,sex:'male'}
 const {doctor_review_required,...output}=example
 const response=await send({clinicalSummary},()=>({...output,patient_context:context}))
 assert.equal(response.status,200)
 assert.deepEqual(response.data,{...example,patient_context:context,doctor_review_required:true})
})
