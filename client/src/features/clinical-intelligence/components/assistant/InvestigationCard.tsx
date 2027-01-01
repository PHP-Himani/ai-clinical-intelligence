import type { Assessment } from '../../../../../../shared/clinical.ts'
import type { ComponentProps } from 'react'
import { Accordion } from '../../../../components/ui/Accordion.tsx'
import { InvestigationResultInput } from './InvestigationResultInput.tsx'

type Props = ComponentProps<typeof InvestigationResultInput> & {
    item: Assessment['suggested_investigations'][number]
}

export function InvestigationCard({ item, ...input }: Props) {
    return <article className="border border-line rounded-control px-3 mt-2">
        <Accordion heading={item.name}>
            <p><strong>Reason</strong> {item.reason}</p>
            <p><strong>Evaluates</strong> {item.evaluates}</p>
            <p><strong>Limitations</strong> {item.limitations}</p>
            <InvestigationResultInput {...input} />
        </Accordion>
    </article>
}
