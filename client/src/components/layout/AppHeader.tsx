import { Activity, Palette } from 'lucide-react'
//import { useServiceStatus } from '../../app/ServiceStatus.tsx'
import { Badge } from '../ui/Badge.tsx'
import { Select } from '../ui/Select.tsx'
import { AppNavigation, type NavigationItem } from './AppNavigation.tsx'

const themes = ['Ocean', 'Evergreen', 'Iris'] as const
export type Theme = typeof themes[number]

interface AppHeaderProps {
    modules: readonly NavigationItem[]
    theme: Theme
    onThemeChange?: (theme: Theme) => void
}

export function AppHeader({ modules, theme, onThemeChange }: AppHeaderProps) {
    /* const { status } = useServiceStatus()
    const ready = status === 'AI configured'
    const tone = status === 'Checking service' ? 'neutral' : ready ? 'positive' : 'warning' */

    return <header className="app-header">
        <div className="wrap header-inner">
            <div className="app-brand">
                <span className="logo"><Activity size={28} aria-hidden="true" /></span>
                <strong>AI Clinical Intelligence</strong>
            </div>
            <AppNavigation modules={modules} />
            <div className="header-tools">
                {/* <Badge className="status" tone={tone} aria-live="polite">{status}</Badge> */}
                {onThemeChange && <Select density="compact" value={theme}
                    label={<><Palette size={16} aria-hidden="true" />Dev theme</>}
                    onChange={event => {
                        const selected = themes.find(name => name === event.target.value)
                        if (selected) onThemeChange(selected)
                    }}>
                    {themes.map(name => <option key={name}>{name}</option>)}
                </Select>}
            </div>
        </div>
    </header>
}
