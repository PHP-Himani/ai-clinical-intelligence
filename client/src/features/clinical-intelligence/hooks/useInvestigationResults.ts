import type { Assessment } from '../../../../../shared/clinical.ts'
import type { InvestigationResult } from '../types/workspace.types.ts'

const blank: InvestigationResult = { status: '', findings: '', includedInAssessment: false }
export function isResultReady(result: InvestigationResult) {
    return result.status === 'Result available' && result.findings.trim().length > 0
}
export function useInvestigationResults(items: Assessment['suggested_investigations'], results: Map<string, InvestigationResult>, onUpdate: (key: string, value: InvestigationResult)=>void) {
    const keyFor = (item: Assessment['suggested_investigations'][number], index: number) => item.name.trim().toLowerCase()+'|'+item.evaluates.trim().toLowerCase()+'|'+index
    const entries=items.map((item,index)=>{
        const key=keyFor(item,index), result=results.get(key) ?? blank
        const update=(changes:Partial<InvestigationResult>)=>onUpdate(key,{...result,...changes,includedInAssessment:false})
        return {result,onStatus:(status:InvestigationResult['status'])=>update({status}),onFindings:(findings:string)=>update({findings}),onClear:()=>onUpdate(key,blank)}
    })
    return {entries,available:entries.filter(entry=>isResultReady(entry.result)).length}
}
