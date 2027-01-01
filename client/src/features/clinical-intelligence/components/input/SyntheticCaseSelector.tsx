import { FlaskConical } from 'lucide-react'
import { Button } from '../../../../components/ui/Button.tsx'
import { syntheticCases } from '../../constants/syntheticCases.ts'

interface SyntheticCaseSelectorProps {
    value: string
    onSelect: (summary: string) => void
}

export function SyntheticCaseSelector({ value, onSelect }: SyntheticCaseSelectorProps) {
    return <fieldset className="case-selector">
        <legend>
            <span className="flex items-center gap-2">
                <FlaskConical size={16} aria-hidden="true" />Try a synthetic case
            </span>
        </legend>
        <div className="flex flex-wrap gap-2">
            {syntheticCases.map(({ label, clinicalSummary }) =>
                <Button key={label} size="sm" aria-pressed={value === clinicalSummary}
                    onClick={() => onSelect(clinicalSummary)}>
                    {label}
                </Button>)}
        </div>
    </fieldset>
}
