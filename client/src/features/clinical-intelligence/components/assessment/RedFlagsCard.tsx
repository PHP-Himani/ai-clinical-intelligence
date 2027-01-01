import type { Assessment } from '../../../../../../shared/clinical.ts'
import { TriangleAlert } from 'lucide-react'
import { Card } from '../../../../components/ui/Card.tsx'

type Flags = Assessment['urgency_assessment']['red_flags']

export function RedFlagsCard({ flags }: { flags: Flags }) {
    return <Card icon={TriangleAlert} heading="Red flags" size="sm" className="clinical-safety">
        <div className="grid gap-3 sm:grid-cols-2">
            {(['reported', 'check_for'] as const).map(status => {
                const items = flags.filter(flag => flag.status === status)
                if (!items.length) return null
                const label = status === 'reported' ? 'Reported red flags' : 'Check for'
                return <section key={status} aria-label={label}>
                    <h3 className={status === 'reported' ? 'mt-0 text-danger' : 'mt-0 text-warning'}>{label}</h3>
                    <ul>{items.map(({ sign, reason }, index) =>
                        <li key={index}><strong>{sign}</strong> &mdash; {reason}</li>
                    )}</ul>
                </section>
            })}
        </div>
        <p>Unreported warning signs cannot be ruled out.</p>
    </Card>
}
