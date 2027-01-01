import { Button } from '../../../../components/ui/Button.tsx'
import { Textarea } from '../../../../components/ui/Textarea.tsx'
import type { FollowUpAnswer } from '../../types/workspace.types.ts'

interface Props {
    binary: boolean
    answer: FollowUpAnswer
    onChange: (answer: FollowUpAnswer) => void
    onClear: () => void
}

export function FollowUpAnswerInput({ binary, answer, onChange, onClear }: Props) {
    const choices = binary ? ['yes', 'no', 'unknown'] as const : ['unknown'] as const
    return <div className="assistant-controls grid gap-2 mt-2">
        <div className="flex gap-1 flex-wrap">
            {choices.map(choice =>
                <Button key={choice} size="sm" aria-pressed={answer.kind === choice}
                    variant={answer.kind === choice ? 'primary' : 'secondary'}
                    disabled={!!answer.text.trim()}
                    onClick={() => onChange({ ...answer, kind: answer.kind === choice ? 'unanswered' : choice })}>
                    {choice.charAt(0).toUpperCase() + choice.slice(1)}
                </Button>)}
        </div>
        <Textarea label="Free-text answer" rows={2} density="compact" autoComplete="off"
            placeholder="Type to replace a selection" value={answer.text}
            onChange={event => {
                const text = event.target.value
                onChange({ ...answer, text, kind: text.trim() ? 'text' : 'unanswered' })
            }} />
        <details>
            <summary>Additional details (optional){answer.details.trim() && ' \u00b7 Added'}</summary>
            <Textarea label="Additional details" rows={2} density="compact" autoComplete="off"
                value={answer.details} onChange={event => onChange({ ...answer, details: event.target.value })} />
        </details>
        <div className="flex flex-wrap items-center justify-between gap-1">
            <small>{answer.kind === 'unanswered' ? 'Unanswered' :
                answer.includedInAssessment ? 'Included in assessment' : 'Answered \u00b7 Not included in assessment'}</small>
            <Button variant="quiet" size="sm" onClick={onClear}
                disabled={answer.kind === 'unanswered' && !answer.text && !answer.details}>Clear answer</Button>
        </div>
    </div>
}
