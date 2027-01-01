import { getAiConfig } from '../../config/ai.config.ts'
import { groq, type Provider } from './clinical.provider.ts'

export function createProvider(): Provider | null {
    const config = getAiConfig()
    return config ? groq(config.key, config.model, config.outputTokens) : null
}
