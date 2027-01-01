import type { Assessment } from '../../../../../../shared/clinical.ts'
import { AssessmentLimitations } from './AssessmentLimitations.tsx'
import { ClinicalConsiderations } from './ClinicalConsiderations.tsx'
import { PatientOverview } from './PatientOverview.tsx'
import { SymptomsCard } from './SymptomsCard.tsx'
import { MissingInformationCard } from './MissingInformationCard.tsx'

import { DifferentialDiagnosisList } from './DifferentialDiagnosisList.tsx'

interface Props {
    data: Assessment
    onTarget: (index: number) => void
}

export function ClinicalAssessmentPanel({ data, onTarget }: Props) {
    return <div className="grid gap-4" data-report-part>
        <PatientOverview data={data} />
        <SymptomsCard symptoms={data.symptoms_extracted} />
        <MissingInformationCard items={data.symptoms_extracted.missing_information} />
        <DifferentialDiagnosisList diagnoses={data.differential_diagnoses} onTarget={onTarget} />
        <ClinicalConsiderations items={data.clinical_considerations} />
        <AssessmentLimitations items={data.limitations} />
    </div>
}
