import type { ComponentProps } from 'react'
import { Field, type FieldOptions } from './Field.tsx'

export function Select({ label, hint, error, density, ...props }: ComponentProps<'select'> & FieldOptions) {
    return <Field label={label} hint={hint} error={error} density={density}
        id={props.id} required={props.required} describedBy={props['aria-describedby']} invalid={props['aria-invalid']}
        control={attributes => <select {...props} {...attributes} />} />
}
