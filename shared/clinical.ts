import { z } from 'zod/v4'

const age = z.number().int().min(0).max(130)

const sex = z.enum(['male', 'female', 'other', 'not_specified'])

export const request = z.strictObject({
	clinicalSummary: z.string()
		.trim()
		.min(20, 'Please provide a detailed clinical summary.')
		.max(10000, 'Clinical summary is too long.')
}).refine(
	input => !/@|\b\d{10,}\b|\b(?:mrn|dob|patient name|address|phone)\s*[:#]/i
		.test(input.clinicalSummary),
	'Remove possible identifiers. Use synthetic notes only.'
)

const line = z.string().trim().min(1).max(1200)

const list = z.array(line).max(10)

const symptoms = z.array(z.strictObject({ name: line, duration: line.nullable(), severity: line.nullable() })).max(20)

const differential = z.strictObject({
	condition: line, clinical_reasoning: line, supporting_findings: list,
	contradictory_findings: list, missing_findings: list, alternatives: list,
	evidence_strength: z.enum(['limited', 'moderate', 'strong']), follow_up_questions: list
})

export const assessment = z.strictObject({
	clinical_summary: line, patient_context: z.strictObject({ age: age.nullable(), sex: sex.nullable() }),
	symptoms_extracted: z.strictObject({ primary: symptoms, associated: symptoms, negative: symptoms, missing_information: list }),
	differential_diagnoses: z.array(differential).max(5), follow_up_questions: list,
	urgency_assessment: z.strictObject({
		level: z.enum(['emergency', 'urgent', 'routine', 'insufficient_information']), reason: line,
		red_flags: z.array(z.strictObject({ sign: line, reason: line, status: z.enum(['reported', 'check_for']) })).max(10)
	}),
	suggested_investigations: z.array(z.strictObject({ name: line, reason: line, evaluates: line, limitations: line })).max(6),
	clinical_considerations: list, limitations: list.min(1), doctor_review_required: z.literal(true)
})
export type Case = z.infer<typeof request>

export type Assessment = z.infer<typeof assessment>

// Experimental phrase matching only. A match requests verification, even in negated text.
export function warning(input: Case) {
	const text = input.clinicalSummary
	if (
        /\b(gasping|choking|cannot breathe|can't breathe|severe (difficulty breathing|shortness of breath))\b/i.test(text)
    ) {
        return 'Possible severe breathing difficulty can indicate respiratory compromise.'
    }

    if (
        /\b(chest (feels |is )?(tight|heavy|tightness|heaviness)|tight chest|heavy chest)\b/i.test(text)
    ) {
        return 'Chest pressure may indicate a serious heart or lung problem.'
    }

    return null
}
