import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'

interface Tab {
    label: string
    content: ReactNode
    disabled?: boolean
}

interface TabsProps {
    label: string
    items: Tab[]
    selected?: number
    onSelect?: (index: number) => void
}

export function Tabs({ label, items, selected, onSelect }: TabsProps) {
    const id = useId()
    const buttons = useRef<(HTMLButtonElement | null)[]>([])
    const [internal, setInternal] = useState(0)
    const choice = selected ?? internal

    function setSelected(index: number) {
        if (selected === undefined) setInternal(index)
        onSelect?.(index)
    }

    const enabled = items.map((_, index) => index).filter(index => !items[index].disabled)
    const active = enabled.includes(choice) ? choice : enabled[0]

    function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
        const position = enabled.indexOf(index)
        const count = enabled.length
        let next: number
        switch (event.key) {
            case 'ArrowRight': next = enabled[(position + 1) % count]; break
            case 'ArrowLeft': next = enabled[(position + count - 1) % count]; break
            case 'Home': next = enabled[0]; break
            case 'End': next = enabled[count - 1]; break
            default: return
        }
        event.preventDefault()
        setSelected(next)
        buttons.current[next]?.focus()
    }

    return <div className="ui-tabs">
        <div role="tablist" aria-label={label}>
            {items.map(({ label, disabled }, index) =>
                <button type="button" role="tab" key={index} id={id + '-tab-' + index}
                    ref={node => { buttons.current[index] = node }}
                    aria-selected={active === index} aria-controls={id + '-panel-' + index}
                    tabIndex={active === index ? 0 : -1} disabled={disabled}
                    onClick={() => setSelected(index)} onKeyDown={event => navigate(event, index)}>
                    {label}
                </button>)}
        </div>
        {items.map(({ content }, index) =>
            <div key={index} role="tabpanel" id={id + '-panel-' + index}
                aria-labelledby={id + '-tab-' + index} tabIndex={0} hidden={active !== index}>
                {content}
            </div>)}
    </div>
}
