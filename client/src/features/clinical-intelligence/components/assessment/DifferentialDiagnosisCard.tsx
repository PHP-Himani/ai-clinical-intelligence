import type { Assessment } from '../../../../../../shared/clinical.ts'
import { Accordion } from '../../../../components/ui/Accordion.tsx'
import { Button } from '../../../../components/ui/Button.tsx'
import { List } from '../../../../components/ui/List.tsx'
import { EvidenceStrengthBadge } from './EvidenceStrengthBadge.tsx'

interface Props {
    item: Assessment['differential_diagnoses'][number]
    index: number
    onTarget: (index: number) => void
}

export function DifferentialDiagnosisCard({ item, index, onTarget }: Props) {
    const findings = [
        ['Supporting findings', item.supporting_findings],
        ['Contradictory findings', item.contradictory_findings],
        ['Missing findings', item.missing_findings]
    ] as const

    return <article className="panel diagnosis-card">
        <Accordion heading={index + 1 + '. ' + item.condition} defaultOpen={index === 0}>
            <p>{item.clinical_reasoning}</p>
            {findings.map(([label, items]) => <div key={label}>
                <h4 className="font-semibold mt-3">{label}</h4>
                {items.length ? <List items={items} /> : <p>None listed by the AI.</p>}
            </div>)}
            {findings.some(([, items]) => !items.length) &&
                <p className="text-muted">An empty list does not rule this diagnosis in or out.</p>}
            <List label="Alternatives" items={item.alternatives} />
            <List label="Diagnosis-specific questions" items={item.follow_up_questions} />
            {item.follow_up_questions.length > 0 &&
                <Button size="sm" className="actions mt-3" onClick={() => onTarget(index)}>
                    Answer Targeted Questions
                </Button>}
        </Accordion>
        <EvidenceStrengthBadge strength={item.evidence_strength} />
    </article>
}
