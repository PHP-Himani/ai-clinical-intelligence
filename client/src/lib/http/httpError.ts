export type HttpErrorKind = 'http' | 'network' | 'invalid-request' | 'invalid-response'

export class HttpError extends Error {
    readonly kind: HttpErrorKind
    readonly status?: number

    constructor(kind: HttpErrorKind, message: string, status?: number) {
        super(message)
        this.name = 'HttpError'
        this.kind = kind
        this.status = status
    }
}

export function isAbortError(error: unknown): boolean {
    return typeof error === 'object' && error !== null && 'name' in error && error.name === 'AbortError'
}
