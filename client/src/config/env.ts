// Keep requests on the application's origin, including Vite's /api proxy.
export function resolveApiBaseUrl(value?: string): string {
    const path = value?.trim() || '/api/v1'
    if (!/^\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\/?$/.test(path)) {
        throw new Error('VITE_API_BASE_URL must be a same-origin path such as /api/v1.')
    }
    return path.replace(/\/$/, '')
}

export const apiBaseUrl = resolveApiBaseUrl(import.meta.env?.VITE_API_BASE_URL)
