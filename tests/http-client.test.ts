import assert from 'node:assert/strict'
import test from 'node:test'
import { resolveApiBaseUrl } from '../client/src/config/env.ts'
import { requestJson } from '../client/src/lib/http/httpClient.ts'
import { HttpError, isAbortError } from '../client/src/lib/http/httpError.ts'
import { submit } from '../client/src/features/clinical-intelligence/api/clinical.api.ts'
import { input, example } from './sample.ts'

globalThis.fetch = async () => { throw new Error('Network disabled in client tests') }

test('base URL defaults to the Vite proxy and accepts only same-origin paths', () => {
    assert.equal(resolveApiBaseUrl(), '/api/v1')
    assert.equal(resolveApiBaseUrl(' /api/custom/ '), '/api/custom')
    for (const path of ['https://example.org/api', '//example.org', '/api/../other', '/api?key=x']) {
        assert.throws(() => resolveApiBaseUrl(path), /same-origin/)
    }
})

test('health GET merges headers and does not set a JSON body', async t => {
    const health = { success: true, configured: false }
    const mock = t.mock.method(globalThis, 'fetch', async (url: unknown, options: RequestInit) => {
        assert.equal(url, '/api/v1/health')
        const headers = new Headers(options.headers)
        assert.equal(headers.get('accept'), 'application/json')
        assert.equal(headers.get('x-client'), 'test')
        assert.equal(headers.has('content-type'), false)
        assert.equal(options.body, undefined)
        return Response.json(health)
    })
    assert.deepEqual(await requestJson('/health', { headers: { 'X-Client': 'test' } }), { body: health, status: 200 })
    assert.equal(mock.mock.callCount(), 1)
})

test('clinical POST sends validated JSON and retains assessment metadata', async t => {
    const controller = new AbortController()
    const envelope = { success: true, data: example, promptVersion: '1.4.1' }
    const mock = t.mock.method(globalThis, 'fetch', async (url: unknown, options: RequestInit) => {
        assert.equal(url, '/api/v1/clinical-analysis')
        assert.equal(options.method, 'POST')
        assert.equal(options.signal, controller.signal)
        assert.equal(new Headers(options.headers).get('content-type'), 'application/json')
        assert.deepEqual(JSON.parse(String(options.body)), input)
        return Response.json(envelope)
    })
    const result = await submit({ clinicalSummary: '  ' + input.clinicalSummary + '  ' }, controller.signal)
    assert.deepEqual(result, envelope)
    assert.equal(mock.mock.callCount(), 1)
})

test('invalid input fails before fetch and serialization errors do not expose data', async t => {
    const mock = t.mock.method(globalThis, 'fetch', async () => Response.json({}))
    await assert.rejects(submit({ clinicalSummary: 'too short' }, new AbortController().signal),
        { name: 'HttpError', kind: 'invalid-request' })
    await assert.rejects(requestJson('/example', { method: 'POST', json: { value: 1n } }),
        { kind: 'invalid-request', message: 'Could not prepare the request.' })
    assert.equal(mock.mock.callCount(), 0)
})

test('backend errors retain public messages and statuses without retrying AI POSTs', async t => {
    const mock = t.mock.method(globalThis, 'fetch', async () =>
        Response.json({ success: false, error: 'Analysis timed out. Please retry.' }, { status: 504 }))
    await assert.rejects(submit(input, new AbortController().signal), {
        name: 'HttpError', kind: 'http', status: 504, message: 'Analysis timed out. Please retry.'
    })
    assert.equal(mock.mock.callCount(), 1)
})

test('invalid JSON and HTML retain status and cannot expose raw proxy responses', async t => {
    let response: Response
    const mock = t.mock.method(globalThis, 'fetch', async () => response)
    for (const status of [200, 502]) {
        for (const type of ['application/json', 'text/html']) {
            response = new Response('<html>private diagnostic</html>', { status, headers: { 'content-type': type } })
            await assert.rejects(requestJson('/health'), (error: unknown) => {
                assert.ok(error instanceof HttpError)
                assert.equal(error.status, status)
                assert.equal(error.kind, status === 502 ? 'http' : 'invalid-response')
                assert.doesNotMatch(error.message, /private|html/i)
                return true
            })
        }
    }
    assert.equal(mock.mock.callCount(), 4)
})

test('network failures are safe, distinguishable and never retried', async t => {
    const mock = t.mock.method(globalThis, 'fetch', async () => { throw new TypeError('private connection details') })
    await assert.rejects(submit(input, new AbortController().signal), (error: unknown) => {
        assert.ok(error instanceof HttpError)
        assert.equal(error.kind, 'network')
        assert.equal(error.status, undefined)
        assert.equal(isAbortError(error), false)
        assert.doesNotMatch(error.message, /private/)
        return true
    })
    assert.equal(mock.mock.callCount(), 1)
})

test('abort before fetch, during fetch and while reading JSON remains cancellation', async t => {
    const controller = new AbortController()
    const mock = t.mock.method(globalThis, 'fetch', async () => {
        throw new DOMException('Cancelled', 'AbortError')
    })
    await assert.rejects(submit(input, AbortSignal.abort()), isAbortError)
    assert.equal(mock.mock.callCount(), 0)
    await assert.rejects(submit(input, controller.signal), isAbortError)
    assert.equal(mock.mock.callCount(), 1)
    const response = Response.json({})
    t.mock.method(response, 'json', async () => {
        controller.abort('obsolete')
        throw new TypeError('Body interrupted')
    })
    mock.mock.mockImplementation(async () => response)
    await assert.rejects(submit(input, controller.signal), isAbortError)
    assert.equal(mock.mock.callCount(), 2)
})

test('invalid assessments, failure envelopes and invalid metadata cannot be displayed', async t => {
    let body: unknown
    t.mock.method(globalThis, 'fetch', async () => Response.json(body))
    for (body of [
        { success: true, data: { ...example, doctor_review_required: false } },
        { success: false, data: example, error: 'private' },
        { success: true, data: example, promptVersion: 123 },
        { success: true, data: { clinical_summary: 'private' } },
        null
    ]) {
        await assert.rejects(submit(input, new AbortController().signal), {
            kind: 'invalid-response', status: 200,
            message: 'Unable to verify assessment. Check the API and try again.'
        })
    }
    body = { success: true, data: example }
    assert.deepEqual(await submit(input, new AbortController().signal), body)
})
