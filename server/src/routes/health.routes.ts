import { Router } from 'express'
import { createHealthController } from '../modules/health/health.controller.ts'

export function createHealthRouter(configured: boolean) {
    return Router().get('/', createHealthController(configured))
}
