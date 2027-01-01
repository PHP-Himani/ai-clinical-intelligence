import type { RequestHandler } from 'express'

export function createHealthController(configured: boolean): RequestHandler {
    return (_req, res) => {
        res.json({ success: true, configured })
    }
}
