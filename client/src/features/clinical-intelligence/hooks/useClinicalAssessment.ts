import { useEffect, useRef, useState } from 'react'
import { warning } from '../../../../../shared/clinical.ts'
import { HttpError, isAbortError } from '../../../lib/http/httpError.ts'
import { submit } from '../api/clinical.api.ts'
import type { AssessmentLifecycle, WorkspaceState } from '../types/workspace.types.ts'

function initialState(clinicalSummary = ''): WorkspaceState {
    return {
        clinicalSummary,
        lastSubmittedNarrative: null,
        lastSuccessfulAssessment: null,
        lifecycle: { status: 'idle' }
    }
}

function restingState(state: WorkspaceState): AssessmentLifecycle {
    return state.lastSuccessfulAssessment?.narrative === state.clinicalSummary.trim()
        ? { status: 'success' } : { status: 'idle' }
}

export function useClinicalAssessment() {
    const [state, setState] = useState<WorkspaceState>(initialState)
    const active = useRef<AbortController | null>(null)
    const { clinicalSummary, lastSubmittedNarrative, lastSuccessfulAssessment, lifecycle } = state
    const { status } = lifecycle
    const busy = status === 'analyzing' || status === 'refining'
    const isStale = lastSuccessfulAssessment !== null && clinicalSummary.trim() !== lastSuccessfulAssessment.narrative
    const canRetry = status === 'error' && !lifecycle.validation && lastSubmittedNarrative !== null

    // Invalidate ownership before aborting, even when a transport ignores cancellation.
    function abortActive() {
        const controller = active.current
        active.current = null
        controller?.abort()
    }

    useEffect(() => abortActive, [])

    function reset(narrative = '') {
        abortActive()
        setState(initialState(narrative))
    }

    function change(next: string) {
        if (!state.lastSuccessfulAssessment) abortActive()
        setState(current => {
            const edited = { ...current, clinicalSummary: next }
            return { ...edited, lifecycle: restingState(edited) }
        })
    }

    function cancel() {
        if (!active.current) return
        abortActive()
        setState(current => ({ ...current, lifecycle: restingState(current) }))
    }

    async function run(narrative: string) {
        if (active.current) return
        const controller = new AbortController()
        active.current = controller
        const submitted = narrative.trim()
        setState(current => ({
            ...current,
            lastSubmittedNarrative: submitted,
            lifecycle: { status: current.lastSuccessfulAssessment ? 'refining' : 'analyzing' }
        }))

        try {
            const response = await submit({ clinicalSummary: submitted }, controller.signal)
            if (active.current !== controller) return
            setState(current => ({
                ...current,
                lastSuccessfulAssessment: { narrative: submitted, response },
                lifecycle: { status: 'success' }
            }))
        } catch (cause: unknown) {
            if (active.current !== controller) return
            if (isAbortError(cause)) {
                cancel()
                return
            }
            const validation = cause instanceof HttpError && cause.kind === 'invalid-request'
            const message = cause instanceof HttpError
                ? cause.message : 'Unable to verify assessment. Check the API and try again.'
            setState(current => ({
                ...current,
                // Client-side validation failures never reached the server.
                lastSubmittedNarrative: validation ? lastSubmittedNarrative : submitted,
                lifecycle: { status: 'error', validation, message }
            }))
        } finally {
            if (active.current === controller) active.current = null
        }
    }

    function retry() {
        if (canRetry) return run(lastSubmittedNarrative)
    }

    return {
        clinicalSummary, lastSubmittedNarrative, lastSuccessfulAssessment,
        status, busy, isStale, canRetry,
        error: lifecycle.status === 'error' && !lifecycle.validation ? lifecycle.message : '',
        validationError: lifecycle.status === 'error' && lifecycle.validation ? lifecycle.message : '',
        alert: warning({ clinicalSummary }),
        analyze: () => run(clinicalSummary), analyzeNarrative: (narrative: string) => run(narrative), change, cancel, retry, reset
    }
}
