import type { RequestHandler } from 'express'
import { AppError } from '../common/errors/app-error.ts'

export const requireJson: RequestHandler = (req, _res, next) => {
    if (req.is('application/json') === false) {
        return next(new AppError(415, 'Request could not be processed.', 'UNSUPPORTED_MEDIA_TYPE'))
    }
    next()
}
