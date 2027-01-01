import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { requestJson } from '../lib/http/httpClient.ts'

type Status = 'Checking service' | 'AI configured' | 'AI setup required' | 'API offline'

interface ServiceStatus {
    status: Status
}

const StatusContext = createContext<ServiceStatus | null>(null)

export function useServiceStatus() {
    const service = useContext(StatusContext)
    if (!service) throw new Error('Missing ServiceStatusProvider')
    return service
}

async function checkConfiguration(signal: AbortSignal): Promise<Status> {
    const { body } = await requestJson('/health', { signal })
    if (!body || typeof body !== 'object' || !('success' in body) || body.success !== true
        || !('configured' in body) || typeof body.configured !== 'boolean') {
        return 'API offline'
    }
    return body.configured ? 'AI configured' : 'AI setup required'
}

export function ServiceStatusProvider({ children }: { children: ReactNode }) {
    const [status, setStatus] = useState<Status>('Checking service')

    useEffect(() => {
        const controller = new AbortController()
        function finish(next: Status) {
            if (controller.signal.aborted) return
            setStatus(next)
        }
        checkConfiguration(controller.signal).then(finish, () => finish('API offline'))
        return () => controller.abort()
    }, [])

    return <StatusContext.Provider value={{ status }}>{children}</StatusContext.Provider>
}
