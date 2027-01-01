import type { Assessment } from '../../../../shared/clinical.ts'

type Context = Assessment['patient_context']
const labelledAge = /^age(?:d)?\s*[:=]?\s*(\d{1,3})\b(?!\.\d|\s*(?:mo|months?|weeks?|days?|hours?)\b)(?:[ -]*(?:years?|yrs?)(?:[ -]+old)?)?/
const yearsOld = /^(\d{1,3})[ -]*(?:(?:years?|yrs?)[ -]+old|y\/?o)\b/
const relative = /\b(?:relative|parents?|mother|father|siblings?|brother|sister|daughter|son|partner|wife|husband|friend|caregiver|grandmother|grandfather|family history)\b/
const uncertain = /\b(?:possibly|maybe|approximately|about|uncertain|estimated|either|or|versus|vs|unclear|not sure|around|likely|to)\b|[?~]|\d\s*[-/]\s*\d/

function explicitSex(text: string): Context['sex'] {
    const label = text.match(/^(?:biological )?sex\s*[:=]?\s*/)
    const value = text.slice(label?.[0].length ?? 0).match(/^(female|male|woman|man|other|not_specified)\b/)?.[1]
    if (value === 'woman' || value === 'female') return 'female'
    if (value === 'man' || value === 'male') return 'male'
    if (label && (value === 'other' || value === 'not_specified')) return value
    return null
}

// Only patient descriptors and explicit fields count. Never search arbitrary numbers in history.
export function documentedContext(summary: string): Context {
    const ages = new Set<number>()
    const sexes = new Set<Context['sex']>()
    const clauses = summary.toLowerCase().split(/[;\n]|[.!?](?=\s|$)|,(?=\s*(?:age|sex|patient)\b)/)
    for (const clause of clauses) {
        const lead = clause.trim().split(/\b(?:reports|presents|with|complains|has|denies|experiencing)\b/)[0]
        if (uncertain.test(lead) || relative.test(lead) || /(?:male|female)\s*\/|\b(?:male|female)\b.*\b(?:male|female)\b/.test(lead)) continue
        const text = lead.replace(/^(?:the )?(?:patient|pt)\b\s*(?:is|:|,)?\s*/, '').replace(/^an?\s+/, '')
        const age = labelledAge.exec(text) ?? yearsOld.exec(text)
        if (age) ages.add(Number(age[1]))
        const sex = explicitSex(text.slice(age?.[0].length ?? 0).replace(/^[,\s]+/, ''))
        if (sex) sexes.add(sex)
    }
    const [age] = ages
    return { age: ages.size === 1 && age <= 130 ? age : null, sex: sexes.size === 1 ? [...sexes][0] : null }
}
