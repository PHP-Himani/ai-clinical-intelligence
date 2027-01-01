export const defaultOutputTokens = 4096

// Groq model cards list maximum output separately from context length.
const outputLimits = new Map([
    ['openai/gpt-oss-20b', 65536],
    ['openai/gpt-oss-120b', 65536],
    ['llama-3.3-70b-versatile', 32768],
    ['llama-3.1-8b-instant', 131072]
])

export function getAiConfig() {
    const { GROQ_API_KEY: key, GROQ_MODEL: model, GROQ_MAX_OUTPUT_TOKENS: raw } = process.env
    if (!key || !model || key.startsWith('your_') || model.startsWith('your_')) return null
    const maximum = outputLimits.get(model)
    if (!maximum) throw new Error('Unknown GROQ_MODEL output limit. Add its documented limit to ai.config.ts.')
    const outputTokens = raw === undefined ? defaultOutputTokens : Number(raw)
    if ((raw !== undefined && !/^\d+$/.test(raw)) || outputTokens < 1 || outputTokens > maximum) {
        throw new Error('GROQ_MAX_OUTPUT_TOKENS must be an integer from 1 to ' + maximum + '.')
    }
    return { key, model, outputTokens }
}
