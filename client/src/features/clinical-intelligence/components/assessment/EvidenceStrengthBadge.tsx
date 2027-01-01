import type { Assessment } from '../../../../../../shared/clinical.ts'
import { Badge } from '../../../../components/ui/Badge.tsx'

type Strength = Assessment['differential_diagnoses'][number]['evidence_strength']

export function EvidenceStrengthBadge({ strength }: { strength: Strength }) {
    return <span className="flex flex-wrap items-center gap-2 text-sm">
        AI-assessed supporting clinical evidence
        <Badge>{strength}</Badge>
    </span>
}
