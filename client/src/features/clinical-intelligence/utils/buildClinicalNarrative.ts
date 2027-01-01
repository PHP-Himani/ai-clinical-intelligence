import { request } from '../../../../../shared/clinical.ts'
import type { FollowUpAnswer, InvestigationResult } from '../types/workspace.types.ts'

export interface AnswerEntry {
    question: string
    context: string
    answer: FollowUpAnswer
}

export interface InvestigationEntry {
    name: string
    result: InvestigationResult
}

export interface BuildClinicalNarrativeInput {
    originalNarrative: string
    answers: readonly AnswerEntry[]
    investigations: readonly InvestigationEntry[]
    additionalNotes: string
}

export type NarrativeBuildResult =
    | { success: true, clinicalSummary: string }
    | { success: false, issues: string[] }

export function buildClinicalNarrative(input: BuildClinicalNarrativeInput): NarrativeBuildResult {
    const additions: string[] = []
    const uniqueAnswers = new Map<string, AnswerEntry>()
    for (const entry of input.answers) {
        const key = entry.question.trim().replace(/\s+/g, ' ').toLowerCase()
        uniqueAnswers.set(key, entry)
    }

    for (const { question, context, answer } of uniqueAnswers.values()) {
        if (answer.kind === 'unanswered') continue
        const value = answer.kind === 'text' ? answer.text.trim() : answer.kind
        const details = answer.details.trim()
        additions.push(`Follow-up answer (${context.trim()}): ${question.trim()}\nPhysician response: ${value}${details ? '\nAdditional details: ' + details : ''}`)
    }

    for (const { name, result } of input.investigations) {
        if (result.status !== 'Result available' || !result.findings.trim()) continue
        additions.push(`Investigation result entered by physician - ${name.trim()}: ${result.findings.trim()}`)
    }
    if (input.additionalNotes.trim()) additions.push(`Additional physician-provided clinical notes: ${input.additionalNotes.trim()}`)

    const originalNarrative = input.originalNarrative.trim()
    const clinicalSummary = additions.length
        ? originalNarrative + '\n\nAdditional physician-provided information:\n' + additions.join('\n\n')
        : originalNarrative
    const parsed = request.safeParse({ clinicalSummary })
    return parsed.success
        ? { success: true, clinicalSummary: parsed.data.clinicalSummary }
        : { success: false, issues: parsed.error.issues.map(issue => issue.message) }
}
