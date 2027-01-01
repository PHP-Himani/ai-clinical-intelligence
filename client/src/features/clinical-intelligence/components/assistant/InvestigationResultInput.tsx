import { Button } from '../../../../components/ui/Button.tsx'
import { Select } from '../../../../components/ui/Select.tsx'
import { Textarea } from '../../../../components/ui/Textarea.tsx'
import { investigationStatuses, type InvestigationResult } from '../../types/workspace.types.ts'
import { isResultReady } from '../../hooks/useInvestigationResults.ts'

interface Props {
    result: InvestigationResult
    onStatus: (status: InvestigationResult['status']) => void
    onFindings: (findings: string) => void
    onClear: () => void
}

export function InvestigationResultInput({ result, onStatus, onFindings, onClear }: Props) {
    const { status, findings, includedInAssessment } = result
    const ready = isResultReady(result)
    return <fieldset className="assistant-controls min-w-0 mt-4 grid gap-2 border-t border-line pt-2">
        <legend className="font-semibold">Physician annotation</legend>
        <Select label="Local status" value={status} autoComplete="off"
            onChange={event => onStatus(investigationStatuses.find(value => value === event.target.value) ?? '')}>
            <option value="">Select status</option>
            {investigationStatuses.map(value => <option key={value}>{value}</option>)}
        </Select>
        {status === 'Result available' ?
            <Textarea label="Investigation findings" required rows={3} autoComplete="off"
                value={findings} onChange={event => onFindings(event.target.value)}
                error={ready ? undefined : 'Enter findings to count this result as available.'} />
            : findings.trim() && <small>Draft retained. Select Result available to review it.</small>}
        {ready && <small>{includedInAssessment ? 'Included in assessment' : 'Not included in the current assessment.'}</small>}
        <Button size="sm" variant="quiet" onClick={onClear} disabled={!status && !findings}>Clear result</Button>
    </fieldset>
}
