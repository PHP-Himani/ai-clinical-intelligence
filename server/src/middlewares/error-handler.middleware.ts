import type { ErrorRequestHandler } from 'express'
import { AppError } from '../common/errors/app-error.ts'

const genericMessage = 'Request could not be processed.'

function classify(error: unknown): AppError {
    if (error instanceof AppError && error.isOperational) return error
    if (error instanceof Error && 'type' in error) {
        switch (error.type) {
            case 'entity.parse.failed':
            case 'request.size.invalid':
                return new AppError(400, genericMessage, 'INVALID_JSON')
            case 'entity.too.large':
                return new AppError(413, genericMessage, 'PAYLOAD_TOO_LARGE')
            case 'charset.unsupported':
            case 'encoding.unsupported':
                return new AppError(415, genericMessage, 'UNSUPPORTED_MEDIA_TYPE')
        }
    }
    return new AppError(500, genericMessage, 'INTERNAL_ERROR', { isOperational: false })
}

export const errorHandler: ErrorRequestHandler = (error: unknown, req, res, next) => {
    if (res.destroyed || res.writableEnded || req.aborted) return
    if (res.headersSent) return next(error)

    const failure = classify(error)
    res.status(failure.status).json({ success: false, error: failure.message })
}
