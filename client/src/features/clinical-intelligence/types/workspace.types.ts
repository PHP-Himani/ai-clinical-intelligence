import type { ClinicalResponse } from '../api/clinical.api.ts'

export interface AssessmentSnapshot {
    readonly narrative: string
    readonly response: ClinicalResponse
}

export type AssessmentLifecycle =
    | { status: 'idle' }
    | { status: 'analyzing' | 'refining' }
    | { status: 'success' }
    | { status: 'error', message: string, validation: boolean }

export interface WorkspaceState {
    clinicalSummary: string
    lastSubmittedNarrative: string | null
    lastSuccessfulAssessment: AssessmentSnapshot | null
    lifecycle: AssessmentLifecycle
}

export interface FollowUpQuestion {
    id: string
    sources: { diagnosisIndex: number | undefined, text: string }[]
}

export interface FollowUpAnswer {
    kind: 'unanswered' | 'yes' | 'no' | 'unknown' | 'text'
    text: string
    details: string
    includedInAssessment: boolean
}

export const investigationStatuses = ['Not done', 'Ordered', 'Result available', 'Not indicated'] as const

export interface InvestigationResult {
    status: typeof investigationStatuses[number] | ''
    findings: string
    includedInAssessment: boolean
}
