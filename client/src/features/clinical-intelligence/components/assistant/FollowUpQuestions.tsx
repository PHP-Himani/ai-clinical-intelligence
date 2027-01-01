import { List } from '../../../../components/ui/List.tsx'
import { Select } from '../../../../components/ui/Select.tsx'
import type { Assessment } from '../../../../../../shared/clinical.ts'
import { FollowUpProgress } from './FollowUpProgress.tsx'
import { FollowUpQuestionCard } from './FollowUpQuestionCard.tsx'
import { useEffect, useRef } from 'react'
import { Button } from '../../../../components/ui/Button.tsx'

interface Props {
    data: Assessment
    selected: number | undefined
    onSelect: (index: number | undefined) => void
    target: { index: number } | null
    follow: { questionsFor: (index?: number)=>ReturnType<ReturnType<typeof import('../../hooks/useFollowUpQuestions.ts')['useFollowUpQuestions']>['questionsFor']>, answered:number, pending:number }
}

export function FollowUpQuestions({ data, selected, onSelect, target, follow }: Props) {
    const { questionsFor, answered, pending } = follow
    const cards = (index?: number) => questionsFor(index).map(question =>
        <FollowUpQuestionCard key={question.id} {...question} />)
    const current = useRef<HTMLElement>(null)
    const diagnosis = selected === undefined ? undefined : data.differential_diagnoses[selected]
    useEffect(() => {
        if (!target) return
        current.current?.focus({ preventScroll: true })
        current.current?.scrollIntoView?.({ block: 'center' })
    }, [target])

    return <>
        <FollowUpProgress answered={answered} pending={pending} />
        {data.differential_diagnoses.some(item => item.follow_up_questions.length) &&
            <div className="assistant-controls mb-3">
                <Select label="Question focus" value={selected ?? ''} onChange={event => onSelect(
                        event.target.value === '' ? undefined : Number(event.target.value)
                    )}>
                    <option value="">General questions</option>
                    {data.differential_diagnoses.map((item, index) => item.follow_up_questions.length > 0 &&
                        <option key={index} value={index}>{index + 1}. {item.condition}</option>)}
                </Select>
            </div>}
        {diagnosis && <div className="assistant-controls">
            <section tabIndex={-1} ref={current} aria-label={'Questions for ' + diagnosis.condition}>
                <h3>Possible diagnosis: {diagnosis.condition}</h3>
                {cards(selected)}
            </section>
            <Button className="mt-3" size="sm" onClick={() => onSelect(undefined)}>Back to general questions</Button>
        </div>}
        <div className="general-questions" hidden={!!diagnosis}>
            <h3>General follow-up questions</h3>
            {!data.follow_up_questions.length && <p>No additional questions generated.</p>}
            {diagnosis ? <List items={data.follow_up_questions} /> : cards()}
        </div>
    </>
}
