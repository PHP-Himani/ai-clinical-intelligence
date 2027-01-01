import { useMemo } from 'react'
import type { Assessment } from '../../../../../shared/clinical.ts'
import type { FollowUpAnswer } from '../types/workspace.types.ts'
import { normalizeQuestions } from '../utils/normalizeQuestions.ts'

const empty: FollowUpAnswer = { kind: 'unanswered', text: '', details: '', includedInAssessment: false }
export function useFollowUpQuestions(data: Assessment | undefined, answers: Map<string, FollowUpAnswer>, onUpdate: (id: string, answer: FollowUpAnswer) => void) {
    const registry = useMemo(() => data ? normalizeQuestions(data) : [], [data])
    const reconciled = new Map(registry.map(question=>[question.id,question]))
    for (const [id,answer] of answers) if (answer.kind !== 'unanswered' && !reconciled.has(id)) reconciled.set(id,{id,sources:[]})
    const questionsFor = (index?: number) => [...reconciled.values()].flatMap(({id,sources}) => {
        const source = sources.find(item => item.diagnosisIndex === index)
        const answer = answers.get(id) ?? empty
        if (!source && !(index === undefined && answer.kind !== 'unanswered')) return []
        return [{id,text:source?.text ?? id,answer,onChange:(next:FollowUpAnswer)=>onUpdate(id,next),onClear:()=>onUpdate(id,empty)}]
    })
    const answered = [...answers.values()].filter(value=>value.kind!=='unanswered').length
    return {questionsFor,answered,pending:Math.max(0,registry.length-answered)}
}
