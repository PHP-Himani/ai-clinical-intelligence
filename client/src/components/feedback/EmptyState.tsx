import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

interface EmptyStateProps {
    icon: LucideIcon
    title: string
    description: ReactNode
    children?: ReactNode
}

export function EmptyState({ icon: Icon, title, description, children }: EmptyStateProps) {
    return <div className="empty">
        <div className="art"><Icon aria-hidden="true" /></div>
        <h3>{title}</h3>
        <p>{description}</p>
        {children}
    </div>
}
