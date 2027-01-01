import express from 'express'
import { createDependencies } from './dependencies.ts'
import { errorHandler } from './middlewares/error-handler.middleware.ts'
import { notFound } from './middlewares/not-found.middleware.ts'
import { originMiddleware } from './middlewares/origin.middleware.ts'
import type { Provider } from './modules/clinical-analysis/clinical.provider.ts'
import { createApiRouter } from './routes/index.ts'

export function createApp(injected?: Provider) {
    const app = express()
    const dependencies = createDependencies(injected)

    app.disable('x-powered-by')
    app.use(originMiddleware(dependencies.config.clientUrl))
    app.use('/api/v1', createApiRouter(dependencies))
    app.use(notFound)
    app.use(errorHandler)

    return app
}
