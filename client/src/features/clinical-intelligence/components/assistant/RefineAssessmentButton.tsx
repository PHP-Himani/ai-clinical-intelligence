import { Button } from '../../../../components/ui/Button.tsx'
import { Spinner } from '../../../../components/ui/Spinner.tsx'

interface Props { allowed:boolean, busy:boolean, onRefine:()=>void }
export function RefineAssessmentButton({allowed,busy,onRefine}:Props) {
    return <div className="grid gap-2">
        <Button variant="primary" disabled={!allowed || busy} onClick={onRefine} aria-describedby="refinement-state">
            {busy && <Spinner />}{busy ? 'Refining assessment...' : 'Refine Assessment'}
        </Button>
        <p id="refinement-state" aria-live="polite" className="text-sm text-muted">
            {busy ? 'The previous assessment remains visible while this request runs.'
                : allowed ? 'New physician information is pending analysis.'
                : 'No valid new physician information is pending analysis.'}
        </p>
    </div>
}
