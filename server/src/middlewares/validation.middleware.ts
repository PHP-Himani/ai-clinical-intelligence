import type { RequestHandler } from 'express'
import type { ZodType } from 'zod/v4'
import { AppError } from '../common/errors/app-error.ts'

export type ValidatedHandler<T> = RequestHandler<
    Record<string, string>, unknown, unknown, unknown, { validatedBody: T }
>

export function validateBody<T>(schema: ZodType<T>): ValidatedHandler<T> {
    return (req, res, next) => {
        const result = schema.safeParse(req.body)
        if (!result.success) {
            const issue = result.error.issues[0]
            const message = issue?.code === 'unrecognized_keys' ? 'Invalid case.' : issue?.message
            return next(new AppError(422, message ?? 'Invalid case.', 'VALIDATION_ERROR'))
        }
        res.locals.validatedBody = result.data
        next()
    }
}
