import type { Assessment } from '../../../../../../shared/clinical.ts'
import { Activity } from 'lucide-react'
import { Card } from '../../../../components/ui/Card.tsx'

type Urgency = Assessment['urgency_assessment']

const notices = {
    emergency: { tone: 'danger', message: 'Immediate emergency assessment required.' },
    urgent: { tone: 'warning', message: 'Prompt medical assessment recommended.' },
    routine: { tone: 'neutral', message: 'Routine classification does not rule out serious illness.' },
    insufficient_information: { tone: 'warning', message: 'Insufficient information to assess urgency safely.' }
} as const satisfies Record<Urgency['level'], { tone: string, message: string }>

export function UrgencyBanner({ urgency }: { urgency: Urgency }) {
    const { tone, message } = notices[urgency.level]
    return <Card icon={Activity} size="sm" tone={tone} className="clinical-safety"
        heading={'Urgency \u00b7 ' + urgency.level.replaceAll('_', ' ')}>
        <strong>{message}</strong>
        <p>{urgency.reason}</p>
        <p className="font-semibold">AI-generated assessment. Physician review required.</p>
    </Card>
}
