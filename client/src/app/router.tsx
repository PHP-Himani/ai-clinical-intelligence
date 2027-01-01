import { Link, Route, Routes } from 'react-router'
import { ClinicalIntelligencePage } from '../features/clinical-intelligence/pages/ClinicalIntelligencePage.tsx'
import { MainLayout } from '../layouts/MainLayout.tsx'

const modules = [
    { path: '/', label: 'Clinical workspace', page: ClinicalIntelligencePage }
]

export function AppRoutes({ development }: { development: boolean }) {
    return <Routes>
        <Route element={<MainLayout modules={modules} development={development} />}>
            {modules.map(({ path, page }) => <Route key={path} path={path} Component={page} />)}
            <Route path="*" element={
                <div className="intro">
                    <h1>Page not found</h1>
                    <Link className="text-primary underline" to="/">Return to clinical workspace</Link>
                </div>
            } />
        </Route>
    </Routes>
}
