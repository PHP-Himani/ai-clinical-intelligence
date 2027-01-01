import { Router } from 'express'
import type { AppDependencies } from '../dependencies.ts'
import { createHealthRouter } from './health.routes.ts'
import { createClinicalAnalysisRouter } from './clinical-analysis.routes.ts'

export function createApiRouter(dependencies: AppDependencies) {
    const router = Router()
    router.use('/health', createHealthRouter(Boolean(dependencies.provider)))
    router.use('/clinical-analysis', createClinicalAnalysisRouter(dependencies))
    return router
}
