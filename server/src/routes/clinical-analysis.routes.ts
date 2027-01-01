import { json, Router } from 'express'
import { request } from '../../../shared/clinical.ts'
import type { AppDependencies } from '../dependencies.ts'
import { requireJson } from '../middlewares/content-type.middleware.ts'
import { createClinicalRateLimiter } from '../middlewares/rate-limit.middleware.ts'
import { validateBody } from '../middlewares/validation.middleware.ts'
import { createClinicalController } from '../modules/clinical-analysis/clinical.controller.ts'

export function createClinicalAnalysisRouter({ config, provider }: AppDependencies) {
    const router = Router()
    router.post(
        '/',
        createClinicalRateLimiter(config.rateLimit),
        requireJson,
        json({ limit: config.bodyLimit }),
        validateBody(request),
        createClinicalController(provider, config.timeoutMs)
    )
    return router
}
