import assert from 'node:assert/strict'
import test from 'node:test'
import { getAiConfig } from '../server/src/config/ai.config.ts'
import { createProvider } from '../server/src/modules/clinical-analysis/clinical.provider-factory.ts'
import { groq } from '../server/src/modules/clinical-analysis/clinical.provider.ts'
import { analyze } from '../server/src/modules/clinical-analysis/clinical.service.ts'
import { version } from '../server/src/modules/clinical-analysis/clinical.prompt.ts'
import { input, example } from './sample.ts'

// Fail closed even if the SDK captures fetch before a test installs its mock.
globalThis.fetch = async () => { throw new Error('Network disabled in provider tests') }
const model = 'openai/gpt-oss-20b'
const signal = () => new AbortController().signal
const synthetic = (prefix: string) => ({ clinicalSummary: prefix + ' ' + input.clinicalSummary })
const completion = (content: unknown, finish = 'stop') => Response.json({
    choices: [{ finish_reason: finish, message: { content: JSON.stringify(content) } }],
    usage: { prompt_tokens: 100, completion_tokens: 80, total_tokens: 180, completion_tokens_details: { reasoning_tokens: 25 } }
})

test('explicit patient demographics are checked against the narrative', async () => {
    for (const prefix of ['A 35-year-old male presents with', 'Age: 35; Sex: male.', 'Patient is a 35 yo man.']) {
        const report = { ...example, patient_context: { age: 35, sex: 'male' } }
        assert.deepEqual(await analyze(synthetic(prefix), async () => JSON.stringify(report), signal()), report)
        await assert.rejects(analyze(synthetic(prefix), async () => JSON.stringify(example), signal()), /context mismatch/)
    }
})

test('missing, uncertain, conflicting and family demographics cannot support extraction', async () => {
    for (const prefix of ['', 'A 35-year-old male relative reports', 'Age: 35 or 36. Sex: male/female.',
        'Age: 35; Age: 46; Sex: male; Sex: female.', 'Age: 35 months.', 'About 35 years old.']) {
        assert.deepEqual(await analyze(synthetic(prefix), async () => JSON.stringify(example), signal()), example)
        for (const context of [{ age: 35, sex: null }, { age: null, sex: 'male' }]) {
            await assert.rejects(analyze(synthetic(prefix), async () =>
                JSON.stringify({ ...example, patient_context: context }), signal()), /context mismatch/)
        }
    }
})

test('supporting and contradictory quotes must occur in the complete narrative', async () => {
    const report = structuredClone(example)
    const differential: { contradictory_findings: string[], supporting_findings: string[] } = report.differential_diagnoses[0]
    differential.contradictory_findings = ['No cough']
    const narrative = synthetic('No cough.')
    assert.deepEqual(await analyze(narrative, async () => JSON.stringify(report), signal()), report)
    await assert.rejects(analyze(input, async () => JSON.stringify(report), signal()), /contradictory_findings/)
    differential.supporting_findings = ['invented evidence']
    await assert.rejects(analyze(narrative, async () => JSON.stringify(report), signal()), /supporting_findings/)
})

// node:test isolates each test file in its own process. Never read real credentials.
process.env.GROQ_API_KEY = 'synthetic-key'
process.env.GROQ_MODEL = model
delete process.env.GROQ_MAX_OUTPUT_TOKENS

test('model-specific configuration rejects invalid values without clamping', () => {
    try {
        assert.equal(getAiConfig()?.outputTokens, 4096)
        for (const invalid of ['', '-1', '0', '2.5', '1e3', '65537', 'NaN']) {
            process.env.GROQ_MAX_OUTPUT_TOKENS = invalid
            assert.throws(getAiConfig, /GROQ_MAX_OUTPUT_TOKENS/)
        }
        process.env.GROQ_MAX_OUTPUT_TOKENS = '65536'
        assert.equal(getAiConfig()?.outputTokens, 65536)
        process.env.GROQ_MODEL = 'llama-3.3-70b-versatile'
        assert.throws(getAiConfig, /GROQ_MAX_OUTPUT_TOKENS/)
    } finally {
        process.env.GROQ_MODEL = model
        delete process.env.GROQ_MAX_OUTPUT_TOKENS
    }
})

function checkStrictSchema(value: unknown) {
    if (!value || typeof value !== 'object') return
    if ('type' in value && value.type === 'object') {
        assert.ok('properties' in value && value.properties && typeof value.properties === 'object')
        assert.ok('additionalProperties' in value && value.additionalProperties === false)
        assert.ok('required' in value)
        assert.deepEqual(value.required, Object.keys(value.properties))
    }
    Object.values(value).forEach(checkStrictSchema)
}

test('factory forwards configured budget through fallback and repair, at most four calls', async t => {
    process.env.GROQ_MAX_OUTPUT_TOKENS = '3072'
    t.after(() => { delete process.env.GROQ_MAX_OUTPUT_TOKENS })
    const bodies: string[] = []
    const logs: string[] = []
    for (const method of ['info', 'warn'] as const)
        t.mock.method(console, method, (...args: unknown[]) => logs.push(JSON.stringify(args)))
    t.mock.method(globalThis, 'fetch', async (_url: unknown, options: RequestInit) => {
        bodies.push(String(options.body))
        if (bodies.length === 1) return Response.json({ error: {
            code: 'unsupported_response_format', message: 'private provider failure'
        } }, { status: 422 })
        if (bodies.length === 2) return completion({})
        if (bodies.length === 3) return completion({ ...example, limitations: null })
        if (bodies.length === 4) return completion({ limitations: example.limitations })
        return completion(example)
    })
    const provider = createProvider()
    assert.ok(provider)
    assert.deepEqual(await analyze(input, provider, signal()), example)
    const requests = bodies.map(body => JSON.parse(body))
    assert.deepEqual(requests.map(r => r.response_format.type), ['json_schema','json_object','json_object','json_object'])
    for (const request of requests) {
        assert.equal(request.max_completion_tokens, 3072)
        assert.equal(request.reasoning_effort, undefined)
        assert.deepEqual(JSON.parse(request.messages[1].content), input)
    }
    const schema = requests[0].response_format.json_schema.schema
    checkStrictSchema(schema)
    assert.ok(!('doctor_review_required' in schema.properties))
    const attempts = logs.map(line => JSON.parse(line)).filter(([name]) => name === 'Groq attempt').map(entry => entry[1])
    assert.deepEqual(attempts.map(a => a.attempt), [1,2,3,4])
    assert.equal(new Set(attempts.map(a => a.requestId)).size, 1)
    assert.equal(attempts[0].code, 'unsupported_response_format')
    assert.equal(attempts[3].scope, 'repair')
    assert.equal(attempts[3].reasoningTokens, 25)
    assert.equal(attempts[3].promptVersion, version)
    assert.doesNotMatch(logs.join(''), /synthetic-key|private provider|Fever|Viral illness|untrusted data/)
    await analyze(input, provider, signal())
    assert.equal(JSON.parse(bodies[4]).response_format.type, 'json_schema')
})

test('permanent failure, rate limiting and truncation never regenerate', async t => {
    const logs: string[] = []
    t.mock.method(console, 'warn', (...args: unknown[]) => logs.push(JSON.stringify(args)))
    let reply: Response
    const mock = t.mock.method(globalThis, 'fetch', async () => reply)
    for (const [status, code] of [[400,'AI_JSON'],[422,'AI_JSON'],[429,'AI_RATE_LIMITED'],[200,'AI_OUTPUT_TRUNCATED']] as const) {
        const before = mock.mock.callCount()
        reply = status === 200 ? completion(example, 'length') :
            Response.json({ error: { code: 'private-code', message: 'private message' } }, { status })
        await assert.rejects(analyze(input, groq('synthetic', model), signal()), { code })
        assert.equal(mock.mock.callCount(), before + 1)
    }
    assert.match(logs.join(''), /"finishReason":"length"/)
    assert.doesNotMatch(logs.join(''), /private|Fever/)
})

test('cancellation during strict rejection prevents fallback', async t => {
    const controller = new AbortController()
    const mock = t.mock.method(globalThis, 'fetch', async () => {
        controller.abort()
        return Response.json({error:{code:'unsupported_json_schema'}}, {status:400})
    })
    await assert.rejects(analyze(input, groq('synthetic', model), controller.signal), {name:'AbortError'})
    assert.equal(mock.mock.callCount(), 1)
})

const measuredCase = {
    clinicalSummary: '58-year-old male, known case of diabetes and hypertension. Fever for 5 days, productive cough for 4 days and breathlessness for 2 days. BP 90/60 mmHg, HR 118/min, RR 30/min, SpO2 89% on room air. WBC 18000, CRP 180 mg/L and creatinine 1.8 mg/dL.'
}
const measuredReport = {
    ...example,
    patient_context: { age: 58, sex: 'male' },
    clinical_summary: measuredCase.clinicalSummary,
    symptoms_extracted: {
        ...example.symptoms_extracted,
        primary: [{ name: 'Fever', duration: '5 days', severity: null }],
        associated: [{ name: 'productive cough', duration: '4 days', severity: null }],
        missing_information: []
    },
    differential_diagnoses: [{
        ...example.differential_diagnoses[0],
        supporting_findings: ['SpO2 89%', 'CRP 180 mg/L', 'creatinine 1.8 mg/dL']
    }],
    urgency_assessment: {
        level: 'emergency', reason: 'Reported breathlessness and SpO2 89%',
        red_flags: [{ sign: 'SpO2 89%', reason: 'Reported measurement', status: 'reported' }]
    }
}

const validationFailure = () => Response.json({
    error: { code: 'json_validate_failed', message: 'private provider detail' }
}, { status: 400 })

test('strict json_validate_failed switches once and returns verified narrative measurements', async t => {
    const modes: string[] = []
    t.mock.method(globalThis, 'fetch', async (_url: unknown, options: RequestInit) => {
        const body = JSON.parse(String(options.body))
        modes.push(body.response_format.type)
        return modes.length === 1 ? validationFailure() : completion(measuredReport)
    })
    const result = await analyze(measuredCase, groq('synthetic', model), signal())
    assert.deepEqual(modes, ['json_schema', 'json_object'])
    assert.deepEqual(result, measuredReport)
})

test('a second json_validate_failed stops with a safe JSON generation error', async t => {
    const mock = t.mock.method(globalThis, 'fetch', async () => validationFailure())
    await assert.rejects(analyze(measuredCase, groq('synthetic', model), signal()), {
        code: 'AI_JSON_VALIDATION', status: 502,
        message: 'Groq could not generate valid JSON. No assessment displayed.'
    })
    assert.equal(mock.mock.callCount(), 2)
})

test('grounded measurements never exempt probabilities, unsupported values or dosing', async () => {
    for (const addition of ['90% probability', '89% likelihood', 'SpO2 98%', 'CRP 181 mg/L',
        'creatinine 1.8 mg/L', 'Take 180 mg daily', 'Medication 180 mg/L', 'Administer 5 ml']) {
        const report = { ...measuredReport, clinical_considerations: [addition] }
        await assert.rejects(analyze(measuredCase, async () => JSON.stringify(report), signal()), /Safety check failed/)
    }
})

const paraphrased = {
    ...measuredReport,
    differential_diagnoses: [{
        ...measuredReport.differential_diagnoses[0],
        supporting_findings: ['Fever for 5 days', 'Tachycardia'],
        contradictory_findings: ['No documented chest pain']
    }]
}

test('schema fallback then targeted evidence selection preserves the verified report', async t => {
    const bodies: string[] = []
    t.mock.method(globalThis, 'fetch', async (_url: unknown, options: RequestInit) => {
        bodies.push(String(options.body))
        if (bodies.length === 1) return validationFailure()
        if (bodies.length === 2) return completion(paraphrased)
        return completion({ supporting_findings_0: [2], contradictory_findings_0: [] })
    })
    const result = await analyze(measuredCase, groq('synthetic', model), signal())
    assert.equal(bodies.length, 3)
    const repair = JSON.parse(bodies[2])
    assert.equal(repair.response_format.type, 'json_object')
    assert.doesNotMatch(bodies[2], /Tachycardia|No documented chest pain/)
    const { excerpts } = JSON.parse(repair.messages[1].content)
    assert.equal(excerpts[3].text, 'WBC 18000, CRP 180 mg/L and creatinine 1.8 mg/dL')
    assert.deepEqual(result, {
        ...measuredReport,
        differential_diagnoses: [{
            ...measuredReport.differential_diagnoses[0],
            supporting_findings: ['Fever for 5 days', 'BP 90/60 mmHg, HR 118/min, RR 30/min, SpO2 89% on room air'],
            contradictory_findings: []
        }]
    })
})

test('invalid IDs, missing lists and attempts to overwrite other fields fail closed', async () => {
    for (const patch of [
        { supporting_findings_0: [99], contradictory_findings_0: [] },
        { supporting_findings_0: [2] },
        { supporting_findings_0: [2], contradictory_findings_0: [], doctor_review_required: false }
    ]) {
        let calls = 0
        await assert.rejects(analyze(measuredCase, async () =>
            JSON.stringify(++calls === 1 ? paraphrased : patch), signal()), /Invalid evidence selection/)
        assert.equal(calls, 2)
    }
})
