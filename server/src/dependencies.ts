import { getAppConfig } from './config/app.config.ts'
import type { Provider } from './modules/clinical-analysis/clinical.provider.ts'
import { createProvider } from './modules/clinical-analysis/clinical.provider-factory.ts'

export interface AppDependencies {
    readonly config: ReturnType<typeof getAppConfig>
    readonly provider: Provider | null
}

export function createDependencies(injected?: Provider): AppDependencies {
    return { config: getAppConfig(), provider: injected ?? createProvider() }
}
