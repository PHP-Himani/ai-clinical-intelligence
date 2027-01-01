import type { ComponentProps } from 'react'
import { FilePlus2 } from 'lucide-react'
import { Button } from '../../../../components/ui/Button.tsx'
import { ClinicalNarrativeForm } from './ClinicalNarrativeForm.tsx'

type InputPanelProps = ComponentProps<typeof ClinicalNarrativeForm> & {
    reviewing: boolean
    startOver: () => void
}

export function ClinicalInputPanel({ reviewing, startOver, ...form }: InputPanelProps) {
    return <>
        {reviewing && <div className="panel-heading">
            <h2>Physician input</h2>
            <Button size="sm" onClick={startOver}><FilePlus2 aria-hidden="true" />New Case</Button>
        </div>}
        <ClinicalNarrativeForm {...form} />
    </>
}
