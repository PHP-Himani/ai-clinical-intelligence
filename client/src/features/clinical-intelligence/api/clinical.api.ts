import { z } from 'zod/v4'
import { assessment, request, type Case } from '../../../../../shared/clinical.ts'
import { requestJson } from '../../../lib/http/httpClient.ts'
import { HttpError } from '../../../lib/http/httpError.ts'

const clinicalResponse = z.object({
    success: z.literal(true),
    data: assessment,
    promptVersion: z.string().optional()
})

export type ClinicalResponse = z.infer<typeof clinicalResponse>

export async function submit(input: Case, signal: AbortSignal): Promise<ClinicalResponse> {
    const parsed = request.safeParse(input)
    if (!parsed.success) {
        const issue = parsed.error.issues[0]
        const message = issue?.code === 'unrecognized_keys' ? 'Invalid case.' : issue?.message
        throw new HttpError('invalid-request', message ?? 'Invalid case.')
    }

    const { body, status } = await requestJson('/clinical-analysis', {
        method: 'POST', json: parsed.data, signal
    })
    const result = clinicalResponse.safeParse(body)
    if (!result.success) {
        throw new HttpError('invalid-response', 'Unable to verify assessment. Check the API and try again.', status)
    }
    return result.data
}
