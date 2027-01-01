import { BrowserRouter } from 'react-router'
import { AppRoutes } from './router.tsx'
import { ServiceStatusProvider } from './ServiceStatus.tsx'

export function App({ development = false }: { development?: boolean }) {
    return <BrowserRouter>
        {/* <ServiceStatusProvider> */}
            <AppRoutes development={development} />
        {/* </ServiceStatusProvider> */}
    </BrowserRouter>
}
