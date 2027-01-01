import test from 'node:test'
import assert from 'node:assert/strict'
import { buildClinicalNarrative } from '../client/src/features/clinical-intelligence/utils/buildClinicalNarrative.ts'
import type { BuildClinicalNarrativeInput } from '../client/src/features/clinical-intelligence/utils/buildClinicalNarrative.ts'
import type { FollowUpAnswer, InvestigationResult } from '../client/src/features/clinical-intelligence/types/workspace.types.ts'

const base: BuildClinicalNarrativeInput = { originalNarrative:'Synthetic fever case lasting three days.', answers:[], investigations:[], additionalNotes:'' }
const answer = (kind: FollowUpAnswer['kind'], text = '', details = ''): FollowUpAnswer => ({kind,text,details,includedInAssessment:false})
const result = (status: InvestigationResult['status'], findings = ''): InvestigationResult => ({status,findings,includedInAssessment:false})
const build = (input: Partial<BuildClinicalNarrativeInput> = {}) => buildClinicalNarrative({...base,...input})

test('original narrative is preserved',()=>assert.deepEqual(build(),{success:true,clinicalSummary:base.originalNarrative}))
for (const kind of ['yes','no','unknown'] as const) test('preserves '+kind+' answer context',()=>{
 const built=build({answers:[{question:'Any fever?',context:'General follow-up',answer:answer(kind)}]})
 assert.equal(built.success,true)
 if(built.success) assert.match(built.clinicalSummary,new RegExp('General follow-up.*Any fever.*Physician response: '+kind,'s'))
})
test('free text, details and notes are labelled',()=>{
 const built=build({answers:[{question:'When did it start?',context:'Diagnosis: possibility A',answer:answer('text','Yesterday','At home')}],additionalNotes:'No other notes.'})
 assert.equal(built.success,true)
 if(built.success) for(const value of ['Additional physician-provided information','Diagnosis: possibility A','Yesterday','At home','Additional physician-provided clinical notes','No other notes.']) assert.ok(built.clinicalSummary.includes(value))
})
test('excludes unanswered and cleared answers',()=>assert.deepEqual(build({answers:[{question:'Question?',context:'General',answer:answer('unanswered')}]}),{success:true,clinicalSummary:base.originalNarrative}))
test('includes only available non-empty physician investigation results',()=>{
 const built=build({investigations:[{name:'CBC',result:result('Result available','WBC 10')},{name:'X-ray',result:result('Ordered')},{name:'Culture',result:result('Result available','  ')}]})
 assert.equal(built.success,true)
 if(built.success){assert.match(built.clinicalSummary,/CBC.*WBC 10/s);assert.doesNotMatch(built.clinicalSummary,/X-ray|Culture/)}
})
test('last corrected duplicate answer replaces earlier answer',()=>{
 const built=build({answers:[{question:'Do you have pain?',context:'General',answer:answer('yes')},{question:'DO YOU HAVE PAIN?',context:'General',answer:answer('no')}]})
 assert.equal(built.success,true)
 if(built.success){assert.match(built.clinicalSummary,/Physician response: no/);assert.doesNotMatch(built.clinicalSummary,/response: yes/)}
})
test('rebuilds deterministically on every invocation',()=>{
 const input={answers:[{question:'Question?',context:'General',answer:answer('unknown')}]}
 assert.deepEqual(build(input),build(input))
 assert.deepEqual(build(),{success:true,clinicalSummary:base.originalNarrative})
})
test('rejects over-limit and invalid narrative without truncation',()=>{
 const long=build({additionalNotes:'x'.repeat(10000)})
 assert.equal(long.success,false)
 if(!long.success) assert.ok(long.issues.length)
 assert.equal(build({originalNarrative:'  '}).success,false)
})



test('cleared latest duplicate excludes earlier answer',()=>{
 const built=build({answers:[{question:'Any fever?',context:'General',answer:answer('yes')},{question:'ANY FEVER?',context:'General',answer:answer('unanswered')}]})
 assert.deepEqual(built,{success:true,clinicalSummary:base.originalNarrative})
})
test('AI assessment content is never sourced into additional facts',()=>{
 const built=build({additionalNotes:'Physician notes only.'})
 assert.equal(built.success,true)
 if(built.success){assert.doesNotMatch(built.clinicalSummary,/differential_diagnoses|clinical_reasoning|suggested_investigations/);assert.ok(built.clinicalSummary.includes('Physician notes only.'))}
})
test('does not include investigation recommendation metadata as a result',()=>{
 const built=build({investigations:[{name:'AI suggested panel',result:result('Ordered')}]})
 assert.deepEqual(built,{success:true,clinicalSummary:base.originalNarrative})
})
