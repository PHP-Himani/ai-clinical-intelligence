import type { Case } from '../../../../../shared/clinical.ts'

export const syntheticCases = [
    {
        label: 'Fever',
        clinicalSummary: 'Age: 35\nFever for three days with headache, body pain and weakness. No vomiting.'
    },
    {
        label: 'Cough',
        clinicalSummary: 'Age: 42\nDry cough and sore throat for five days. Denies fever and shortness of breath.'
    },
    {
        label: 'Chest pressure',
        clinicalSummary: 'Age: 57\nSudden sweating and nausea. My chest feels heavy and I am gasping for air.'
    },
    {
        label: 'Suspected pneumonia/sepsis',
        clinicalSummary: '58-year-old male with diabetes and hypertension. Fever for 5 days, productive cough for 4 days and severe shortness of breath today. BP 90/60 mmHg, HR 118/min, RR 30/min, SpO2 89% on room air.'
    },
    {
        label: 'Chest pain',
        clinicalSummary: 'Sudden chest pain at rest with sweating and nausea for 20 minutes. The chest feels tight and the pain extends to the left arm.'
    },
    {
        label: 'Breathlessness',
        clinicalSummary: 'Breathlessness worsening over two hours. The patient is gasping for air and can speak only a few words at a time.'
    }
] as const satisfies readonly (Case & { label: string })[]
