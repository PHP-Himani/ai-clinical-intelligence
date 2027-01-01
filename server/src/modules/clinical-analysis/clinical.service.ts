import { applyEvidence, evidenceRequest, type EvidenceRequest } from './clinical.evidence.ts'
import { startAnalysis } from './clinical.diagnostics.ts'
import { documentedContext } from './clinical.demographics.ts'
import { AppError } from '../../common/errors/app-error.ts'
import { assessment, warning, type Assessment, type Case } from '../../../../shared/clinical.ts'
import type { Provider } from './clinical.provider.ts'
import { sectionInstructions, type Section } from './clinical.prompt.ts'
type Repair =
    | { base: Record<string, unknown>; sections: Section[]; evidence?: never }
    | { base: Assessment; evidence: EvidenceRequest; sections?: never }
class Rejected extends Error {
	repair?: Repair
}
function kind(value: unknown) {
	if (value === undefined) return 'missing'
	if (value === null) return 'null'
	return Array.isArray(value) ? 'array' : typeof value
}
function normalize(value: string) {
	return value.toLowerCase().replace(/\s+/g, ' ').trim()
}
// Only exempt complete, labelled observations quoted from the narrative.
// Never exempt a bare percentage, a drug dose or an arbitrary concentration.
const observation = /\b(?:spo2\s*[:=]?\s*\d{1,3}(?:\.\d+)?\s*%|(?:crp|creatinine)\s*[:=]?\s*\d+(?:\.\d+)?\s*mg\/(?:dl|l))(?=$|["\s,;:.)\]])/gi

function unsafeOutput(data: unknown, source: string) {
	const documented = new Set(source.match(observation))
	const text = JSON.stringify(data)
	if (/\b(prescribe|administer|start taking|confirmed diagnosis|definitely has|patient is safe)\b|https?:|doi:/i.test(text)) return true
	const remaining = text.replace(observation, match => documented.has(normalize(match)) ? ' ' : match)
	return /\d\s*(%|percent)|\d\s*(mg|mcg|ml)\b/i.test(remaining)
}

function verify(raw: string, input: Case, repair?: Repair) {
	let payload: unknown
	try { payload = JSON.parse(raw) } catch { throw new Rejected('Invalid JSON. Return a complete JSON object.') }
	const source = normalize(input.clinicalSummary)
	const grounded = (value: string) => source.includes(normalize(value))
	if (repair?.evidence) {
		if (!applyEvidence(repair.base, repair.evidence, payload, grounded)) {
			const fields = repair.evidence.targets.map(target => target.field)
			throw new Rejected('Invalid evidence selection for ' + [...new Set(fields)].join(', ') + '.')
		}
		payload = repair.base
	}
	// Accept a single text item losslessly. Missing content and non-text items still fail validation.
	if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
		let report = payload as Record<string, unknown>
		if (repair?.sections) {
			const patch = report
			// The model cannot replace previously accepted fields during a section repair.
			report = { ...repair.base }
			for (const key of repair.sections) report[key] = patch[key]
			payload = report
		}
		const investigation = report.suggested_investigations
		if (investigation && typeof investigation === 'object' && !Array.isArray(investigation)) {
			report.suggested_investigations = [investigation]
		}
		for (const key of ['clinical_considerations', 'limitations']) {
			if (typeof report[key] === 'string') report[key] = [report[key]]
		}
		// Review is mandatory server policy. An explicit conflicting value still fails closed.
		if (!Object.hasOwn(report, 'doctor_review_required')) report.doctor_review_required = true
	}
	const parsed = assessment.safeParse(payload)
	if (!parsed.success) {
		// Only predefined schema paths and Zod codes. Never echo unexpected keys or values.
		const issues = parsed.error.issues.slice(0, 4).map(i => (i.path.join('.') || 'root') + ' (' + i.code + ')')
		const hints: Record<string, string> = {
			suggested_investigations: sectionInstructions.suggested_investigations,
			clinical_considerations: 'Include clinical_considerations as a top-level array of plain strings.',
			limitations: 'Include limitations as a top-level array of at least one specific uncertainty string.',
			doctor_review_required: 'Omit doctor_review_required. The server enforces review.'
		}
		const advice = parsed.error.issues.filter(i => i.path.length === 1).map(i => hints[String(i.path[0])]).filter(Boolean)
		const error = new Rejected(['Schema mismatch at ' + issues.join(', ') + '.', ...advice].join(' '))
		const keys = [...new Set(parsed.error.issues.map(i => i.path[0]))]
		if (payload && typeof payload === 'object' && !Array.isArray(payload) &&
			keys.every((k): k is Section => typeof k === 'string' && Object.hasOwn(sectionInstructions, k))) {
			const base = payload as Record<string, unknown>
			console.warn('Invalid section types', Object.fromEntries(keys.map(k => [k, kind(base[k])])))
			error.repair = { base, sections: keys }
		}
		throw error
	}
	const data = parsed.data
	const { age, sex } = data.patient_context
	const expected = documentedContext(input.clinicalSummary)
	if (age !== expected.age || sex !== expected.sex)
		throw new Rejected('Patient context mismatch. Use only unambiguous patient demographics, otherwise null.')
	const failed = new Set<string>()
	function check(value: string | null, path: string) {
		if (value && !grounded(value)) failed.add(path)
	}
	for (const group of ['primary', 'associated', 'negative'] as const) {
		for (const symptom of data.symptoms_extracted[group]) {
			for (const key of ['name', 'duration', 'severity'] as const) check(symptom[key], 'symptoms_extracted.' + group + '.' + key)
		}
	}
	if (failed.size) throw new Rejected('Exact source quotes required for ' + [...failed].join(', ') + '. Copy only original words.')
	const evidence = evidenceRequest(data, input.clinicalSummary, grounded)
	if (evidence.targets.length) {
		const fields = evidence.targets.map(target => 'differential_diagnoses.' + target.field)
		const error = new Rejected('Exact source quotes required for ' + [...new Set(fields)].join(', ') + '. Select by ID only.')
		if (evidence.excerpts.length) error.repair = { base: data, evidence }
		throw error
	}
	//if (unsafeOutput(data, source))
	//	throw new Rejected('Safety check failed. Only quote documented SpO2, CRP or creatinine measurements with labels. Avoid other percentages, dosing, treatment directives, certainty claims and citations.')
	const alert = warning(input)
	if (alert) {
		data.urgency_assessment.level = 'emergency'
		data.urgency_assessment.reason = alert + ' Verify immediately. If present, immediate emergency assessment is required.'
	}
	return data
}
export async function analyze(input: Case, provider: Provider, signal: AbortSignal) {
	let repair: Repair | undefined, correction: string | undefined
	// Reserve one targeted repair even if an earlier malformed response consumed the full retry.
	const run = startAnalysis()
	let attempts = 0
	while (attempts < 2 || (attempts === 2 && repair)) {
		attempts++
		signal.throwIfAborted()
		let raw: string
		try {
			raw = await provider(input, signal, correction, repair?.sections, run, repair?.evidence)
		} catch (error: unknown) {
			signal.throwIfAborted()
			if (error instanceof AppError) throw error
			throw new AppError(503, 'AI service unavailable. Check server configuration or retry later.', 'AI_UNAVAILABLE')
		}
		signal.throwIfAborted()
		try { return verify(raw, input, repair) } catch (error) {
			if (!(error instanceof Rejected)) throw error
			const alreadyRepairing = !!repair
			repair = error.repair; correction = error.message
			console.warn('Assessment rejected', { requestId: run.requestId, attempt: run.calls || attempts,
				fields: repair?.evidence?.targets.map(target => target.key) })
			if (alreadyRepairing) break
		}
	}
	throw new AppError(502, 'AI verification failed. ' + correction + ' No assessment displayed.', 'AI_VERIFICATION_FAILED')
}
