import { useEffect, useRef } from 'react'
import { Spinner } from '../../../components/ui/Spinner.tsx'
import { RotateCw } from 'lucide-react'
import { RequestFeedback } from '../../../components/feedback/RequestFeedback.tsx'
import { Alert } from '../../../components/ui/Alert.tsx'
import { Button } from '../../../components/ui/Button.tsx'
import { ClinicalWorkspace } from '../components/ClinicalWorkspace.tsx'
import { ClinicalInputPanel } from '../components/input/ClinicalInputPanel.tsx'
import { useClinicalWorkspace } from '../hooks/useClinicalWorkspace.ts'

export function ClinicalIntelligencePage() {
    const {
        clinicalSummary, lastSuccessfulAssessment: snapshot, status, busy, isStale, error,
        validationError, alert, change, analyze, cancel, resetWorkspace:reset, follow, investigations, retry, canRetry, notes, setNotes, refineAssessment, refineAllowed, refinementFailed
    } = useClinicalWorkspace()
    const heading = useRef<HTMLHeadingElement>(null)

    useEffect(() => {
        if (snapshot) heading.current?.scrollIntoView?.({ block: 'start' })
    }, [snapshot])

    function startOver() {
        reset()
        window.scrollTo(0, 0)
    }

    return <div className={snapshot ? 'clinical-review' : 'clinical-entry'}>
        <div className="intro">
            <h1 ref={heading}>Clinical workspace</h1>
            {!snapshot && <p>Enter a synthetic case to generate a structured clinical assessment.</p>}
        </div>
        {alert && <Alert tone="danger" className="mb-5">
            <strong>Possible emergency &middot; independent phrase check</strong>
            <p>{alert} If present, seek immediate emergency assessment. Do not wait for AI.</p>
        </Alert>}
        <ClinicalWorkspace snapshot={snapshot} stale={isStale} previous={status !== 'success' || isStale} follow={follow} investigationState={investigations} notes={notes} setNotes={setNotes} refineAssessment={refineAssessment} refineAllowed={refineAllowed} refining={status==='refining'} refinementError={refinementFailed ? error || validationError : ''}>
            <ClinicalInputPanel reviewing={!!snapshot} startOver={startOver}
                clinicalSummary={clinicalSummary} busy={busy} validationError={validationError}
                change={change} replaceCase={reset} analyze={analyze} cancel={cancel} />
            <div aria-live="polite" className="pending mt-3">
                {status === 'refining'
                    ? <div role="status" className="flex items-center gap-2"><Spinner />Updating assessment...</div>
                    : <RequestFeedback busy={busy} error={error} loadingMessage="Reviewing clinical notes..." />}
                {canRetry && <Button className="mt-2" onClick={retry}>
                    <RotateCw aria-hidden="true" />Retry
                </Button>}
            </div>
        </ClinicalWorkspace>
    </div>
}
