import type { ComponentProps } from 'react'
import { Field, type FieldOptions } from './Field.tsx'

export function Textarea({ label, hint, error, density, ...props }: ComponentProps<'textarea'> & FieldOptions) {
    return <Field label={label} hint={hint} error={error} density={density}
        id={props.id} required={props.required} describedBy={props['aria-describedby']} invalid={props['aria-invalid']}
        control={attributes => <textarea {...props} {...attributes} />} />
}
