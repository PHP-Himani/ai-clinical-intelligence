import type { ComponentProps } from 'react'
import { supportsBinaryAnswer } from '../../utils/normalizeQuestions.ts'
import { FollowUpAnswerInput } from './FollowUpAnswerInput.tsx'

type Props = Omit<ComponentProps<typeof FollowUpAnswerInput>, 'binary'> & {
    id: string
    text: string
}

export function FollowUpQuestionCard({ id, text, ...input }: Props) {
    return <fieldset className="min-w-0 mt-4 border border-line rounded-control p-3">
        <legend className="font-semibold text-heading px-1">{text}</legend>
        <FollowUpAnswerInput binary={supportsBinaryAnswer(id)} {...input} />
    </fieldset>
}
