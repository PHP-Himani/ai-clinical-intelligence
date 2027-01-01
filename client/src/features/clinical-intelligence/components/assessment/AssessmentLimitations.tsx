import type { Assessment } from '../../../../../../shared/clinical.ts'
import { List } from '../../../../components/ui/List.tsx'
import { Card } from '../../../../components/ui/Card.tsx'
import { ShieldCheck } from 'lucide-react'

export function AssessmentLimitations({ items }: { items: Assessment['limitations'] }) {
    return <Card icon={ShieldCheck} heading="AI limitations">
        <List items={items} />
        <p>AI-generated possibilities require independent physician review. This prototype has not been clinically validated.</p>
    </Card>
}
