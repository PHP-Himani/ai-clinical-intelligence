# AI Clinical Intelligence

Synthetic, text-only physician decision support. Requires Node 24. Tested on Windows with Node 24.16. Run commands from this directory.

## Setup (PowerShell)

```powershell
npm.cmd install
Copy-Item .env.example .env
```

If .env exists, edit it instead of copying. Create a key at [Groq Console](https://console.groq.com/keys). Set GROQ_API_KEY in the root .env and GROQ_MODEL to a [model ID](https://console.groq.com/docs/models) available to your account supporting JSON object mode. Restart the server after changes. Never put secrets in client files or VITE_ variables. No key is needed for automated tests.

```powershell
npm.cmd run server
# second terminal
npm.cmd run client
```

Open http://localhost:5173 with CLIENT_URL=http://localhost:5173. Vite binds to IPv4 loopback. If using http://127.0.0.1:5173 instead, set CLIENT_URL to that exact origin and restart. PORT defaults to 5000. Vite proxies /api to the backend. The client defaults to /api/v1 in development and production. For a different same-origin API mount, set VITE_API_BASE_URL to its path (including the version) in client/.env.local or the build environment. Restart Vite or rebuild after changes. The proxy must serve that path. Never put secrets in this public setting. GET /api/v1/health reports configuration presence, not key validity or upstream uptime.

GROQ_MAX_OUTPUT_TOKENS defaults to 4096 per call. This initial budget allows roughly 2,000 tokens for compact multi-section JSON plus comparable reasoning headroom. It is a starting estimate, not a measured requirement. Check aggregate usage before adjusting. Positive decimal integers only. Configured models must have a verified output ceiling in server/src/config/ai.config.ts. GPT-OSS 20B and 120B allow 65,536, Llama 3.3 70B Versatile 32,768 and Llama 3.1 8B Instant 131,072 (also constrained by remaining context). Invalid settings fail startup without printing credentials. Restart after changes.

Select Fever or enter a synthetic clinical narrative, then select Analyze Case. Check unknown information, differential evidence, urgency and limitations. Editing marks the assessment as previous. A failed refinement keeps the previous report paired with its original narrative. Retry resends only the last submitted narrative. Clear or selecting another example resets the case. Try Chest pressure to see the independent warning without submitting.

POST /api/v1/clinical-analysis accepts JSON such as
```json
{"clinicalSummary":"A 35-year-old patient reports fever for three days with headache, body pain and weakness."}
```
Returns success, data and promptVersion or success false and error. Shared Zod contracts define the exact shape. Ten requests per minute per server, 48 KB body limit, 45 second provider deadline including at most one full retry and one targeted repair. No streaming. Strict JSON Schema for GPT-OSS 20B and 120B, JSON object mode for other models. Zod and evidence checks run in both modes. For missing or malformed investigations, clinical considerations or limitations, the service can request just the affected sections once, then revalidate the complete report. A recognized strict-format incompatibility or strict-mode json_validate_failed permits one switch to JSON per analysis, including subsequent repairs. If differential findings fail quote checks, the targeted repair can select numbered narrative excerpts for affected lists only. Existing verified quotes are retained and the merged assessment is rechecked. The ceiling is four calls (two full generations, one targeted repair and one format fallback). Truncation, quota failures and permanent request errors stop immediately. Diagnostics correlate each attempt by a generated request ID and record model, prompt version, mode, scope, budget, timing, status, safe codes, finish reason and available token counts without clinical text. Replace the provider via createApp(provider).

## Verification

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run build
```

Node test runner, HTTP integration tests and React Testing Library with jsdom use injected synthetic outputs. Build checks strict application types and writes client/dist. Node runs the TypeScript API directly. Development only.

## HTTP architecture

The loopback server loads dotenv before startup. Application and AI settings live in server/src/config. Each createApp(provider?) call assembles one dependency set. Health reports whether that provider exists. Production credentials are unnecessary for tests.

Register feature routers in server/src/routes/index.ts under the shared /api/v1 prefix. Route files define methods and middleware order. Controllers receive normalized data through res.locals.validatedBody. Clinical verification, retries and independent emergency overrides remain in the service.

The clinical POST route shares one in-memory quota of 10 attempts per 60 seconds across all clients of each app instance. A restart resets it. Origin checks run first. Malformed, oversized and unsupported bodies now count because the limiter runs before parsing. Health is exempt. Responses include RateLimit headers. The 45-second deadline spans all provider calls for one analysis. Disconnects abort pending work.

Failures use { success: false, error: string }. Internal codes and details stay private. Unknown routes return JSON 404. Unsupported media types return 415, malformed JSON 400, oversized bodies 413 and invalid cases 422. Provider failures retain their specific mappings. Unexpected application errors return a generic 500.

## Source tree

- client/index.html, vite.config.ts
- client/src/main.tsx, App.tsx (workspace), api.ts, Cards.tsx (eight report components), States.tsx (examples, actions, pending states), style.css
- server/src/server.ts, app.ts, dependencies.ts (startup and composition)
- server/src/config, common, middlewares, routes (shared HTTP infrastructure)
- server/src/modules/health/health.controller.ts
- server/src/modules/clinical-analysis/clinical.controller.ts, clinical.provider-factory.ts, clinical.provider.ts, clinical.prompt.ts, clinical.service.ts
- shared/clinical.ts (contracts, inferred types and experimental phrase checks)
- tests/clinical-regression.test.ts, tests/api.test.ts, http.test.ts, request-lifecycle.test.ts, ui.test.ts, sample.ts
- package.json, tsconfig.json, .env.example, .gitignore, README.md

## Limits

Only invented cases. Groq receives submitted text externally. Identifier screening is rudimentary. Copy and print can retain data outside the app. AI may miss emergencies, hallucinate or give unsafe advice. Quote checks cannot verify clinical meaning or negation. Independent checks are narrow English phrase matches for severe breathing difficulty and chest pressure, inspired by [NHS warning signs](https://www.nhs.uk/symptoms/shortness-of-breath/). Even denied or historical findings can trigger alerts. Absence of a match never establishes safety. Never delay emergency care. No medical validation. Before clinical use require independent clinical evaluation, privacy and security assessment and applicable regulatory review.
