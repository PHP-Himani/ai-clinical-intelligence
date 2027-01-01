import type { ComponentProps } from 'react'
import { Spinner } from './Spinner.tsx'

type ButtonProps = ComponentProps<'button'> & {
    variant?: 'primary' | 'secondary' | 'quiet'
    size?: 'sm' | 'md' | 'lg'
    loading?: boolean
}

export function Button({ variant = 'secondary', size = 'md', loading, disabled,
    type = 'button', className = '', children, ...props }: ButtonProps) {
    return <button {...props} type={type} disabled={disabled || loading} aria-busy={loading}
        className={'ui-button ' + className} data-variant={variant} data-size={size}>
        {loading && <Spinner />}{children}
    </button>
}
