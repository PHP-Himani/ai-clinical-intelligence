import type { ComponentProps } from 'react'
import type { LucideIcon } from 'lucide-react'

type CardProps = ComponentProps<'article'> & {
    heading: string
    icon: LucideIcon
    tone?: 'neutral' | 'warning' | 'danger'
    size?: 'sm' | 'md'
}

export function Card({ heading, icon: Icon, children, tone = 'neutral', size = 'md', className = '', ...props }: CardProps) {
    return <article {...props} className={'panel ' + className} data-tone={tone} data-size={size}>
        <h2><Icon aria-hidden="true" />{heading}</h2>{children}
    </article>
}
