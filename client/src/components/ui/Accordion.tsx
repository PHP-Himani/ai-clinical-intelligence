import { useId, useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'

interface AccordionProps {
    heading: string
    children: ReactNode
    defaultOpen?: boolean
    disabled?: boolean
}

export function Accordion({ heading, children, defaultOpen = false, disabled }: AccordionProps) {
    const id = useId()
    const [open, setOpen] = useState(defaultOpen)
    return <div className="ui-accordion">
        <h3>
            <button type="button" id={id} aria-expanded={open} aria-controls={id + '-body'}
                disabled={disabled} onClick={() => setOpen(value => !value)}>
                {heading}<ChevronDown size={17} aria-hidden="true" />
            </button>
        </h3>
        <div role="region" id={id + '-body'} aria-labelledby={id} hidden={!open}>{children}</div>
    </div>
}
