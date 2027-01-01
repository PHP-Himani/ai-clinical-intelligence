import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'
import {transformSync} from 'esbuild'
import test from 'node:test'
import assert from 'node:assert/strict'
import {JSDOM} from 'jsdom'
import {example,input} from './sample.ts'
import {request} from '../shared/clinical.ts'
import {syntheticCases} from '../client/src/features/clinical-intelligence/constants/syntheticCases.ts'
registerHooks({load(url,ctx,next){
 if(!url.endsWith('.tsx'))return next(url,ctx)
 return {shortCircuit:true,format:'module',source:transformSync(readFileSync(new URL(url),'utf8'),{loader:'tsx',jsx:'automatic'}).code}
}})
const {window}=new JSDOM('<body/>',{url:'http://localhost'})
Object.assign(globalThis,{window,document:window.document,HTMLElement:window.HTMLElement,Node:window.Node})
const {render,fireEvent,screen,cleanup,act,renderHook}=await import('@testing-library/react')
const {createElement}=await import('react')
const {useClinicalAssessment}=await import('../client/src/features/clinical-intelligence/hooks/useClinicalAssessment.ts')
const {App}=await import('../client/src/app/App.tsx')
test('loading, error, differential and stale result removal',async()=>{
 let respond
 globalThis.fetch=async url=>url.endsWith('health')?Response.json({success:true,configured:true}):new Promise(resolve=>{respond=resolve})
 render(createElement(App))
 const notes=screen.getByRole('textbox',{name:'Clinical narrative'})
 fireEvent.change(notes,{target:{value:input.clinicalSummary}})
 const button=screen.getByRole('button',{name:'Analyze Case'})
 fireEvent.click(button)
 assert.ok(button.disabled)
 assert.ok(screen.getByRole('status'))
 respond(Response.json({success:false,error:'Unavailable'},{status:503}))
 await screen.findByText('Unavailable')
 fireEvent.click(button)
 respond(Response.json({success:true,data:example}))
 await screen.findByText(/Viral illness/)
 fireEvent.click(screen.getByText('Chest pressure'))
 assert.equal(screen.queryByText(/Viral illness/),null)
 assert.match(screen.getByRole('alert').textContent,/emergency/)
 fireEvent.click(button)
 respond(Response.json({success:false,error:'Provider offline'},{status:503}))
 await screen.findByText('Provider offline')
 assert.ok(screen.getByText(/Possible emergency/))
})

test.afterEach(cleanup)

test('cancelling ignores late results and unmount aborts the active request', async () => {
 const calls: { signal: AbortSignal, resolve: (response: Response) => void }[] = []
 globalThis.fetch = async (url, options) => {
  if (String(url).endsWith('/health')) return Response.json({success:true,configured:true})
  const signal = options?.signal
  assert.ok(signal)
  return new Promise<Response>(resolve => calls.push({signal,resolve}))
 }
 const view = render(createElement(App))
 fireEvent.click(screen.getByText('Fever'))
 const button = screen.getByRole('button',{name:'Analyze Case'})
 fireEvent.click(button)
 fireEvent.submit(button.closest('form'))
 assert.equal(calls.length,1)
 fireEvent.click(screen.getByText('Cancel'))
 assert.ok(calls[0].signal.aborted)
 fireEvent.click(button)
 await act(async () => calls[0].resolve(Response.json({success:true,data:example})))
 assert.equal(screen.queryByText(/Viral illness/),null)
 assert.ok(screen.getByRole('status'))
 view.unmount()
 assert.ok(calls[1].signal.aborted)
})

test('form validates before sending and refuses an invalid assessment', async () => {
 const bodies: unknown[] = []
 globalThis.fetch = async (url, options) => {
  if (String(url).endsWith('/health')) return Response.json({success:true,configured:true})
  bodies.push(JSON.parse(String(options?.body)))
  return Response.json({success:true,data:{...example,doctor_review_required:false}})
 }
 render(createElement(App))
 const notes = screen.getByRole('textbox',{name:'Clinical narrative'})
 const button = screen.getByRole('button',{name:'Analyze Case'})
 fireEvent.change(notes,{target:{value:input.clinicalSummary+' name@example.com'}})
 fireEvent.click(button)
 await screen.findByText(/Remove possible identifiers/)
 assert.equal(bodies.length,0)
 const narrative='Age: 35\nSex: female\n'+input.clinicalSummary+'\nNo cough.'
 fireEvent.change(notes,{target:{value:narrative}})
 fireEvent.click(button)
 await screen.findByText(/Unable to verify assessment/)
 assert.deepEqual(bodies,[{clinicalSummary:'Age: 35\nSex: female\n'+input.clinicalSummary+'\nNo cough.'}])
 assert.equal(screen.queryByText(/Viral illness/),null)
})

test('physician review, copy, print and reset remain available after success', async t => {
 globalThis.fetch = async url => Response.json(String(url).endsWith('/health') ? {success:true,configured:true} : {success:true,data:example})
 const print = t.mock.method(window,'print',()=>{})
 const scroll = t.mock.method(window,'scrollTo',()=>{})
 const writeText = t.mock.fn(async (_value:string)=>{})
 const original = Object.getOwnPropertyDescriptor(navigator,'clipboard')
 Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText}})
 t.after(()=>{
  if (original) Object.defineProperty(navigator,'clipboard',original)
  else Reflect.deleteProperty(navigator,'clipboard')
 })
 render(createElement(App))
 const notes = screen.getByRole('textbox',{name:'Clinical narrative'})
 fireEvent.change(notes,{target:{value:input.clinicalSummary}})
 fireEvent.click(screen.getByRole('button',{name:'Analyze Case'}))
 await screen.findByText(/independent physician review/)
 const report = document.getElementById('report')
 assert.ok(report)
 // jsdom does not compute rendered innerText.
 const parts = Array.from(report.querySelectorAll('[data-report-part]'))
 assert.equal(parts.length,3)
 for (const part of parts) Object.defineProperty(part,'innerText',{value:part.textContent})
 fireEvent.click(screen.getByText('Copy assessment'))
 await screen.findByText('Copied')
 assert.equal(writeText.mock.calls[0].arguments[0],'Synthetic clinical assessment\n'+parts.map(part=>part.textContent).join('\n\n'))
 const copied = writeText.mock.calls[0].arguments[0]
 assert.match(copied,/Missing vital signs/)
 assert.match(copied,/Viral illness/)
 assert.match(copied,/What was the peak temperature/)
 assert.doesNotMatch(copied,/Analyze Case|New Case|Copy assessment/)
 fireEvent.click(screen.getByText('Print'))
 assert.equal(print.mock.callCount(),1)
 fireEvent.click(screen.getByText('New Case'))
 assert.equal(scroll.mock.callCount(),1)
 assert.equal(notes.value,'')
 assert.equal(document.getElementById('report'),null)
})

test('tab navigation wraps, skips disabled tabs and links each active panel', async () => {
 const {Tabs}=await import('../client/src/components/ui/Tabs.tsx')
 render(createElement(Tabs,{label:'Guide',items:[
  {label:'First',content:'Overview'},
  {label:'Unavailable',content:'Disabled',disabled:true},
  {label:'Last',content:'Instructions'}
 ]}))
 const [first,disabled,last]=screen.getAllByRole('tab')
 assert.ok(disabled.hasAttribute('disabled'))
 assert.equal(first.tabIndex,0)
 assert.equal(last.tabIndex,-1)
 first.focus()
 for (const [key,target] of [
  ['ArrowRight',last],['ArrowRight',first],['ArrowLeft',last],['Home',first],['End',last]
 ] as const) {
  fireEvent.keyDown(document.activeElement,{key})
  assert.equal(document.activeElement,target)
  assert.equal(target.tabIndex,0)
  assert.equal(target.getAttribute('aria-selected'),'true')
  const panel=screen.getByRole('tabpanel')
  assert.equal(panel.id,target.getAttribute('aria-controls'))
  assert.equal(panel.getAttribute('aria-labelledby'),target.id)
 }
 fireEvent.click(first)
 assert.equal(screen.getByRole('tabpanel').textContent,'Overview')
})

test('accordion uses a native button and a labelled collapsible region',async()=>{
 const {Accordion}=await import('../client/src/components/ui/Accordion.tsx')
 render(createElement(Accordion,{heading:'Details',children:'More information'}))
 const toggle=screen.getByRole('button',{name:'Details'})
 assert.equal(toggle.tagName,'BUTTON')
 assert.equal(toggle.getAttribute('type'),'button')
 assert.equal(toggle.getAttribute('aria-expanded'),'false')
 assert.equal(screen.queryByRole('region'),null)
 toggle.focus()
 fireEvent.click(toggle)
 assert.equal(document.activeElement,toggle)
 assert.equal(toggle.getAttribute('aria-expanded'),'true')
 assert.equal(screen.getByRole('region',{name:'Details'}).id,toggle.getAttribute('aria-controls'))
 fireEvent.click(toggle)
 assert.equal(screen.queryByRole('region'),null)
})

test('field controls retain native attributes and associate hints, errors and labels',async()=>{
 const {Input}=await import('../client/src/components/ui/Input.tsx')
 const {Select}=await import('../client/src/components/ui/Select.tsx')
 const {Textarea}=await import('../client/src/components/ui/Textarea.tsx')
 render(createElement('div',null,
  createElement('span',{id:'external'},'External'),
  createElement(Input,{id:'amount',label:'Amount',type:'number',min:1,required:true,
    'aria-describedby':'external',hint:'Whole numbers',error:'Enter a positive number'}),
  createElement(Select,{label:'Category',disabled:true}),
  createElement(Textarea,{label:'Notes',rows:4,maxLength:40})
 ))
 const amount=screen.getByRole('spinbutton',{name:'Amount'})
 assert.equal(amount.id,'amount')
 assert.equal(amount.getAttribute('min'),'1')
 assert.ok(amount.hasAttribute('required'))
 assert.equal(amount.getAttribute('aria-invalid'),'true')
 assert.equal(amount.getAttribute('aria-describedby'),'external amount-hint amount-error')
 assert.equal(screen.getByRole('alert').id,'amount-error')
 const select=screen.getByLabelText('Category')
 const notes=screen.getByLabelText('Notes')
 assert.notEqual(select.id,notes.id)
 assert.ok(select.hasAttribute('disabled'))
 assert.equal(notes.getAttribute('maxlength'),'40')
 assert.equal(notes.getAttribute('rows'),'4')
})

test('loading and disabled buttons prevent activation and expose busy state',async t=>{
 const {Button}=await import('../client/src/components/ui/Button.tsx')
 const onClick=t.mock.fn()
 const view=render(createElement(Button,{loading:true,onClick},'Save'))
 const save=screen.getByRole('button',{name:'Save'})
 assert.equal(save.getAttribute('aria-busy'),'true')
 assert.ok(save.hasAttribute('disabled'))
 fireEvent.click(save)
 view.rerender(createElement(Button,{disabled:true,onClick},'Save'))
 fireEvent.click(save)
 assert.equal(onClick.mock.callCount(),0)
 view.rerender(createElement(Button,{type:'submit',onClick},'Save'))
 assert.equal(save.getAttribute('type'),'submit')
 fireEvent.click(save)
 assert.equal(onClick.mock.callCount(),1)
})

test('shell renders the clinical route, one current module and persistent safety notices', async () => {
 const requests: string[] = []
 globalThis.fetch = async url => {
  requests.push(String(url))
  return Response.json({success:true,configured:true})
 }
 render(createElement(App))
 const header=screen.getByRole('banner')
 assert.ok(header.contains(await screen.findByText('AI configured')))
 assert.ok(header.contains(screen.getByText('AI Clinical Intelligence')))
 const nav=screen.getByRole('navigation',{name:'Modules'})
 const current=screen.getByRole('link',{name:'Clinical workspace'})
 assert.equal(nav.querySelectorAll('a').length,1)
 assert.equal(current.getAttribute('aria-current'),'page')
 assert.equal(current.getAttribute('href'),'/')
 assert.equal(screen.queryByLabelText('Dev theme'),null)
 assert.ok(screen.getByRole('main').contains(screen.getByRole('heading',{name:'Clinical workspace'})))
 const footer=screen.getByRole('contentinfo')
 assert.match(footer.textContent,/Synthetic data only/)
 assert.match(footer.textContent,/AI-generated clinical decision support/)
 assert.match(footer.textContent,/Physician review required/)
 assert.deepEqual(requests,['/api/v1/health'])
})

test('unknown URLs keep the shell and module navigation returns to the workspace', async t => {
 window.history.replaceState(null,'','/missing-module')
 t.after(()=>window.history.replaceState(null,'','/'))
 globalThis.fetch=async()=>Response.json({success:true,configured:false})
 render(createElement(App))
 await screen.findByText('AI setup required')
 assert.ok(screen.getByRole('heading',{name:'Page not found'}))
 const link=screen.getByRole('link',{name:'Clinical workspace'})
 assert.equal(link.getAttribute('aria-current'),null)
 fireEvent.click(link)
 await screen.findByRole('heading',{name:'Clinical workspace'})
 assert.equal(link.getAttribute('aria-current'),'page')
 assert.equal(window.location.pathname,'/')
})

test('development themes cover the shell and preserve the active case and warning',async()=>{
 let checks=0
 globalThis.fetch=async()=>{checks++;return Response.json({success:true,configured:true})}
 render(createElement(App,{development:true}))
 await screen.findByText('AI configured')
 const selector=screen.getByRole('combobox',{name:'Dev theme'})
 const shell=selector.closest('[data-theme]')
 assert.ok(shell)
 assert.equal(shell.getAttribute('data-theme'),'Ocean')
 for(const landmark of ['banner','main','contentinfo']) assert.ok(shell.contains(screen.getByRole(landmark)))
 fireEvent.click(screen.getByText('Chest pressure'))
 const notes=screen.getByRole('textbox',{name:'Clinical narrative'})
 const draft=notes.value
 for (const theme of ['Evergreen','Iris','Ocean']) {
  fireEvent.change(selector,{target:{value:theme}})
  assert.equal(shell.getAttribute('data-theme'),theme)
  assert.equal(screen.getByRole('textbox',{name:'Clinical narrative'}).value,draft)
  assert.equal(screen.getByRole('alert').getAttribute('data-tone'),'danger')
 }
 assert.equal(checks,1)
})

test('health errors keep the page usable and a late health check does not affect the assessment',async()=>{
 globalThis.fetch=async()=>{throw new Error('offline')}
 const view=render(createElement(App))
 await screen.findByText('API offline')
 assert.ok(screen.getByRole('button',{name:'Analyze Case'}))
 view.unmount()
 const health=Promise.withResolvers<Response>()
 globalThis.fetch=async url=>String(url).endsWith('/health')?health.promise:Response.json({success:true,data:example})
 render(createElement(App))
 fireEvent.change(screen.getByRole('textbox',{name:'Clinical narrative'}),{target:{value:input.clinicalSummary}})
 fireEvent.click(screen.getByRole('button',{name:'Analyze Case'}))
 await screen.findByText(/Viral illness/)
 await act(async()=>health.resolve(Response.json({success:true,configured:false})))
 assert.ok(screen.getByText('AI setup required'))
 assert.ok(screen.getByText(/Viral illness/))
})

test('single narrative validates trimmed contract limits and posts no inferred demographics', async () => {
 const bodies: unknown[] = []
 globalThis.fetch = async (url, options) => {
  if (String(url).endsWith('/health')) return Response.json({success:true,configured:true})
  bodies.push(JSON.parse(String(options?.body)))
  return Response.json({success:true,data:example})
 }
 render(createElement(App))
 const editor = screen.getByRole('textbox',{name:'Clinical narrative'})
 const submit = screen.getByRole('button',{name:'Analyze Case'})
 const { minLength, maxLength } = request.shape.clinicalSummary
 assert.ok(minLength && maxLength)
 assert.equal(screen.getAllByRole('textbox').length,1)
 assert.equal(screen.queryByRole('spinbutton'),null)
 assert.equal(screen.queryByLabelText(/Biological Sex/),null)
 for (const value of ['', '   ', '  '+'a'.repeat(minLength-1)+'  ', 'a'.repeat(maxLength+1)]) {
  fireEvent.change(editor,{target:{value}})
  fireEvent.click(submit)
  const error = await screen.findByRole('alert')
  assert.equal(editor.getAttribute('aria-invalid'),'true')
  assert.ok(editor.getAttribute('aria-describedby')?.split(' ').includes(error.id))
  assert.equal(bodies.length,0)
 }
 for (const length of [minLength,maxLength]) {
  const text='a'.repeat(length)
  fireEvent.change(editor,{target:{value:'  '+text+'  '}})
  assert.ok(screen.getByText(length+' / '+maxLength+' characters'))
  fireEvent.click(submit)
  await screen.findByText(/Viral illness/)
  assert.deepEqual(bodies.at(-1),{clinicalSummary:text})
 }
 assert.equal(bodies.length,2)
 fireEvent.click(screen.getByRole('button',{name:'Clear'}))
 assert.equal(screen.queryByText(/Viral illness/),null)
 assert.ok(document.activeElement === editor)
 assert.ok(screen.getByText('0 / '+maxLength+' characters'))
})

test('all synthetic cases populate a valid editable narrative and warn before any POST',async()=>{
 const urls: string[]=[]
 globalThis.fetch=async url=>{
  urls.push(String(url))
  return Response.json({success:true,configured:true})
 }
 render(createElement(App))
 await screen.findByText('AI configured')
 const editor=screen.getByRole('textbox',{name:'Clinical narrative'})
 assert.deepEqual(syntheticCases.map(item=>item.label),[
  'Fever','Cough','Chest pressure','Suspected pneumonia/sepsis','Chest pain','Breathlessness'
 ])
 for (const item of syntheticCases) {
  const button=screen.getByRole('button',{name:item.label})
  fireEvent.click(button)
  assert.equal(button.getAttribute('aria-pressed'),'true')
  assert.equal(editor.value,item.clinicalSummary)
  assert.equal(request.safeParse({clinicalSummary:editor.value}).success,true)
  if(item.label==='Fever'||item.label==='Cough') assert.equal(screen.queryByRole('alert'),null)
  else assert.match(screen.getByRole('alert').textContent,/Possible emergency/)
 }
 fireEvent.click(screen.getByRole('button',{name:'Clear'}))
 assert.equal(editor.value,'')
 assert.equal(screen.queryByRole('alert'),null)
 assert.deepEqual(urls,['/api/v1/health'])
})

test('cancellation retains the exact synthetic narrative and independent warning',async()=>{
 const pending=Promise.withResolvers<Response>()
 const requests: RequestInit[]=[]
 globalThis.fetch=async (url,options)=>{
  if(String(url).endsWith('/health'))return Response.json({success:true,configured:true})
  assert.ok(options)
  requests.push(options)
  return pending.promise
 }
 render(createElement(App))
 fireEvent.click(screen.getByRole('button',{name:'Suspected pneumonia/sepsis'}))
 const editor=screen.getByRole('textbox',{name:'Clinical narrative'})
 const original=editor.value
 fireEvent.click(screen.getByRole('button',{name:'Analyze Case'}))
 assert.deepEqual(JSON.parse(String(requests[0].body)),{clinicalSummary:original})
 assert.match(screen.getByRole('alert').textContent,/Possible emergency/)
 fireEvent.click(screen.getByRole('button',{name:'Cancel'}))
 assert.ok(requests[0].signal?.aborted)
 await act(async()=>pending.resolve(Response.json({success:true,data:example})))
 assert.equal(editor.value,original)
 assert.equal(screen.queryByRole('status'),null)
 assert.equal(screen.queryByText(/Viral illness/),null)
 assert.match(screen.getByRole('alert').textContent,/Possible emergency/)
 assert.equal(requests.length,1)
})

test('failed repeat analysis labels the previous report even after the narrative changes',async()=>{
 let submissions=0
 globalThis.fetch=async url=>{
  if(String(url).endsWith('/health'))return Response.json({success:true,configured:true})
  return ++submissions===1 ? Response.json({success:true,data:example})
   : Response.json({success:false,error:'Unavailable'},{status:503})
 }
 render(createElement(App))
 const editor=screen.getByRole('textbox',{name:'Clinical narrative'})
 fireEvent.change(editor,{target:{value:input.clinicalSummary}})
 const submit=screen.getByRole('button',{name:'Analyze Case'})
 fireEvent.click(submit)
 await screen.findByText(/Viral illness/)
 fireEvent.click(submit)
 await screen.findByText('Unavailable')
 assert.ok(screen.getByText('Previous assessment'))
 assert.ok(screen.getByText(/Viral illness/))
 fireEvent.change(editor,{target:{value:'Another synthetic case with persistent cough.'}})
 assert.ok(screen.getByText(/Viral illness/))
})

function deferredAssessments() {
    const calls: {
        body: unknown
        signal: AbortSignal
        resolve: (response: Response) => void
        reject: (reason: Error) => void
    }[] = []
    globalThis.fetch = async (url, options) => {
        if (String(url).endsWith('health')) return Response.json({success:true,configured:true})
        const signal = options?.signal
        assert.ok(signal)
        const { promise, resolve, reject } = Promise.withResolvers<Response>()
        calls.push({ body: JSON.parse(String(options?.body)), signal, resolve, reject })
        return promise
    }
    return calls
}

test('assessment lifecycle pairs the normalized input with validated data and prompt metadata', async () => {
    const calls = deferredAssessments()
    const { result } = renderHook(useClinicalAssessment)
    assert.equal(result.current.status, 'idle')
    assert.equal(result.current.lastSubmittedNarrative, null)
    act(() => result.current.change('  ' + input.clinicalSummary + '  '))
    assert.equal(calls.length, 0)
    act(() => {
        void result.current.analyze()
        void result.current.analyze()
    })
    assert.equal(calls.length, 1)
    assert.equal(result.current.status, 'analyzing')
    assert.equal(result.current.busy, true)
    assert.deepEqual(calls[0].body, input)
    const response = { success: true, data: example, promptVersion: '1.4.1' }
    await act(async () => calls[0].resolve(Response.json(response)))
    assert.equal(result.current.status, 'success')
    assert.equal(result.current.lastSubmittedNarrative, input.clinicalSummary)
    assert.deepEqual(result.current.lastSuccessfulAssessment, { narrative: input.clinicalSummary, response })
    assert.equal(result.current.isStale, false)
    act(() => result.current.change(input.clinicalSummary + ' No cough.'))
    assert.equal(result.current.isStale, true)
    assert.equal(calls.length, 1)
    act(() => result.current.change(input.clinicalSummary))
    assert.equal(result.current.isStale, false)
    assert.equal(result.current.status, 'success')
})

test('invalid refinement preserves the snapshot and retry sends only the edited physician narrative', async () => {
    const calls = deferredAssessments()
    const { result } = renderHook(useClinicalAssessment)
    act(() => result.current.change(input.clinicalSummary))
    act(() => { void result.current.analyze() })
    await act(async () => calls[0].resolve(Response.json({ success: true, data: example, promptVersion: 'old' })))
    const previous = result.current.lastSuccessfulAssessment
    const revised = input.clinicalSummary + ' New cough.'
    act(() => result.current.change(revised))
    act(() => { void result.current.analyze() })
    assert.equal(result.current.status, 'refining')
    assert.equal(result.current.lastSuccessfulAssessment, previous)
    await act(async () => calls[1].resolve(Response.json({ success: true, data: {}, promptVersion: 'invalid' })))
    assert.equal(result.current.status, 'error')
    assert.equal(result.current.lastSuccessfulAssessment, previous)
    assert.equal(result.current.lastSubmittedNarrative, revised)
    assert.equal(result.current.canRetry, true)
    assert.equal(result.current.isStale, true)
    act(() => { void result.current.retry() })
    assert.deepEqual(calls[2].body, { clinicalSummary: revised })
    assert.equal(result.current.status, 'refining')
    await act(async () => calls[2].resolve(Response.json({ success: true, data: example, promptVersion: 'new' })))
    assert.equal(result.current.lastSuccessfulAssessment?.response.promptVersion, 'new')
    assert.equal(result.current.lastSuccessfulAssessment?.narrative, revised)
    assert.equal(result.current.isStale, false)
    assert.equal(result.current.canRetry, false)
    assert.equal(result.current.error, '')
})

test('late errors, cancellation and reset cannot overwrite newer results or restore a cleared case', async () => {
    const calls = deferredAssessments()
    const { result } = renderHook(useClinicalAssessment)
    act(() => result.current.change(input.clinicalSummary))
    act(() => { void result.current.analyze() })
    act(() => result.current.change(input.clinicalSummary + ' Updated notes.'))
    assert.ok(calls[0].signal.aborted)
    act(() => { void result.current.analyze() })
    await act(async () => calls[1].resolve(Response.json({ success: true, data: example })))
    const saved = result.current.lastSuccessfulAssessment
    await act(async () => calls[0].reject(new Error('obsolete')))
    assert.equal(result.current.status, 'success')
    assert.equal(result.current.error, '')
    assert.equal(result.current.lastSuccessfulAssessment, saved)
    act(() => { void result.current.analyze() })
    act(() => result.current.cancel())
    assert.ok(calls[2].signal.aborted)
    assert.equal(result.current.status, 'success')
    assert.equal(result.current.lastSuccessfulAssessment, saved)
    act(() => { void result.current.analyze() })
    act(() => result.current.reset())
    assert.ok(calls[3].signal.aborted)
    await act(async () => {
        calls[3].resolve(Response.json({ success: true, data: example }))
        calls[2].resolve(Response.json({ success: true, data: example }))
    })
    assert.equal(result.current.status, 'idle')
    assert.equal(result.current.clinicalSummary, '')
    assert.equal(result.current.busy, false)
    assert.equal(result.current.lastSubmittedNarrative, null)
    assert.equal(result.current.lastSuccessfulAssessment, null)
})

test('a failed refinement keeps the original input labelled and health independent until explicit retry', async () => {
    const posts: unknown[] = []
    globalThis.fetch = async (url, options) => {
        if (String(url).endsWith('/health')) return Response.json({success:true,configured:true})
        posts.push(JSON.parse(String(options?.body)))
        if (posts.length === 2) return Response.json({ success:false,error:'Provider unavailable' }, {status:503})
        return Response.json({success:true,data:example})
    }
    render(createElement(App))
    const editor = screen.getByRole('textbox',{name:'Clinical narrative'})
    const button = screen.getByRole('button',{name:'Analyze Case'})
    fireEvent.change(editor,{target:{value:input.clinicalSummary}})
    fireEvent.click(button)
    await screen.findByText(/Viral illness/)
    const revised = input.clinicalSummary + ' Now gasping for air.'
    fireEvent.change(editor,{target:{value:revised}})
    assert.ok(screen.getByText(/does not cover these edits/))
    assert.ok(screen.getByText(/Viral illness/))
    fireEvent.click(button)
    await screen.findByText('Provider unavailable')
    assert.ok(screen.getByText('AI configured'))
    assert.ok(screen.getByText('Previous assessment'))
    assert.ok(screen.getByText('Previously assessed narrative').parentElement?.textContent?.includes(input.clinicalSummary))
    assert.ok(screen.getByText(/Possible emergency/))
    assert.equal(screen.queryByText('Copy assessment'),null)
    assert.equal(posts.length,2)
    fireEvent.click(screen.getByRole('button',{name:'Retry'}))
    await screen.findByText('Copy assessment')
    assert.equal(screen.queryByText('Previous assessment'),null)
    assert.deepEqual(posts,[input,{clinicalSummary:revised},{clinicalSummary:revised}])
})


test('workspace keeps urgency and suggestions visible through edits and cancellation', async () => {
    const calls = deferredAssessments()
    render(createElement(App))
    const editor = screen.getByRole('textbox',{name:'Clinical narrative'})
    assert.equal(screen.queryByRole('region',{name:'AI assessment'}),null)
    fireEvent.change(editor,{target:{value:input.clinicalSummary}})
    fireEvent.click(screen.getByText('Analyze Case'))
    calls[0].resolve(Response.json({success:true,data:{
        ...example,
        urgency_assessment:{level:'emergency',reason:'Synthetic warning',red_flags:[]},
        suggested_investigations:[{name:'Temperature check',reason:'Reported fever',evaluates:'Temperature',limitations:'Single observation'}]
    }}))
    const warning = await screen.findByText('Immediate emergency assessment required.')
    assert.ok(warning.closest('[aria-live=polite]'))
    const panels = screen.getByRole('region',{name:'Clinical input'}).parentElement
    assert.ok(panels?.classList.contains('clinical-panels'))
    assert.ok(warning.compareDocumentPosition(panels) & 4)
    assert.ok(panels.contains(screen.getByRole('region',{name:'AI assessment'})))
    const assistant = screen.getByRole('complementary',{name:'Clinical assistant'})
    assert.ok(assistant.contains(screen.getByText('Temperature check')))
    assert.ok(assistant.contains(screen.getByText(example.follow_up_questions[0])))
    assert.ok(assistant.contains(screen.getByRole('textbox',{name:'Free-text answer'})))
    assert.equal(assistant.querySelector('button[type=submit]'),null)
    fireEvent.change(editor,{target:{value:input.clinicalSummary+' Now gasping for air.'}})
    fireEvent.click(screen.getByText('Analyze Case'))
    assert.ok(screen.getByText('Updating assessment...'))
    assert.ok(screen.getByText(/Possible emergency/))
    assert.ok(screen.getByText('Previous AI assessment'))
    assert.ok(screen.getByText(/Viral illness/))
    fireEvent.click(screen.getByText('Cancel'))
    assert.ok(warning.isConnected)
    assert.ok(assistant.isConnected)
    assert.equal(screen.queryByText('Print'),null)
})


async function renderAssessment(data: typeof example | Record<string, unknown>, narrative = input.clinicalSummary) {
    globalThis.fetch = async url => String(url).endsWith('health')
        ? Response.json({success:true,configured:true})
        : Response.json({success:true,data})
    render(createElement(App))
    fireEvent.change(screen.getByRole('textbox',{name:'Clinical narrative'}),{target:{value:narrative}})
    fireEvent.click(screen.getByText('Analyze Case'))
    await screen.findByText('AI-generated clinical summary')
}

for (const [level,tone] of Object.entries({
    emergency:'danger', urgent:'warning', routine:'neutral', insufficient_information:'warning'
})) {
    test('preserves backend urgency alongside independent warning: '+level, async () => {
        await renderAssessment({...example, urgency_assessment:{
            level, reason:'Synthetic clinical reason', red_flags:[]
        }}, 'Synthetic case with chest tightness for one hour.')
        const banner = screen.getByText('Synthetic clinical reason').closest('article')
        assert.equal(banner?.getAttribute('data-tone'),tone)
        assert.equal(banner?.querySelector('h2')?.textContent,'Urgency \u00b7 '+level.replaceAll('_',' '))
        assert.match(banner?.textContent ?? '',/Physician review required/)
        assert.ok(screen.getByText(/Possible emergency/))
        assert.ok(screen.getByText('Unreported warning signs cannot be ruled out.'))
    })
}

test('overview separates supplied demographics and AI summary from physician input', async () => {
    await renderAssessment({...example,patient_context:{age:0,sex:'female'},clinical_summary:'Synthetic AI summary.'},
        'Female, age 0 years. Fever for three days.')
    const overview = screen.getByText('Patient overview').closest('article')
    assert.ok(overview?.contains(screen.getByText('Age: 0')))
    assert.ok(overview?.contains(screen.getByText('Sex: female')))
    assert.ok(overview?.contains(screen.getByText('Synthetic AI summary.')))
    assert.doesNotMatch(overview?.textContent ?? '',/Fever for three days/)
})

for (const sex of [null,'not_specified']) {
    test('omits unknown demographics and handles empty symptoms: '+sex, async () => {
        await renderAssessment({...example, patient_context:{age:null,sex},
            symptoms_extracted:{primary:[],associated:[],negative:[],missing_information:[]}
        }, 'Synthetic 42-year-old male with incomplete notes.')
        const overview = screen.getByText('Patient overview').closest('article')
        assert.doesNotMatch(overview?.textContent ?? '',/Age:|Sex:|null|not_specified|42|male/)
        assert.ok(screen.getByText('No symptoms extracted.'))
        assert.equal(screen.queryByText('Missing information'),null)
        assert.equal(screen.queryByText('Explicitly denied symptoms'),null)
    })
}

test('separates symptom details, denials, unknowns and both red flag statuses', async () => {
    await renderAssessment({...example,symptoms_extracted:{
        ...example.symptoms_extracted,
        associated:[{name:'Fatigue',duration:null,severity:'Mild'}],
        negative:[{name:'Cough',duration:null,severity:null}]
    }, urgency_assessment:{...example.urgency_assessment,red_flags:[
        {status:'reported',sign:'Dizziness',reason:'Reported in notes'},
        {status:'check_for',sign:'Confusion',reason:'Requires clarification'}
    ]}})
    const group = (name:string) => screen.getByRole('region',{name}).textContent ?? ''
    assert.match(group('Primary symptoms'),/Fever.*Duration: three days/)
    assert.doesNotMatch(group('Primary symptoms'),/Severity/)
    assert.match(group('Associated symptoms'),/Fatigue.*Severity: Mild/)
    assert.doesNotMatch(group('Associated symptoms'),/Duration/)
    assert.match(group('Explicitly denied symptoms'),/Cough/)
    assert.doesNotMatch(group('Explicitly denied symptoms'),/Temperature|Duration|Severity/)
    assert.ok(screen.getByText('Missing information').closest('article')?.contains(screen.getByText('Temperature')))
    assert.match(group('Reported red flags'),/Dizziness.*Reported in notes/)
    assert.doesNotMatch(group('Reported red flags'),/Confusion/)
    assert.match(group('Check for'),/Confusion.*Requires clarification/)
    assert.doesNotMatch(group('Check for'),/Dizziness/)
})


test('diagnoses retain API order, expand independently and label evidence without probabilities', async () => {
    const first = example.differential_diagnoses[0]
    await renderAssessment({...example, differential_diagnoses:[
        first,
        {...first, condition:'Second possibility', evidence_strength:'strong',
            clinical_reasoning:'Second rationale', contradictory_findings:['Conflicting observation'],
            alternatives:['Another possibility']}
    ]})
    const list = screen.getByRole('region',{name:'Differential diagnoses'})
    const toggles = Array.from(list.querySelectorAll('button[aria-expanded]'))
    assert.deepEqual(toggles.map(button => button.textContent),['1. Viral illness','2. Second possibility'])
    assert.deepEqual(toggles.map(button => button.getAttribute('aria-expanded')),['true','false'])
    assert.equal(screen.getAllByText('AI-assessed supporting clinical evidence').length,2)
    assert.deepEqual(Array.from(list.querySelectorAll('.ui-badge'),badge => badge.textContent),['limited','strong'])
    assert.doesNotMatch(list.textContent ?? '',/%|probability|confidence|literature grade/i)
    const second = document.getElementById(toggles[1].getAttribute('aria-controls') ?? '')
    assert.ok(second?.hidden)
    fireEvent.click(toggles[1])
    assert.equal(second.hidden,false)
    assert.equal(toggles[0].getAttribute('aria-expanded'),'true')
    for (const text of ['Second rationale','Conflicting observation','Another possibility','Examination','Fever']) {
        assert.ok(second.textContent?.includes(text))
    }
    fireEvent.click(toggles[0])
    assert.equal(toggles[0].getAttribute('aria-expanded'),'false')
    assert.equal(second.hidden,false)
})

test('empty findings preserve uncertainty and omit unavailable targeted actions', async () => {
    await renderAssessment({...example,differential_diagnoses:[{
        ...example.differential_diagnoses[0], supporting_findings:[],missing_findings:[]
    }]})
    assert.equal(screen.getAllByText('None listed by the AI.').length,3)
    assert.ok(screen.getByText(/does not rule this diagnosis in or out/))
    assert.equal(screen.queryByRole('button',{name:'Answer Targeted Questions'}),null)
    assert.equal(screen.queryByText('Targeted questions'),null)
})

test('targeted navigation focuses the matching assistant questions', async () => {
    const first = example.differential_diagnoses[0]
    await renderAssessment({...example, differential_diagnoses:[
        {...first,follow_up_questions:['First question?']},
        {...first,condition:'Second possibility',follow_up_questions:['Second question?']}
    ]})
    fireEvent.click(screen.getByRole('button',{name:/2. Second possibility/}))
    const actions = screen.getAllByRole('button',{name:'Answer Targeted Questions'})
    assert.equal(actions.length,2)
    const assistant = screen.getByRole('complementary',{name:'Clinical assistant'})
    for (const index of [1,0]) {
        fireEvent.click(screen.getByRole('tab',{name:'Investigations'}))
        fireEvent.click(actions[index])
        assert.equal(screen.getByRole('tab',{name:'Follow-up Questions'}).getAttribute('aria-selected'),'true')
        const target = document.activeElement
        assert.ok(target && assistant.contains(target))
        assert.ok(target.textContent?.includes(index ? 'Second question?' : 'First question?'))
        assert.ok(target.querySelector('textarea'))
        assert.equal(target.querySelector('[aria-pressed=true]'),null)
    }
})


test('assistant filters possible diagnoses and returns to general questions', async () => {
    const first = example.differential_diagnoses[0]
    await renderAssessment({...example,differential_diagnoses:[
        first, {...first,condition:'Alternative',follow_up_questions:['Targeted question?']}
    ]})
    const panel = screen.getByRole('tabpanel',{name:'Follow-up Questions'})
    const select = screen.getByRole('combobox',{name:'Question focus'})
    assert.equal(select.querySelectorAll('option').length,2)
    fireEvent.change(select,{target:{value:'1'}})
    assert.ok(panel.textContent?.includes('Possible diagnosis: Alternative'))
    assert.ok(panel.textContent?.includes('Targeted question?'))
    assert.ok(screen.getByText('General follow-up questions').closest('[hidden]'))
    fireEvent.click(screen.getByRole('button',{name:'Back to general questions'}))
    assert.equal(screen.getByText('General follow-up questions').closest('[hidden]'),null)
    assert.ok(!panel.textContent?.includes('Targeted question?'))
    fireEvent.click(screen.getByRole('button',{name:'2. Alternative'}))
    fireEvent.click(screen.getByRole('button',{name:'Answer Targeted Questions'}))
    fireEvent.click(screen.getByRole('button',{name:'Analyze Case'}))
    await screen.findByText('General follow-up questions', {selector:'div:not([hidden]) > h3'})
    assert.equal(screen.queryByText('Possible diagnosis: Alternative'),null)
})

test('keyboard tabs expose read-only expandable investigation details and physician review context', async () => {
    await renderAssessment({...example,clinical_considerations:['Synthetic consideration'],
        suggested_investigations:[{name:'Temperature check',reason:'Reported fever',evaluates:'Temperature trend',limitations:'Single reading'}]})
    fireEvent.keyDown(screen.getByRole('tab',{name:'Follow-up Questions'}),{key:'ArrowRight'})
    const tab = screen.getByRole('tabpanel',{name:'Investigations'})
    const button = screen.getByRole('button',{name:'Temperature check'})
    assert.ok(tab.contains(button))
    assert.equal(button.getAttribute('aria-expanded'),'false')
    fireEvent.click(button)
    const details = screen.getByRole('region',{name:'Temperature check'})
    assert.match(details.textContent ?? '',/Reason Reported fever.*Evaluates Temperature trend.*Limitations Single reading/)
    assert.equal(tab.querySelector('input,textarea'),null)
    assert.equal(screen.getByRole('combobox',{name:'Local status'}).value,'')
    assert.ok(tab.contains(screen.getByText(/does not place a hospital order/)))
    assert.ok(screen.getByText('Synthetic consideration').closest('article')?.textContent?.includes('do not document orders or completed treatment'))
    assert.ok(screen.getByText('No examination').closest('article')?.textContent?.includes('independent physician review'))
    fireEvent.click(button)
    assert.equal(button.getAttribute('aria-expanded'),'false')
})

test('empty assistant lists preserve uncertainty and expose no result inputs', async () => {
    await renderAssessment({...example,follow_up_questions:[]})
    assert.ok(screen.getByText('No additional questions generated.'))
    assert.ok(screen.getByText('No additional considerations generated.'))
    fireEvent.click(screen.getByRole('tab',{name:'Investigations'}))
    assert.ok(screen.getByRole('tabpanel',{name:'Investigations'}).contains(screen.getByText('No investigations suggested.')))
})


test('question registry retains wording and associations without fuzzy matching', async () => {
    const {normalizeQuestions} = await import('../client/src/features/clinical-intelligence/utils/normalizeQuestions.ts')
    const {assessment} = await import('../shared/clinical.ts')
    const registry = normalizeQuestions(assessment.parse({...example,
        follow_up_questions:['Is there pain?', 'IS   THERE pain?', 'Is there pain now?', 'Is there pain'],
        differential_diagnoses:[{...example.differential_diagnoses[0],follow_up_questions:['is there pain?']}]
    }))
    assert.equal(registry.length,3)
    assert.deepEqual(registry[0].sources,[
        {diagnosisIndex:undefined,text:'Is there pain?'},
        {diagnosisIndex:undefined,text:'IS   THERE pain?'},
        {diagnosisIndex:0,text:'is there pain?'}
    ])
})

test('shared answers and details synchronize across filters and tabs without sending drafts', async () => {
    await renderAssessment({...example,follow_up_questions:['Is there pain?', 'IS THERE PAIN?'],
        differential_diagnoses:[{...example.differential_diagnoses[0],follow_up_questions:['Is  there pain?','When did it start?']}]
    })
    const original = globalThis.fetch
    let calls = 0
    globalThis.fetch = async (...args) => { calls++; return original(...args) }
    const button = (name:string) => screen.getByRole('button',{name})
    assert.ok(screen.getByText(/0 answered.*2 pending/))
    assert.equal(button('Yes').getAttribute('aria-pressed'),'false')
    assert.equal(button('No').getAttribute('aria-pressed'),'false')
    fireEvent.click(button('Yes'))
    fireEvent.click(screen.getByText('Additional details (optional)'))
    fireEvent.change(screen.getByLabelText('Additional details'),{target:{value:'Synthetic detail'}})
    fireEvent.click(screen.getByRole('tab',{name:'Investigations'}))
    fireEvent.click(button('Answer Targeted Questions'))
    assert.equal(button('Yes').getAttribute('aria-pressed'),'true')
    const targeted = screen.getByRole('region',{name:'Questions for Viral illness'})
    assert.equal(targeted.querySelector('details textarea')?.value,'Synthetic detail')
    fireEvent.click(button('No'))
    fireEvent.click(button('Back to general questions'))
    assert.equal(button('No').getAttribute('aria-pressed'),'true')
    assert.equal(screen.getByLabelText('Additional details').value,'Synthetic detail')
    assert.ok(screen.getByText(/1 answered.*1 pending/))
    fireEvent.click(button('Clear answer'))
    assert.equal(screen.getByLabelText('Additional details').value,'')
    assert.ok(screen.getByText(/0 answered.*2 pending/))
    assert.equal(calls,0)
    globalThis.fetch = original
})

test('open questions allow unknown, editing and clearing without assuming a negative', async () => {
    await renderAssessment(example)
    assert.equal(screen.queryByRole('button',{name:/^(Yes|No)$/}),null)
    const unknown = screen.getByRole('button',{name:'Unknown'})
    const answer = screen.getByRole('textbox',{name:'Free-text answer'})
    assert.ok(screen.getByText('Unanswered'))
    fireEvent.click(unknown)
    assert.equal(unknown.getAttribute('aria-pressed'),'true')
    assert.ok(screen.getByText(/1 answered.*0 pending/))
    assert.ok(screen.getByText(/Not included in assessment/))
    fireEvent.change(answer,{target:{value:'Synthetic answer'}})
    assert.equal(unknown.getAttribute('aria-pressed'),'false')
    fireEvent.change(answer,{target:{value:'Edited answer'}})
    fireEvent.click(screen.getByRole('tab',{name:'Investigations'}))
    fireEvent.click(screen.getByRole('tab',{name:'Follow-up Questions'}))
    assert.equal(answer.value,'Edited answer')
    fireEvent.click(screen.getByRole('button',{name:'Clear answer'}))
    assert.equal(answer.value,'')
    assert.ok(screen.getByText('Unanswered'))
    fireEvent.change(answer,{target:{value:'Draft only'}})
    fireEvent.click(screen.getByRole('button',{name:'Analyze Case'}))
    await screen.findByText('Draft only')
    assert.equal(screen.getByRole('textbox',{name:'Free-text answer'}).value,'Draft only')
})


const investigation = {name:'Synthetic test',reason:'Synthetic reason',evaluates:'Synthetic observation',limitations:'Single reading'}

test('local investigation status validates findings and preserves drafts across tabs without requests', async t => {
    await renderAssessment({...example,suggested_investigations:[investigation]})
    const fetch = t.mock.method(globalThis,'fetch')
    const open = (name:string) => fireEvent.click(screen.getByRole('tab',{name}))
    open('Investigations')
    fireEvent.click(screen.getByRole('button',{name:investigation.name}))
    const status = screen.getByRole('combobox',{name:'Local status'})
    const select = (value:string) => fireEvent.change(status,{target:{value}})
    const findings = () => screen.getByRole('textbox',{name:'Investigation findings'})
    for (const value of ['Not done','Ordered','Not indicated']) {
        select(value)
        assert.equal(status.value,value)
        assert.equal(screen.queryByRole('textbox',{name:'Investigation findings'}),null)
        assert.ok(screen.getByText('Available results: 0 of 1'))
    }
    select('Result available')
    assert.equal(findings().getAttribute('aria-invalid'),'true')
    fireEvent.change(findings(),{target:{value:'   '}})
    assert.ok(screen.getByText('Available results: 0 of 1'))
    assert.ok(screen.getByText(/Enter findings to count/))
    fireEvent.change(findings(),{target:{value:'Initial synthetic finding'}})
    assert.ok(screen.getByText('Available results: 1 of 1'))
    assert.ok(screen.getByText('Not included in the current assessment.'))
    assert.equal(findings().getAttribute('aria-invalid'),null)
    assert.equal(screen.queryByText(/Enter findings to count/),null)
    fireEvent.change(findings(),{target:{value:'Edited synthetic finding'}})
    open('Follow-up Questions')
    open('Investigations')
    assert.equal(findings().value,'Edited synthetic finding')
    select('Ordered')
    assert.ok(screen.getByText('Available results: 0 of 1'))
    select('Result available')
    assert.equal(findings().value,'Edited synthetic finding')
    fireEvent.click(screen.getByRole('button',{name:'Clear result'}))
    assert.equal(status.value,'')
    select('Result available')
    assert.equal(findings().value,'')
    assert.ok(screen.getByText('Available results: 0 of 1'))
    assert.equal(fetch.mock.callCount(),0)
})

test('identically named investigations keep separate results through assessment replacement', async () => {
    await renderAssessment({...example,suggested_investigations:[investigation,{...investigation,reason:'Second reason'}]})
    const open = () => fireEvent.click(screen.getByRole('tab',{name:'Investigations'}))
    open()
    for (const button of screen.getAllByRole('button',{name:investigation.name})) fireEvent.click(button)
    const statuses = () => screen.getAllByRole('combobox',{name:'Local status'})
    for (const select of statuses()) fireEvent.change(select,{target:{value:'Result available'}})
    const fields = screen.getAllByRole('textbox',{name:'Investigation findings'})
    fireEvent.change(fields[0],{target:{value:'First'}})
    assert.equal(fields[1].value,'')
    fireEvent.change(fields[1],{target:{value:'Second'}})
    assert.ok(screen.getByText('Available results: 2 of 2'))
    fireEvent.click(screen.getByRole('button',{name:'Analyze Case'}))
    await screen.findByRole('tabpanel',{name:'Follow-up Questions'})
    open()
    assert.ok(screen.getByText('Available results: 2 of 2'))
    assert.deepEqual(statuses().map(select => select.value),['Result available','Result available'])
})


test('analyzeNarrative validates, reuses the request path and captures exact submitted text', async () => {
    const calls = deferredAssessments()
    const { result } = renderHook(useClinicalAssessment)
    const submitted = '  ' + input.clinicalSummary + '  '
    act(() => { void result.current.analyzeNarrative(submitted) })
    assert.equal(calls.length,1)
    assert.deepEqual(calls[0].body,{clinicalSummary:input.clinicalSummary})
    assert.equal(result.current.lastSubmittedNarrative,input.clinicalSummary)
    assert.equal(result.current.status,'analyzing')
    await act(async()=>calls[0].resolve(Response.json({success:true,data:example})))
    assert.equal(result.current.lastSuccessfulAssessment?.narrative,input.clinicalSummary)
    assert.equal(result.current.status,'success')
})

test('analyzeNarrative preserves prior snapshot on failure and blocks duplicate and stale responses', async () => {
    const calls=deferredAssessments()
    const {result}=renderHook(useClinicalAssessment)
    act(()=>{void result.current.analyzeNarrative(input.clinicalSummary)})
    await act(async()=>calls[0].resolve(Response.json({success:true,data:example})))
    const saved=result.current.lastSuccessfulAssessment
    act(()=>{void result.current.analyzeNarrative(input.clinicalSummary+' Updated physician details.')})
    act(()=>{void result.current.analyzeNarrative('Duplicate request should be ignored.')})
    assert.equal(calls.length,2)
    assert.equal(result.current.status,'refining')
    assert.equal(result.current.lastSuccessfulAssessment,saved)
    assert.equal(calls[1].body && (calls[1].body as {clinicalSummary:string}).clinicalSummary,input.clinicalSummary+' Updated physician details.')
    act(()=>result.current.cancel())
    await act(async()=>calls[1].resolve(Response.json({success:true,data:{...example,clinical_summary:'Late response'}})))
    assert.equal(result.current.lastSuccessfulAssessment,saved)
    assert.equal(result.current.status,'idle')
})

test('analyzeNarrative validation errors do not replace the previous assessment', async () => {
    const calls=deferredAssessments()
    const {result}=renderHook(useClinicalAssessment)
    act(()=>{void result.current.analyzeNarrative(input.clinicalSummary)})
    await act(async()=>calls[0].resolve(Response.json({success:true,data:example})))
    const saved=result.current.lastSuccessfulAssessment
    await act(async()=>{await result.current.analyzeNarrative('too short')})
    assert.equal(calls.length,1)
    assert.equal(result.current.lastSuccessfulAssessment,saved)
    assert.match(result.current.validationError,/detailed clinical summary/)
})


test('refinement UI submits physician notes through existing analysis request and preserves drafts on failure',async()=>{
    const posts: unknown[]=[]
    let count=0
    globalThis.fetch=async (url, options)=>{
        if(String(url).endsWith('health'))return Response.json({success:true,configured:true})
        count++
        posts.push(JSON.parse(String(options?.body)))
        return count===1 ? Response.json({success:true,data:example}) : Response.json({success:false,error:'Synthetic refinement failure'},{status:503})
    }
    render(createElement(App))
    fireEvent.change(screen.getByRole('textbox',{name:'Clinical narrative'}),{target:{value:input.clinicalSummary}})
    fireEvent.click(screen.getByRole('button',{name:'Analyze Case'}))
    await screen.findByText(/independent physician review/)
    const notes=screen.getByRole('textbox',{name:'Additional clinical notes'})
    fireEvent.change(notes,{target:{value:'Synthetic follow-up observation.'}})
    const refine=screen.getByRole('button',{name:'Refine Assessment'})
    assert.equal(refine.disabled,false)
    fireEvent.click(refine)
    assert.ok(screen.getByText(/previous assessment remains visible/i))
    await screen.findByText('Synthetic refinement failure')
    assert.equal(screen.getByRole('textbox',{name:'Additional clinical notes'}).value,'Synthetic follow-up observation.')
    assert.ok(screen.getByText('Previous assessment'))
    assert.equal(screen.getByRole('button',{name:'Refine Assessment'}).disabled,false)
    fireEvent.click(screen.getByRole('button',{name:'New Case'}))
    assert.equal(screen.queryByRole('textbox',{name:'Additional clinical notes'}),null)
})


test('refinement sends assembled physician answers and findings, then keeps drafts on success and marks later edits stale',async()=>{
 const calls: {body:Record<string,string>;resolve:(response:Response)=>void}[]=[]
 globalThis.fetch=async(url,options)=>{
  if(String(url).endsWith('health'))return Response.json({success:true,configured:true})
  const deferred=Promise.withResolvers<Response>()
  calls.push({body:JSON.parse(String(options?.body)),resolve:deferred.resolve})
  return deferred.promise
 }
 render(createElement(App))
 fireEvent.change(screen.getByRole('textbox',{name:'Clinical narrative'}),{target:{value:input.clinicalSummary}})
 fireEvent.click(screen.getByRole('button',{name:'Analyze Case'}))
 calls[0].resolve(Response.json({success:true,data:{...example,suggested_investigations:[{name:'Synthetic CBC',reason:'Synthetic',evaluates:'WBC',limitations:'single'}]}}))
 await screen.findByRole('button',{name:'Refine Assessment'})
 fireEvent.change(screen.getByRole('textbox',{name:'Free-text answer'}),{target:{value:'No new symptom'}})
 fireEvent.click(screen.getByRole('tab',{name:'Investigations'}))
 fireEvent.click(screen.getByRole('button',{name:'Synthetic CBC'}))
 fireEvent.change(screen.getByRole('combobox',{name:'Local status'}),{target:{value:'Result available'}})
 fireEvent.change(screen.getByRole('textbox',{name:'Investigation findings'}),{target:{value:'Synthetic WBC result'}})
 fireEvent.change(screen.getByRole('textbox',{name:'Additional clinical notes'}),{target:{value:'Synthetic note'}})
 fireEvent.click(screen.getByRole('button',{name:'Refine Assessment'}))
 assert.equal(calls.length,2)
 const sent=calls[1].body.clinicalSummary
 for(const value of [input.clinicalSummary,'No new symptom','Synthetic CBC','Synthetic WBC result','Synthetic note'])assert.ok(sent.includes(value))
 assert.equal(screen.getByRole('button',{name:'Refining assessment...'}).disabled,true)
 assert.equal(calls.length,2)
 assert.ok(screen.getByText('Previous assessment'))
 assert.ok(screen.getByText(/previous assessment remains visible/i))
 fireEvent.change(screen.getByRole('textbox',{name:'Additional clinical notes'}),{target:{value:'Changed while refining'}})
 calls[1].resolve(Response.json({success:true,data:{...example,clinical_summary:'Updated synthetic assessment',suggested_investigations:[{name:'Synthetic CBC',reason:'Synthetic',evaluates:'WBC',limitations:'single'}]}}))
 await screen.findByText('Updated synthetic assessment')
 assert.ok(screen.getByText(/does not cover these edits/))
 assert.equal(screen.getByRole('textbox',{name:'Additional clinical notes'}).value,'Changed while refining')
 assert.equal(screen.getByRole('textbox',{name:'Free-text answer'}).value,'No new symptom')
 fireEvent.click(screen.getByRole('tab',{name:'Investigations'}))
 assert.equal(screen.getByRole('textbox',{name:'Investigation findings'}).value,'Synthetic WBC result')
 fireEvent.click(screen.getByRole('button',{name:'New Case'}))
 assert.equal(screen.queryByRole('textbox',{name:'Additional clinical notes'}),null)
})
