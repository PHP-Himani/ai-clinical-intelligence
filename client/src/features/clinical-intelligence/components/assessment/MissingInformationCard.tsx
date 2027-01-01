import type { Assessment } from '../../../../../../shared/clinical.ts'
import { FileQuestion } from 'lucide-react'
import { Card } from '../../../../components/ui/Card.tsx'
import { List } from '../../../../components/ui/List.tsx'

type Missing = Assessment['symptoms_extracted']['missing_information']

export function MissingInformationCard({ items }: { items: Missing }) {
    if (!items.length) return null
    return <Card icon={FileQuestion} heading="Missing information">
        <List items={items} />
    </Card>
}
