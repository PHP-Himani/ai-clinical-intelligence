import { ShieldCheck } from 'lucide-react'

export function AppFooter() {
    return <footer className="app-footer">
        <div className="wrap">
            <span><ShieldCheck size={17} aria-hidden="true" />Synthetic data only. Never enter identifiers.</span>
            <span>AI-generated clinical decision support. Physician review required.</span>
            <span>This prototype is not clinically validated.</span>
        </div>
    </footer>
}
