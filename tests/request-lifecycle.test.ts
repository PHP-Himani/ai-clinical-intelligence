import assert from 'node:assert/strict'
import { EventEmitter, once } from 'node:events'
import test, { type TestContext } from 'node:test'
import express, { type Response } from 'express'
import type { Provider } from '../server/src/modules/clinical-analysis/clinical.provider.ts'
import { getAppConfig } from '../server/src/config/app.config.ts'
import { createApiRouter } from '../server/src/routes/index.ts'
import { errorHandler } from '../server/src/middlewares/error-handler.middleware.ts'
import { withRequestDeadline } from '../server/src/common/utils/request-lifecycle.ts'
import { input } from './sample.ts'

async function setup(t: TestContext, provider: Provider, timeoutMs = 45_000) {
    const app = express()
    let writes = 0
    app.use((_req, res, next) => {
        res.on('finish', () => writes++)
        next()
    })
    app.use('/api/v1', createApiRouter({ provider, config: { ...getAppConfig(), timeoutMs } }))
    app.use(errorHandler)
    const server = app.listen(0, '127.0.0.1')
    t.after(() => { server.close() })
    await once(server, 'listening')
    const address = server.address()
    assert.ok(address && typeof address === 'object')
    return {
        writes: () => writes,
        post: (signal?: AbortSignal) => fetch('http://127.0.0.1:' + address.port + '/api/v1/clinical-analysis', {
            method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(input), signal
        })
    }
}

test('deadline aborts the provider and returns 504 even if the provider stalls', { timeout: 3000 }, async t => {
    assert.equal(getAppConfig().timeoutMs, 45_000)
    const started = Promise.withResolvers<AbortSignal>()
    const api = await setup(t, (_input, signal) => {
        started.resolve(signal)
        return new Promise<string>(() => {})
    }, 20)
    const response = await api.post()
    assert.equal(response.status, 504)
    assert.equal((await started.promise).aborted, true)
    assert.deepEqual(await response.json(), { success: false, error: 'Analysis timed out. Please retry.' })
    assert.equal(api.writes(), 1)
})

test('client cancellation aborts provider work without sending a response', { timeout: 3000 }, async t => {
    const started = Promise.withResolvers<AbortSignal>()
    const api = await setup(t, async (_input, signal) => {
        started.resolve(signal)
        await once(signal, 'abort')
        signal.throwIfAborted()
        return ''
    })
    const controller = new AbortController()
    const response = api.post(controller.signal)
    const signal = await started.promise
    const aborted = once(signal, 'abort')
    controller.abort()
    await assert.rejects(response, { name: 'AbortError' })
    await aborted
    assert.equal(api.writes(), 0)
})

test('completion removes the disconnect listener and clears the timer', async () => {
    const res = new EventEmitter() as Response
    const count = res.listenerCount('close')
    const signal = await withRequestDeadline(res, 10, async signal => signal)
    assert.equal(res.listenerCount('close'), count)
    res.emit('close')
    await new Promise(resolve => setTimeout(resolve, 25))
    assert.equal(signal?.aborted, false)
})

test('error handler delegates after headers and ignores disconnected responses', () => {
    const failure = Error('private')
    const forwarded: unknown[] = []
    for (const destroyed of [false, true]) {
        errorHandler(failure, express.request, { headersSent: true, destroyed } as Response,
            (error: unknown) => { forwarded.push(error) })
    }
    assert.deepEqual(forwarded, [failure])
})
