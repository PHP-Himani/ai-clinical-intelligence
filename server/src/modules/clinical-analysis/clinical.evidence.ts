import { z } from 'zod/v4'
import type { Assessment } from '../../../../shared/clinical.ts'

type Field = 'supporting_findings' | 'contradictory_findings'
type Target = { index: number, field: Field, key: string, condition: string }

export interface EvidenceRequest {
    excerpts: string[]
    targets: Target[]
}

export function evidenceRequest(data: Assessment, summary: string, grounded: (value: string) => boolean): EvidenceRequest {
    const targets: Target[] = []
    data.differential_diagnoses.forEach((item, index) => {
        for (const field of ['supporting_findings', 'contradictory_findings'] as const) {
            if (item[field].some(value => !grounded(value))) {
                targets.push({ index, field, key: field + '_' + index, condition: item.condition })
            }
        }
    })
    // Keep negations and units with their observations. Never split decimal numbers.
    const excerpts = summary.split(/[;\n]+|[.!?](?=\s|$)/)
        .map(text => text.trim()).filter(text => text.length > 0 && text.length <= 1200)
    return { targets, excerpts }
}

export function selectionSchema(request: EvidenceRequest) {
    const ids = z.array(z.number().int().min(0).max(request.excerpts.length - 1)).max(10)
    return z.strictObject(Object.fromEntries(request.targets.map(target => [target.key, ids])))
}

export function applyEvidence(data: Assessment, request: EvidenceRequest, patch: unknown, grounded: (value: string) => boolean) {
    const result = selectionSchema(request).safeParse(patch)
    if (!result.success) return false
    for (const { index, field, key } of request.targets) {
        const item = data.differential_diagnoses[index]
        const verified = item[field].filter(grounded)
        const selected = result.data[key].map(id => request.excerpts[id])
        item[field] = [...new Set([...verified, ...selected])]
    }
    return true
}
