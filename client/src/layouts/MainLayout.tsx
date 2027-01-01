import { useState } from 'react'
import { Outlet } from 'react-router'
import { AppFooter } from '../components/layout/AppFooter.tsx'
import { AppHeader, type Theme } from '../components/layout/AppHeader.tsx'
import type { NavigationItem } from '../components/layout/AppNavigation.tsx'

interface MainLayoutProps {
    modules: readonly NavigationItem[]
    development: boolean
}

export function MainLayout({ modules, development }: MainLayoutProps) {
    const [theme, setTheme] = useState<Theme>('Ocean')

    return <div className="app-shell" data-theme={theme}>
        <a className="skip-link" href="#main-content">Skip to content</a>
        <AppHeader modules={modules} theme={theme} onThemeChange={development ? setTheme : undefined} />
        <main id="main-content" className="wrap" tabIndex={-1}>
            <Outlet />
        </main>
        <AppFooter />
    </div>
}
