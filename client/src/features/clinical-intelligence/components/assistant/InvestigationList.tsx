import type { Assessment } from '../../../../../../shared/clinical.ts'
import { InvestigationCard } from './InvestigationCard.tsx'

export function InvestigationList({ items, state }: { items: Assessment['suggested_investigations']; state: {available:number;entries:ReturnType<typeof import('../../hooks/useInvestigationResults.ts')['useInvestigationResults']>['entries']} }) {
    const { available, entries } = state
    return <>
        <h3>Suggested investigations</h3>
        {!items.length ? <p>No investigations suggested.</p> :
            <div className="assistant-controls">
                <p aria-live="polite" className="font-semibold">Available results: {available} of {items.length}</p>
                <small>Local annotations only. Selecting Ordered does not place a hospital order.
                    A new assessment clears these drafts.</small>
            </div>}
        {items.map((item, index) =>
            <InvestigationCard key={index + item.name} item={item} {...entries[index]} />)}
    </>
}
