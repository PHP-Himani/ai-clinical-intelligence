import type { Assessment } from '../../../../../../shared/clinical.ts'
import { ClipboardList } from 'lucide-react'
import { Card } from '../../../../components/ui/Card.tsx'

type Overview = Pick<Assessment, 'patient_context' | 'clinical_summary'>

export function PatientOverview({ data }: { data: Overview }) {
    const { age, sex } = data.patient_context
    return <Card icon={ClipboardList} heading="Patient overview">
        <div className="flex flex-wrap gap-x-5">
            {age !== null && <span>Age: {age}</span>}
            {sex !== null && sex !== 'not_specified' && <span>Sex: {sex}</span>}
        </div>
        <h3>AI-generated clinical summary</h3>
        <p>{data.clinical_summary}</p>
    </Card>
}
