import assert from 'node:assert/strict'
import { once } from 'node:events'
import test, { type TestContext } from 'node:test'
import express, { type Express } from 'express'
import { createApp } from '../server/src/app.ts'
import { AppError } from '../server/src/common/errors/app-error.ts'
import { errorHandler } from '../server/src/middlewares/error-handler.middleware.ts'
import { version } from '../server/src/modules/clinical-analysis/clinical.prompt.ts'
import { input, example } from './sample.ts'

const json = JSON.stringify(input)
const mockProvider = async () => JSON.stringify(example)
const health = '/health'
const clinical = '/clinical-analysis'
process.env.CLIENT_URL = 'http://localhost:5173'
delete process.env.GROQ_API_KEY
delete process.env.GROQ_MODEL

async function start(t: TestContext, app: Express) {
    const server = app.listen(0, '127.0.0.1')
    t.after(() => { server.close() })
    await once(server, 'listening')
    const address = server.address()
    assert.ok(address && typeof address === 'object')
    const base = 'http://127.0.0.1:' + address.port + '/api/v1'
    return {
        get: (path: string, init?: RequestInit) => fetch(base + path, init),
        post: (body = json, type = 'application/json') => fetch(base + clinical, {
            method: 'POST', body, headers: { 'content-type': type }
        })
    }
}

test('injection controls health and receives normalized input across requests', async t => {
    let calls = 0
    const api = await start(t, createApp(async data => {
        calls++
        assert.deepEqual(data, input)
        return mockProvider()
    }))
    const response = await api.get(health)
    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), { success: true, configured: true })
    assert.equal(calls, 0)
    for (let i = 0; i < 2; i++) {
        const result = await api.post(JSON.stringify({ clinicalSummary: '  ' + input.clinicalSummary + '  ' }))
        assert.equal(result.status, 200)
        assert.deepEqual(await result.json(), { success: true, data: example, promptVersion: version })
    }
    assert.equal(calls, 2)
})

test('missing credentials allow startup and validation, then return 503', async t => {
    const api = await start(t, createApp())
    assert.deepEqual(await (await api.get(health)).json(), { success: true, configured: false })
    assert.equal((await api.post('{}')).status, 422)
    const response = await api.post()
    assert.equal(response.status, 503)
    assert.deepEqual(await response.json(), {
        success: false, error: 'Configure GROQ_API_KEY and GROQ_MODEL on the server and restart.'
    })
})

test('placeholder credentials remain unconfigured', async t => {
    process.env.GROQ_API_KEY = 'your_key'
    process.env.GROQ_MODEL = 'test'
    try {
        const api = await start(t, createApp())
        assert.equal((await (await api.get(health)).json()).configured, false)
    } finally {
        delete process.env.GROQ_API_KEY
        delete process.env.GROQ_MODEL
    }
})

test('origin restrictions, preflight, cache and identification headers', async t => {
    const api = await start(t, createApp(mockProvider))
    const origin = 'http://localhost:5173'
    const allowed = await api.get(health, { headers: { origin } })
    assert.equal(allowed.headers.get('access-control-allow-origin'), origin)
    assert.equal(allowed.headers.get('cache-control'), 'no-store')
    assert.equal(allowed.headers.has('x-powered-by'), false)
    const blocked = await api.get(health, { headers: { origin: 'http://localhost:5174' } })
    assert.equal(blocked.status, 403)
    assert.deepEqual(await blocked.json(), { success: false, error: 'Origin blocked.' })
    assert.equal((await api.get(clinical, { method: 'OPTIONS', headers: { origin } })).status, 204)
})

test('unknown paths and methods have a safe JSON 404', async t => {
    const api = await start(t, createApp(mockProvider))
    for (const path of ['/unknown', clinical]) {
        const response = await api.get(path)
        assert.equal(response.status, 404)
        assert.deepEqual(await response.json(), { success: false, error: 'Route not found.' })
    }
})

test('parser and validation failures never expose input or reach the provider', async t => {
    const provider = t.mock.fn(mockProvider)
    const api = await start(t, createApp(provider))
    for (const [body, type, status] of [
        ['{"private":', 'application/json', 400],
        ['private'.repeat(8000), 'application/json', 413],
        [json, 'text/plain', 415],
        [json, 'application/json; charset=ascii', 415],
        [JSON.stringify({ ...input, private: 'private' }), 'application/json', 422]
    ] as const) {
        const response = await api.post(body, type)
        assert.equal(response.status, status)
        assert.deepEqual(await response.json(), {
            success: false, error: status === 422 ? 'Invalid case.' : 'Request could not be processed.'
        })
    }
    assert.equal(provider.mock.callCount(), 0)
})

test('quota precedes parsing, excludes health and is isolated per app', async t => {
    const api = await start(t, createApp(mockProvider))
    assert.equal((await api.post('{')).status, 400)
    for (let i = 0; i < 9; i++) assert.equal((await api.post()).status, 200)
    const response = await api.post()
    assert.equal(response.status, 429)
    assert.ok(response.headers.has('ratelimit'))
    assert.deepEqual(await response.json(), { success: false, error: 'Request limit reached. Wait a minute.' })
    assert.equal((await api.get(health)).status, 200)
    const second = await start(t, createApp(mockProvider))
    assert.equal((await second.post()).status, 200)
})

test('provider exceptions are private and distinct from internal failures', async t => {
    const api = await start(t, createApp(async () => { throw Error('private credential') }))
    const response = await api.post()
    assert.equal(response.status, 503)
    assert.doesNotMatch(await response.text(), /private|credential|stack/)
})

test('only operational messages are public, arbitrary status properties are ignored', async t => {
    const app = express()
    app.get('/api/v1/safe', () => {
        throw new AppError(409, 'Conflict.', 'CONFLICT', { details: { secret: 'private' } })
    })
    app.get('/api/v1/bug', () => { throw Object.assign(Error('private'), { status: 413 }) })
    app.get('/api/v1/internal', () => { throw new AppError(500, 'private', 'BUG', { isOperational: false }) })
    app.use(errorHandler)
    const api = await start(t, app)
    const safe = await api.get('/safe')
    assert.equal(safe.status, 409)
    assert.deepEqual(await safe.json(), { success: false, error: 'Conflict.' })
    for (const path of ['/bug', '/internal']) {
        const response = await api.get(path)
        assert.equal(response.status, 500)
        assert.deepEqual(await response.json(), { success: false, error: 'Request could not be processed.' })
    }
})
