import { useId, type AriaAttributes, type ReactNode } from 'react'

export interface FieldOptions {
    label: ReactNode
    hint?: ReactNode
    error?: string
    density?: 'compact' | 'normal'
}

interface FieldProps extends FieldOptions {
    id?: string
    required?: boolean
    describedBy?: string
    invalid?: AriaAttributes['aria-invalid']
    control: (attributes: AriaAttributes & { id: string }) => ReactNode
}

export function Field({ label, id, hint, error, describedBy, invalid, required, density = 'normal', control }: FieldProps) {
    const generated = useId()
    const fieldId = id ?? generated
    const descriptions = [describedBy, hint && fieldId + '-hint', error && fieldId + '-error'].filter(Boolean)
    return <div className="ui-field" data-density={density}>
        <label htmlFor={fieldId}>{label}{required && <span aria-hidden="true" className="text-danger"> *</span>}</label>
        {control({
            id: fieldId,
            'aria-invalid': error ? true : invalid,
            'aria-describedby': descriptions.join(' ') || undefined
        })}
        {hint && <small id={fieldId + '-hint'}>{hint}</small>}
        {error && <small className="text-danger" id={fieldId + '-error'} role="alert">{error}</small>}
    </div>
}
