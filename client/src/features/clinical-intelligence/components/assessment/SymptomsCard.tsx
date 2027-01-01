import type { Assessment } from '../../../../../../shared/clinical.ts'
import { ScanText } from 'lucide-react'
import { Card } from '../../../../components/ui/Card.tsx'

type Symptoms = Assessment['symptoms_extracted']

const groups = [
    ['primary', 'Primary symptoms'],
    ['associated', 'Associated symptoms'],
    ['negative', 'Explicitly denied symptoms']
] as const

export function SymptomsCard({ symptoms }: { symptoms: Symptoms }) {
    return <Card icon={ScanText} heading="Extracted symptoms">
        {groups.every(([key]) => !symptoms[key].length) && <p>No symptoms extracted.</p>}
        {groups.map(([key, label]) => symptoms[key].length > 0 &&
            <section key={key} aria-label={label}>
                <h3>{label}</h3>
                <ul>{symptoms[key].map(({ name, duration, severity }, index) =>
                    <li key={index}>
                        {name}
                        {duration && <span className="block text-sm">Duration: {duration}</span>}
                        {severity && <span className="block text-sm">Severity: {severity}</span>}
                    </li>
                )}</ul>
            </section>
        )}
    </Card>
}
