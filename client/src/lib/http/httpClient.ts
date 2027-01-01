import { apiBaseUrl } from '../../config/env.ts'
import { HttpError, isAbortError } from './httpError.ts'

type JsonOptions = Omit<RequestInit, 'body'> & { json?: unknown }

function serialize(value: unknown): string {
    try {
        const text = JSON.stringify(value)
        if (text !== undefined) return text
    } catch {
        // Serialization errors can contain field names or input values.
    }
    throw new HttpError('invalid-request', 'Could not prepare the request.')
}

function checkCancellation(signal?: AbortSignal | null) {
    if (signal?.aborted) throw new DOMException('Request cancelled.', 'AbortError')
}

function httpFailure(status: number, body?: unknown): HttpError {
    const message = body !== null && typeof body === 'object' && 'success' in body && body.success === false
        && 'error' in body && typeof body.error === 'string' && body.error.trim()
    return new HttpError('http', message || 'Request failed (HTTP ' + status + ').', status)
}

export async function requestJson(path: `/${string}`, { json, ...options }: JsonOptions = {}) {
    const { signal } = options
    checkCancellation(signal)
    const headers = new Headers(options.headers)
    if (!headers.has('Accept')) headers.set('Accept', 'application/json')
    const body = json === undefined ? undefined : serialize(json)
    if (body !== undefined) headers.set('Content-Type', 'application/json')

    let response: Response | undefined
    try {
        response = await fetch(apiBaseUrl + path, { ...options, headers, body })
        checkCancellation(signal)
        const { status } = response
        const mime = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
        if (mime !== 'application/json' && !mime?.endsWith('+json')) {
            if (!response.ok) throw httpFailure(status)
            throw new HttpError('invalid-response', 'Expected a JSON response.', status)
        }

        const data: unknown = await response.json()
        checkCancellation(signal)
        if (!response.ok) throw httpFailure(status, data)
        return { body: data, status }
    } catch (error: unknown) {
        if (isAbortError(error)) throw error
        checkCancellation(signal)
        if (error instanceof HttpError) throw error
        if (response && !response.ok) throw httpFailure(response.status)
        if (response && error instanceof SyntaxError) {
            throw new HttpError('invalid-response', 'Received invalid JSON.', response.status)
        }
        throw new HttpError('network', 'Unable to reach the API. Check your connection and try again.', response?.status)
    }
}
