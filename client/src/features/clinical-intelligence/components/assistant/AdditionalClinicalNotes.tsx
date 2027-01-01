import { Textarea } from '../../../../components/ui/Textarea.tsx'

export function AdditionalClinicalNotes({ value, onChange }: { value: string, onChange: (value:string)=>void }) {
    return <Textarea label="Additional clinical notes" rows={3} value={value}
        onChange={event=>onChange(event.target.value)}
        hint="Physician-provided information is included only after you refine the assessment." />
}
