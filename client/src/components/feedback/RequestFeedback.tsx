import type { ReactNode } from 'react'
import { Alert } from '../ui/Alert.tsx'
import { Spinner } from '../ui/Spinner.tsx'

interface RequestFeedbackProps {
    busy: boolean
    error: string
    loadingMessage: string
    children?: ReactNode
}

export function RequestFeedback({ busy, error, loadingMessage, children }: RequestFeedbackProps) {
    if (error) return <Alert tone="danger">{error}</Alert>
    if (!busy) return children
    return <div role="status">
        <div className="flex items-center gap-2"><Spinner />{loadingMessage}</div>
        {[1, 2, 3].map(i => <div key={i} aria-hidden="true" className="h-20 bg-subtle rounded-xl mt-4 motion-safe:animate-pulse" />)}
    </div>
}
