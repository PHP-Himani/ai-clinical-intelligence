import type { Assessment } from '../../../../../shared/clinical.ts'
import type { FollowUpQuestion } from '../types/workspace.types.ts'

export function normalizeQuestions(data: Assessment) {
    const registry = new Map<string, FollowUpQuestion>()

    function add(text: string, diagnosisIndex?: number) {
        const id = text.trim().replace(/\s+/g, ' ').toLowerCase()
        const question: FollowUpQuestion = registry.get(id) ?? { id, sources: [] }
        question.sources.push({ diagnosisIndex, text })
        registry.set(id, question)
    }

    data.follow_up_questions.forEach(text => add(text))
    data.differential_diagnoses.forEach((diagnosis, index) =>
        diagnosis.follow_up_questions.forEach(text => add(text, index)))
    return [...registry.values()]
}

// Offer shortcuts only for simple polar questions. All others retain free text.
export function supportsBinaryAnswer(id: string) {
    return /^(?:is there|are there|does (?:the patient|he|she) have|do (?:you|they) have|has (?:the patient|he|she) had|is (?:the patient|he|she)|are you) [a-z0-9 -]+\?$/.test(id)
        && !/\b(?:or|and|what|when|where|why|which|how|who|not|no)\b/.test(id)
}
