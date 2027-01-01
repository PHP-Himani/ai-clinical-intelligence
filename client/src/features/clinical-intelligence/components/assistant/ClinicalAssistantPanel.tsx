import type { Assessment } from '../../../../../../shared/clinical.ts'
import type { useFollowUpQuestions } from '../../hooks/useFollowUpQuestions.ts'
import type { useInvestigationResults } from '../../hooks/useInvestigationResults.ts'
import { useState } from 'react'
import { AssistantTabs } from './AssistantTabs.tsx'
import { FollowUpQuestions } from './FollowUpQuestions.tsx'
import { AdditionalClinicalNotes } from './AdditionalClinicalNotes.tsx'
import { RefineAssessmentButton } from './RefineAssessmentButton.tsx'
import { InvestigationList } from './InvestigationList.tsx'

interface Props {
    data: Assessment
    target: { index: number } | null
    follow: ReturnType<typeof useFollowUpQuestions>
    investigationState: ReturnType<typeof useInvestigationResults>
    notes: string
    setNotes: (value:string)=>void
    refineAssessment: ()=>void | Promise<void>
    refineAllowed: boolean
    refining: boolean
    refinementError: string
}

export function ClinicalAssistantPanel({ data, target, follow, investigationState, notes, setNotes, refineAssessment, refineAllowed, refining, refinementError }: Props) {
    const [view, setView] = useState({ data, target, tab: 0, diagnosis: target?.index })
    // A new assessment or an explicit card action starts on the questions tab.
    if (view.data !== data || view.target !== target) {
        setView({ data, target, tab: 0, diagnosis: target?.index })
    }

    return <div className="panel assistant-content" data-size="sm" data-report-part>
        <p className="text-sm text-muted mb-2">AI suggestions for physician review. Only the physician decides what to ask or order.</p>
        <AdditionalClinicalNotes value={notes} onChange={setNotes} />
        <RefineAssessmentButton allowed={refineAllowed} busy={refining} onRefine={()=>{void refineAssessment()}} />

        <AssistantTabs selected={view.tab} onSelect={tab => setView({ ...view, tab })}
            questions={<FollowUpQuestions data={data} selected={view.diagnosis} target={target} follow={follow}
                onSelect={diagnosis => setView({ ...view, diagnosis })} />}
            investigations={<InvestigationList items={data.suggested_investigations} state={investigationState} />} />
    </div>
}
