import type { ReactNode } from 'react'
import { Tabs } from '../../../../components/ui/Tabs.tsx'

interface Props {
    questions: ReactNode
    investigations: ReactNode
    selected: number
    onSelect: (index: number) => void
}

export function AssistantTabs({ questions, investigations, selected, onSelect }: Props) {
    return <Tabs label="Clinical assistant" selected={selected} onSelect={onSelect} items={[
        { label: 'Follow-up Questions', content: questions },
        { label: 'Investigations', content: investigations }
    ]} />
}
