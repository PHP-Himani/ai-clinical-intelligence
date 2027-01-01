import type { ComponentProps } from 'react'

type BadgeProps = ComponentProps<'span'> & { tone?: 'neutral' | 'positive' | 'warning' }

export function Badge({ tone = 'neutral', className = '', ...props }: BadgeProps) {
    return <span {...props} className={'ui-badge ' + className} data-tone={tone} />
}
