import { addAbortListener } from 'node:events'
import type { Response } from 'express'
import { AppError } from '../errors/app-error.ts'

export async function withRequestDeadline<T>(
    res: Response,
    timeoutMs: number,
    operation: (signal: AbortSignal) => Promise<T>
): Promise<T | undefined> {
    if (res.destroyed || res.writableEnded) return
    const controller = new AbortController()
    const { signal } = controller
    const disconnect = () => controller.abort()
    const timeout = new AppError(504, 'Analysis timed out. Please retry.', 'ANALYSIS_TIMEOUT')
    const timer = setTimeout(() => controller.abort(timeout), timeoutMs)
    res.once('close', disconnect)

    // Bound the HTTP wait even when a provider ignores the abort signal.
    let listener: ReturnType<typeof addAbortListener> | undefined
    const aborted = new Promise<never>((_, reject) => {
        listener = addAbortListener(signal, () => reject(signal.reason))
    })
    try {
        return await Promise.race([operation(signal), aborted])
    } catch (error: unknown) {
        if (signal.aborted && signal.reason !== timeout) return
        throw signal.aborted ? timeout : error
    } finally {
        clearTimeout(timer)
        res.off('close', disconnect)
        listener?.[Symbol.dispose]()
    }
}
