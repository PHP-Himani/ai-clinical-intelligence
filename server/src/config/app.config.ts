export function getAppConfig() {
    return {
        host: '127.0.0.1',
        port: Number(process.env.PORT || 5000),
        clientUrl: process.env.CLIENT_URL ?? 'http://localhost:5173',
        bodyLimit: '48kb',
        timeoutMs: 45_000,
        rateLimit: { windowMs: 60_000, limit: 10 }
    }
}
