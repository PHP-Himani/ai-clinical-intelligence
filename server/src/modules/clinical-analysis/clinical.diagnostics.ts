import { randomUUID } from 'node:crypto'
import { version } from './clinical.prompt.ts'

export function startAnalysis() {
    return { requestId: randomUUID(), calls: 0, jsonOnly: false }
}

export type AnalysisRun = ReturnType<typeof startAnalysis>

const safeCodes = new Set([
    'unsupported_response_format', 'unsupported_json_schema', 'invalid_json_schema',
    'json_schema_not_supported', 'json_validate_failed', 'model_decommissioned',
    'model_not_found', 'context_length_exceeded', 'rate_limit_exceeded', 'invalid_api_key'
])

export function providerCode(code: unknown) {
    return typeof code === 'string' && safeCodes.has(code) ? code : undefined
}

function count(value: unknown) {
    return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : undefined
}

export function diagnostic(run: AnalysisRun, model: string, limit: number, strict: boolean, repair: boolean) {
    const started = performance.now()
    const metadata = {
        requestId: run.requestId, model, promptVersion: version, attempt: run.calls,
        mode: strict ? 'schema' : 'json', scope: repair ? 'repair' : 'full',
        maxCompletionTokens: limit
    }
    return (status?: number, code?: unknown, finish?: string, usage?: {
        prompt_tokens: number, completion_tokens: number, total_tokens: number,
        completion_tokens_details?: { reasoning_tokens?: number | null }
    }) => {
        const reason = finish && ['stop','length','content_filter','tool_calls','function_call'].includes(finish)
            ? finish : undefined
        const log = reason === 'stop' ? console.info : console.warn
        log('Groq attempt', {
            ...metadata, status: count(status), code: providerCode(code), finishReason: reason,
            durationMs: Math.round(performance.now() - started),
            promptTokens: count(usage?.prompt_tokens), completionTokens: count(usage?.completion_tokens),
            reasoningTokens: count(usage?.completion_tokens_details?.reasoning_tokens),
            totalTokens: count(usage?.total_tokens)
        })
    }
}
