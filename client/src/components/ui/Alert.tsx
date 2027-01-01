import type { ComponentProps } from 'react'
import { Info, TriangleAlert } from 'lucide-react'

type AlertProps = ComponentProps<'div'> & { tone?: 'info' | 'warning' | 'danger' }

export function Alert({ tone = 'info', className = '', children, ...props }: AlertProps) {
    const Icon = tone === 'info' ? Info : TriangleAlert
    return <div role={tone === 'info' ? 'status' : 'alert'} {...props}
        className={'ui-alert ' + className} data-tone={tone}>
        <Icon size={20} aria-hidden="true" /><div>{children}</div>
    </div>
}
