export class AppError extends Error {
    readonly status: number
    readonly code: string
    readonly details?: Readonly<Record<string, unknown>>
    readonly isOperational: boolean

    constructor(status: number, message: string, code: string,
        options: { details?: Readonly<Record<string, unknown>>, isOperational?: boolean } = {}) {
        super(message)
        this.name = 'AppError'
        this.status = status
        this.code = code
        this.details = options.details
        this.isOperational = options.isOperational ?? true
    }
}
