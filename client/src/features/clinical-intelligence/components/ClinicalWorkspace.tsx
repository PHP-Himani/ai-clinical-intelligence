import { useState, type ReactNode } from 'react'
import { Alert } from '../../../components/ui/Alert.tsx'
import type { useFollowUpQuestions } from '../hooks/useFollowUpQuestions.ts'
import type { useInvestigationResults } from '../hooks/useInvestigationResults.ts'
import type { AssessmentSnapshot } from '../types/workspace.types.ts'
import { AssessmentActions } from './AssessmentActions.tsx'
import { ClinicalAssessmentPanel } from './assessment/ClinicalAssessmentPanel.tsx'
import { ClinicalAssistantPanel } from './assistant/ClinicalAssistantPanel.tsx'

import { UrgencyBanner } from './assessment/UrgencyBanner.tsx'
import { RedFlagsCard } from './assessment/RedFlagsCard.tsx'

interface WorkspaceProps {
    snapshot: AssessmentSnapshot | null
    stale: boolean
    previous: boolean
    children: ReactNode
    follow: ReturnType<typeof useFollowUpQuestions>
    investigationState: ReturnType<typeof useInvestigationResults>
    notes:string
    setNotes:(value:string)=>void
    refineAssessment:()=>void | Promise<void>
    refineAllowed:boolean
    refining:boolean
    refinementError:string
}

export function ClinicalWorkspace({ snapshot, stale, previous, children, follow, investigationState, notes, setNotes, refineAssessment, refineAllowed, refining, refinementError }: WorkspaceProps) {
    const data = snapshot?.response.data
    const [target, setTarget] = useState<{ index: number, data: typeof data } | null>(null)
    if (target && target.data !== data) setTarget(null)
    return <div className="workspace" id={data ? 'report' : undefined}>
        {snapshot && previous && <Alert tone="warning" className="mb-4">
            <strong>Previous assessment</strong>
            {stale && <>
                <p>The narrative has changed. The previous assessment does not cover these edits.</p>
                <details className="mt-2">
                    <summary>Previously assessed narrative</summary>
                    <p className="whitespace-pre-wrap">{snapshot.narrative}</p>
                </details>
            </>}
        </Alert>}
        {data && <div data-report-part className="mb-4 grid gap-3" aria-live="polite">
            <UrgencyBanner urgency={data.urgency_assessment} />
            <RedFlagsCard flags={data.urgency_assessment.red_flags} />
        </div>}
        <div className={data ? 'clinical-panels' : undefined}>
            <section aria-label="Clinical input" className="clinical-input">{children}</section>
            {data && <>
                <section aria-label="AI assessment">
                    <div className="panel-heading">
                        <h2>{stale ? 'Previous AI assessment' : 'AI assessment'}</h2>
                        {!stale && <AssessmentActions />}
                    </div>
                    <ClinicalAssessmentPanel data={data} onTarget={index => setTarget({ index, data })} />
                </section>
                <aside aria-label="Clinical assistant">
                    <h2 className="panel-heading">{stale ? 'Previous clinical assistant suggestions' : 'Clinical assistant'}</h2>
                    <ClinicalAssistantPanel data={data} target={target} follow={follow} investigationState={investigationState} notes={notes} setNotes={setNotes} refineAssessment={refineAssessment} refineAllowed={refineAllowed} refining={refining} refinementError={refinementError} />
                </aside>
            </>}
        </div>
    </div>
}
