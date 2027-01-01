export const input={clinicalSummary:'Fever for three days with fatigue.'}
export const example={
 clinical_summary:input.clinicalSummary,patient_context:{age:null,sex:null},
 symptoms_extracted:{primary:[{name:'Fever',duration:'three days',severity:null}],associated:[],negative:[],missing_information:['Temperature']},
 differential_diagnoses:[{condition:'Viral illness',clinical_reasoning:'Nonspecific systemic symptoms',supporting_findings:['Fever'],contradictory_findings:[],missing_findings:['Examination'],alternatives:[],evidence_strength:'limited',follow_up_questions:[]}],
 urgency_assessment:{level:'insufficient_information',reason:'Missing vital signs',red_flags:[]},
 follow_up_questions:['What was the peak temperature?'],suggested_investigations:[],clinical_considerations:[],limitations:['No examination'],doctor_review_required:true
}
