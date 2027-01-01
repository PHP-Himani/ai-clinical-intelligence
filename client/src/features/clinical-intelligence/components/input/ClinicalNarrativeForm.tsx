import { useRef } from 'react'
import { Eraser, ShieldCheck, Sparkles, X } from 'lucide-react'
import { request } from '../../../../../../shared/clinical.ts'
import { Accordion } from '../../../../components/ui/Accordion.tsx'
import { Button } from '../../../../components/ui/Button.tsx'
import { Textarea } from '../../../../components/ui/Textarea.tsx'
import { SyntheticCaseSelector } from './SyntheticCaseSelector.tsx'

const { minLength, maxLength } = request.shape.clinicalSummary

interface ClinicalNarrativeFormProps {
    clinicalSummary: string
    busy: boolean
    validationError: string
    change: (summary: string) => void
    replaceCase: (summary: string) => void
    analyze: () => Promise<void>
    cancel: () => void
}

export function ClinicalNarrativeForm({
    clinicalSummary, busy, validationError, change, replaceCase, analyze, cancel
}: ClinicalNarrativeFormProps) {
    const editor = useRef<HTMLTextAreaElement>(null)
    const length = clinicalSummary.trim().length

    function replace(summary: string) {
        replaceCase(summary)
        editor.current?.focus()
    }

    return <form className="panel narrative-form" autoComplete="off" noValidate onSubmit={event => {
        event.preventDefault()
        void analyze()
    }}>
        <SyntheticCaseSelector value={clinicalSummary} onSelect={replace} />
        <Textarea ref={editor} label="Clinical narrative" required rows={9}
            value={clinicalSummary} onChange={event => change(event.target.value)}
            placeholder="Describe the presenting symptoms, onset and duration. Include relevant history, vital signs and test results if known."
            error={validationError}
            hint={<span className="flex flex-wrap justify-between gap-2">
                {minLength !== null && <span>Minimum {minLength} characters</span>}
                <span className={maxLength !== null && length > maxLength ? 'text-danger' : 'tabular-nums'}>
                    {length}{maxLength !== null && ' / ' + maxLength} characters
                </span>
            </span>} />
        <Accordion heading="What should I include?">
            Include age and sex only if documented. Describe symptom severity and any relevant observations.
            Distinguish symptoms explicitly denied from details that were never reported.
        </Accordion>
        <div className="narrative-actions">
            <small className="flex gap-2 items-start">
                <ShieldCheck size={17} className="shrink-0" aria-hidden="true" />
                Synthetic data only. Notes are sent to Groq. Never include identifiers.
            </small>
            <div className="flex gap-2">
                {busy
                    ? <Button onClick={cancel}><X aria-hidden="true" />Cancel</Button>
                    : <Button variant="quiet" onClick={() => replace('')}>
                        <Eraser aria-hidden="true" />Clear
                    </Button>}
                <Button type="submit" variant="primary" size="lg" loading={busy}>
                    {!busy && <Sparkles aria-hidden="true" />}
                    {busy ? 'Analyzing...' : 'Analyze Case'}
                </Button>
            </div>
        </div>
    </form>
}
