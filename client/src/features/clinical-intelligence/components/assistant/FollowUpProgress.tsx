export function FollowUpProgress({ answered, pending }: { answered: number, pending: number }) {
    if (!answered && !pending) return null
    return <div className="assistant-controls mb-3">
        <p aria-live="polite" className="font-semibold">All questions &middot; {answered} answered &middot; {pending} pending</p>
        <small>Physician drafts stay in memory. Analysis uses only the narrative. A new assessment clears drafts.</small>
    </div>
}
