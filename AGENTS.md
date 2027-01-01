# AI Clinical Intelligence

These instructions apply throughout the repository. Inspect the relevant files, tests,
package scripts and working tree before editing. Preserve existing user changes.

## Current milestone

Build the React clinical analysis frontend against the existing API. Keep the prototype
local-only and use synthetic clinical data exclusively. Keep clinical data in memory.
Never store it in localStorage, sessionStorage, IndexedDB, URLs or persistent caches.

The long-term goal is a module within a multi-tenant healthcare platform supporting
HMS and HRM. Defer PostgreSQL, Sequelize ORM, authentication, role-based authorization
and tenant infrastructure. Do not add database integration or scaffolding for these
future capabilities during this milestone.

## Repository and stack

- Run commands from the repository root with Node.js 24 and npm. Use TypeScript
  with strict checking, ESM and the repository's existing import conventions.
- `client/src/` contains React, Vite, Tailwind CSS v4 and Lucide React. Vite proxies
  relative `/api` requests to the loopback Express server.
- `server/src/` contains Node.js, Express 5, centralized routes and middleware, and
  the clinical analysis module. Groq is accessed through the OpenAI-compatible SDK.
- `shared/clinical.ts` owns the Zod v4 schemas and inferred clinical types. The
  installed Zod package exposes the v4 API through `zod/v4`.
- `tests/` currently uses the Node test runner, React Testing Library and jsdom.
  React Router and Vitest are planned frontend tools. Neither is currently declared
  in `package.json`. Introduce them only when required by an in-scope task. Preserve
  existing tests and use the actual package scripts.

## Architecture

- Organize code by feature. Keep `client/src/App.tsx` focused on application
  composition. Define routes in a separate router module and compose application-wide
  providers separately. Apply these boundaries incrementally as relevant work arises.
- Keep business logic, feature state and feature-specific API services within their
  feature. Separate presentation, state management and HTTP concerns. Share HTTP
  transport centrally. Reusable UI components must be independent of business modules.
- Prefer hooks and Context. Keep state local to the feature unless multiple features
  need it. Justify any proposed Redux or Zustand dependency before introducing it.
- Prefer composition, small focused functions and named exports. Follow default export
  conventions where existing code or tooling requires them. Avoid circular dependencies,
  duplicate types, unnecessary abstractions, empty folders and speculative files.
- Avoid `any` and unsafe assertions. Narrow unknown values at boundaries. Reuse inferred
  `Case` and `Assessment` types and existing schemas rather than duplicating contracts.
- Preserve `createApp(provider)` injection, provider abstraction, centralized routing
  in `server/src/routes/index.ts` and centralized error handling. Keep provider
  configuration and credentials server-side. Obtain explicit approval before changing
  backend contracts.

## Theming and accessibility

- Define configurable branding through CSS variables exposed as semantic Tailwind v4
  tokens. Keep brand values out of UI components. Centralize defaults so a future
  tenant theme can supply values without database access in the current milestone.
- Keep urgency and safety colors independent of branding. Maintain accessible contrast,
  visible focus indicators and text or icon labels so color is never the only signal.

## Clinical API and request state

- Use `GET /api/v1/health` for configuration presence only. It does not establish
  provider availability or credential validity.
- Use `POST /api/v1/clinical-analysis` with JSON `{ clinicalSummary: string }`.
  Validate and normalize with `request.safeParse` before submission. Validate successful
  response data with `assessment` before rendering. Preserve the existing
  `{ success, data, promptVersion }` and `{ success: false, error }` envelopes.
- Pass an AbortController signal through the HTTP service. Prevent duplicate submission,
  cancel obsolete work on replacement or unmount and ignore stale results and errors.
  Only the active request may update the current loading state.
- During refinement, retain the last successful assessment with its corresponding input
  until a validated replacement succeeds. On failure, label the retained result as
  previous and show the error. Never display it as the assessment for a different case.
- Never put Groq credentials in browser code or `VITE_*` variables. Do not log clinical
  narratives, prompts, generated assessments, raw provider responses or credentials.
  Keep diagnostics limited to safe metadata such as request IDs, status and token counts.

## Clinical safety

- Preserve the independent `warning` check from `shared/clinical.ts`. Keep warnings
  visible before submission and during loading, cancellation and provider failure.
  Display them separately from backend urgency. Never silently override that classification.
- Clearly separate physician-provided facts from AI-generated suggestions. Build follow-up
  requests from physician-provided information. Never feed prior AI diagnoses back as
  established facts. Never fabricate missing information or turn an unknown into a denial.
- Preserve evidence grounding, uncertainty, server-side verification and mandatory
  physician review. Keep review requirements visible. Never depict evidence strength
  as diagnostic probability or present incomplete or invalid output as an assessment.
- Software tests verify software behavior only. Do not claim clinical validation.
  Use synthetic fixtures and mocked providers. Install transport mocks before creating
  SDK clients. Do not make live Groq requests without separate explicit approval.

## Development and verification

Keep changes scoped to the requested task. Preserve existing functionality, avoid
unrelated refactoring and add dependencies only when necessary. Create files only for
concrete responsibilities. Do not automatically commit, push or deploy changes.

Add or update relevant automated tests for behavior changes. Exercise success, failure,
cancellation, stale responses and clinical safety where applicable. Run focused tests
and the following checks for application changes. On Windows PowerShell use:

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run build
```

The current lint script covers `server/src` only. TypeScript checks application and
shared sources. The production build also writes `client/dist`. Check `package.json`
for changes to this coverage. For documentation-only work, verify the document and
file scope without generating unrelated build artifacts. Report checks skipped or
blocked and explain why. Never claim an unexecuted check passed.

## Completion report

After every task, report:

1. Implementation summary.
2. Files created and files modified, listed separately.
3. Architectural decisions and any dependencies added.
4. Tests and checks executed, actual results and reasons for any omissions.
5. Known limitations and remaining issues.
6. Suggested commit message. Leave committing to the user unless explicitly requested.
