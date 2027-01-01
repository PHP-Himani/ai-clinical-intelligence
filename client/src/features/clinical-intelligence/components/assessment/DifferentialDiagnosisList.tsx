import type { Assessment } from '../../../../../../shared/clinical.ts'
import { DifferentialDiagnosisCard } from './DifferentialDiagnosisCard.tsx'

interface Props {
    diagnoses: Assessment['differential_diagnoses']
    onTarget: (index: number) => void
}

export function DifferentialDiagnosisList({ diagnoses, onTarget }: Props) {
    return <section className="grid gap-2 min-w-0" aria-label="Differential diagnoses">
        <h2>Differential diagnoses &middot; possibilities only</h2>
        {!diagnoses.length && <p>Insufficient evidence for a differential.</p>}
        {diagnoses.map((item, index) =>
            <DifferentialDiagnosisCard key={index + item.condition} item={item} index={index} onTarget={onTarget} />
        )}
    </section>
}
