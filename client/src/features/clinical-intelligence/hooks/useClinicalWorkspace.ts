import { useState } from 'react'
import { useClinicalAssessment } from './useClinicalAssessment.ts'
import { useFollowUpQuestions } from './useFollowUpQuestions.ts'
import { useInvestigationResults } from './useInvestigationResults.ts'
import { buildClinicalNarrative } from '../utils/buildClinicalNarrative.ts'
import type { FollowUpAnswer, InvestigationResult } from '../types/workspace.types.ts'

const blankInvestigation: InvestigationResult = { status: '', findings: '', includedInAssessment: false }

export function useClinicalWorkspace() {
    const clinical = useClinicalAssessment()
    const data = clinical.lastSuccessfulAssessment?.response.data
    const [answers,setAnswers]=useState(()=>new Map<string,FollowUpAnswer>())
    const [results,setResults]=useState(()=>new Map<string,InvestigationResult>())
    const [notes,setNotes]=useState('')
    const follow=useFollowUpQuestions(data,answers,(id,value)=>setAnswers(current=>new Map(current).set(id,value)))
    const investigations=useInvestigationResults(data?.suggested_investigations ?? [],results,(key,value)=>setResults(current=>new Map(current).set(key,value)))

    function resetWorkspace(narrative='') {
        setAnswers(new Map()); setResults(new Map()); setNotes('')
        clinical.reset(narrative)
    }

    function construct() {
        const questions = data ? [
            ...follow.questionsFor(),
            ...data.differential_diagnoses.flatMap((_, index)=>follow.questionsFor(index))
        ] : []
        const unique = new Map<string,{question:string;context:string;answer:FollowUpAnswer}>()
        for (const item of questions) unique.set(item.id,{question:item.text,context:'General and diagnosis-specific follow-up',answer:answers.get(item.id) ?? item.answer})
        const investigationEntries = (data?.suggested_investigations ?? []).map((item,index)=>({
            name:item.name,
            result:results.get(item.name.trim().toLowerCase()+'|'+item.evaluates.trim().toLowerCase()+'|'+index) ??
                blankInvestigation
        }))
        return buildClinicalNarrative({originalNarrative:clinical.clinicalSummary,answers:[...unique.values()],investigations:investigationEntries,additionalNotes:notes})
    }

    const constructed=construct()
    const currentNarrative=constructed.success ? constructed.clinicalSummary : null
    const baseline=clinical.lastSuccessfulAssessment?.narrative ?? null
    const hasMeaningfulNewInformation=!!currentNarrative && currentNarrative!==baseline && !!baseline
    const refineAllowed=hasMeaningfulNewInformation && !clinical.busy && constructed.success
    function refineAssessment() {
        if (!refineAllowed || !currentNarrative) return
        return clinical.analyzeNarrative(currentNarrative)
    }

    const isStale = clinical.isStale || (!!currentNarrative && !!baseline && currentNarrative !== baseline)
    return {...clinical,isStale,data,follow,investigations,answers,results,notes,setNotes,resetWorkspace,
        refineAssessment,hasMeaningfulNewInformation,refineAllowed,constructedNarrative:currentNarrative,
        refinementFailed:clinical.status==='error' && !!baseline}
}
