import { NavLink } from 'react-router'

export interface NavigationItem {
    path: string
    label: string
}

export function AppNavigation({ modules }: { modules: readonly NavigationItem[] }) {
    return <nav className="app-navigation" aria-label="Modules">
        {modules.map(({ path, label }) => <NavLink key={path} to={path} end>{label}</NavLink>)}
    </nav>
}
