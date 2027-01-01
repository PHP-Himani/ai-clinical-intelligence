import cors from 'cors'
import type { RequestHandler } from 'express'
import { AppError } from '../common/errors/app-error.ts'

export function originMiddleware(clientUrl: string): RequestHandler[] {
    return [
        cors({ origin: clientUrl }),
        (req, res, next) => {
            res.set('Cache-Control', 'no-store')
            if (req.headers.origin && req.headers.origin !== clientUrl) {
                return next(new AppError(403, 'Origin blocked.', 'ORIGIN_BLOCKED'))
            }
            next()
        }
    ]
}
