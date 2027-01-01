import { rateLimit } from 'express-rate-limit'
import { AppError } from '../common/errors/app-error.ts'

export function createClinicalRateLimiter(options: { windowMs: number, limit: number }) {
    return rateLimit({
        ...options,
        keyGenerator: () => 'clinical-analysis',
        standardHeaders: 'draft-7',
        legacyHeaders: false,
        handler: (_req, _res, next) => {
            next(new AppError(429, 'Request limit reached. Wait a minute.', 'RATE_LIMIT_EXCEEDED'))
        }
    })
}
