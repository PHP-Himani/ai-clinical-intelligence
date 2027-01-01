import type { Assessment } from '../../../../../../shared/clinical.ts'
import { List } from '../../../../components/ui/List.tsx'
import { Card } from '../../../../components/ui/Card.tsx'
import { Eye } from 'lucide-react'

export function ClinicalConsiderations({ items }: { items: Assessment['clinical_considerations'] }) {
    return <Card icon={Eye} heading="Clinical considerations">
        {items.length ? <>
            <p className="text-sm mb-2">AI suggestions for physician review. These do not document orders or completed treatment.</p>
            <List items={items} />
        </> : <p>No additional considerations generated.</p>}
    </Card>
}
