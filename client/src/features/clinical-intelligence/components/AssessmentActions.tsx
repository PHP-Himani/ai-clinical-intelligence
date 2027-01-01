import { Button } from '../../../components/ui/Button.tsx'
import { useState } from 'react'
import { Copy, Printer } from 'lucide-react'

function reportText(report: HTMLElement) {
    try {
        report.classList.add('copying')
        return Array.from(report.querySelectorAll<HTMLElement>('[data-report-part]'),
            part => part.innerText).join('\n\n')
    } finally {
        report.classList.remove('copying')
    }
}

export function AssessmentActions() {
    const [label, setLabel] = useState('Copy assessment')

    async function copy() {
        const report = document.getElementById('report')
        if (!report) return
        try {
            await navigator.clipboard.writeText('Synthetic clinical assessment\n' + reportText(report))
            setLabel('Copied')
        } catch {
            setLabel('Clipboard unavailable')
        }
    }

    return <div className="flex flex-wrap gap-2 mb-4 actions">
        <Button onClick={copy}><Copy />{label}</Button>
        <Button onClick={() => window.print()}><Printer />Print</Button>
    </div>
}
