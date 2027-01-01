import type { Case } from '../../../../shared/clinical.ts'
import { AppError } from '../../common/errors/app-error.ts'
import { withRequestDeadline } from '../../common/utils/request-lifecycle.ts'
import type { ValidatedHandler } from '../../middlewares/validation.middleware.ts'
import type { Provider } from './clinical.provider.ts'
import { version } from './clinical.prompt.ts'
import { analyze } from './clinical.service.ts'

export function createClinicalController(provider: Provider | null, timeoutMs: number): ValidatedHandler<Case> {
    return async (_req, res) => {
        if (!provider) {
            throw new AppError(503, 'Configure GROQ_API_KEY and GROQ_MODEL on the server and restart.', 'AI_NOT_CONFIGURED')
        }
        const data = await withRequestDeadline(res, timeoutMs, signal =>
            analyze(res.locals.validatedBody, provider, signal)
        )
        if (data && !res.destroyed && !res.writableEnded) {
            res.json({ success: true, data, promptVersion: version })
        }
    }
}
