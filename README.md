# Resume Helper AI

**Know how your résumé fits every job.** Resume Helper AI keeps your job search in one place and shows how your résumé fits each role: what matches, what is missing, and how to say it better, without making things up.

![CI](https://github.com/mcx825798-ui/resume-helper-ai/actions/workflows/ci.yml/badge.svg)

![Resume Helper AI landing page](docs/screenshots/landing.jpg)

## What it does

- **Track the search.** Save jobs, log applications with a status (applied, interviewing, offer, rejected, withdrawn), and see it all on a dashboard.
- **Upload résumés** as PDFs. They are stored privately and only ever reached through short-lived signed links.
- **Analyse a résumé against a job.** You get a match score, matching and missing keywords, strengths and gaps, and rewrites of individual lines, each citing the résumé-writing advice it follows.
- **Check the AI's work.** Every rewrite is verified against the résumé before you see it. Invented numbers, tools and promotions are flagged rather than trusted.
- **Accounts:** sign up, sign in, password reset, avatar, change password, and an admin page.

## Screenshots

| Dashboard | Analysis |
| --- | --- |
| ![Dashboard](docs/screenshots/dashboard.jpg) | ![Analysis overview](docs/screenshots/analysis-overview.jpg) |
| **Suggested rewrites, with their sources** | **On a phone** |
| ![Rewrites](docs/screenshots/analysis-rewrites.jpg) | ![Mobile menu](docs/screenshots/mobile-menu.jpg) |

> The analysis screenshots were produced by a small open-weights model (Qwen2.5 7B) running on a laptop and reached through the normal API path. A larger hosted model will give different, usually better, text. The demo data mirrors what `npm run seed` creates.

## How the AI analysis works

```mermaid
flowchart LR
    A[Résumé PDF in private storage] -->|first use| B[Extract text]
    B --> C[(Cache text on the résumé)]
    J[Saved job] --> Q[Build query: job + top of résumé]
    C --> Q
    Q --> R[Embed query and rank<br/>64 résumé-guide tips by similarity]
    R --> P[Prompt: job, résumé, top 5 tips<br/>each in its own tagged block]
    C --> P
    P --> M[Model returns JSON<br/>validated against a strict schema]
    M --> V[Verify against the résumé]
    V --> S[(Analysis stored for the user)]
```

The model is never trusted on its own. After it answers, the server checks every suggested rewrite:

| Check | What it catches |
| --- | --- |
| **Quote check** | The "original" text must really be in the résumé (compared loosely: case, bullets, spacing). |
| **Number check** | Numbers in a rewrite must appear in the *line being rewritten*, not just anywhere in the résumé. "200 staff" elsewhere does not excuse an invented "200 components". |
| **Name check** | Capitalised names, tools or skills that the résumé never mentions (for example `GraphQL` slipped into a skills list). |
| **Claim check** | Leadership verbs (led, managed, owned…) added to a line that had none: "worked on" becoming "led". |
| **Citation check** | A rewrite may only cite advice the model was actually given. Unknown ids are dropped. |

Anything flagged is shown next to the rewrite, and summarised in a warning at the top of the page. These checks catch the common failures; they do not catch every exaggeration, which is why the page tells people to check suggestions before using them.

**Retrieval (RAG).** The advice comes from a small résumé guide written for this project (`api/src/ai/knowledge`, 11 files, 64 tips). Each tip is embedded once (`npm run kb:sync`, only changed tips are re-embedded) and stored in MongoDB. At analysis time the job and the top of the résumé are embedded, and the five most similar tips go into the prompt. `npm run kb:eval` checks that a set of sample jobs retrieve the tips they should.

**Prompt-injection and privacy.** The résumé and job text are untrusted: they are wrapped in tags, lookalike tags are stripped, length is capped, and the system prompt says to ignore instructions inside them. Requests are sent with `store: false` and a hashed user id. Deleting a résumé deletes its analyses. Each user is limited to 20 analyses a day and one at a time.

## Architecture

```mermaid
flowchart TB
    subgraph Browser
      W[React + TypeScript app<br/>Vite, React Router, TanStack Query]
    end
    subgraph Server
      A[Express API<br/>JWT auth, zod validation, rate limiting]
      A --> DB[(MongoDB)]
      A --> AI[Analysis pipeline]
    end
    W -- REST + JWT --> A
    W -- signed form upload --> S3[(S3 private bucket)]
    A -- signed URLs, object checks --> S3
    AI --> OAI[OpenAI API<br/>Responses + embeddings]
```

The browser uploads files straight to S3 with a signed form, so large files never pass through the API. The API only hands out the form, then checks the stored object (type, size, and the file's first bytes) before it will record it.

## Tech stack

| | |
| --- | --- |
| **API** | Node 22, Express 5, Mongoose 9, zod 4, JWT, bcrypt, helmet, express-rate-limit, winston, swagger-jsdoc |
| **Storage** | MongoDB; AWS S3 with presigned POST and GET (SDK v3) |
| **AI** | OpenAI Responses API with structured outputs, embeddings, `pdf-parse` for résumé text |
| **Web** | React 19, TypeScript (strict), Vite, React Router 7, TanStack Query, CSS Modules, hand-built components (no UI kit) |
| **Tests** | Jest, supertest, mongodb-memory-server (API). Vitest, Testing Library, user-event (web) |

## Getting started

You need **Node 22+** and a **MongoDB** you can reach (a local install or a free Atlas cluster).

```bash
git clone https://github.com/mcx825798-ui/resume-helper-ai.git resume-helper-ai && cd resume-helper-ai
npm run install:all

cp api/.env.example api/.env     # then edit it, see below
cp web/.env.example web/.env     # optional: only if the API is not on localhost:3000

npm run seed --prefix api -- --yes   # demo accounts, jobs and applications
npm run dev:api                      # http://localhost:3000  (API docs at /api-docs)
npm run dev:web                      # http://localhost:5173
```

Sign in with `demo@resumehelper.test` / `Demo12345` (or `admin@resumehelper.test` for the admin page).

**What `api/.env` needs.** `MONGODB_URI` and `JWT_SECRET` are required. `S3_BUCKET` and `CLOUDFRONT_DOMAIN` must also be set for the server to start, but they can be placeholders if you do not use uploads. Everything except résumé and avatar uploads works without AWS.

| To use… | Set |
| --- | --- |
| Résumé and avatar uploads | `S3_BUCKET`, `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` (a private bucket). For local work, `S3_ENDPOINT` can point at an S3-compatible server such as MinIO |
| AI analysis | `OPENAI_API_KEY`, then run `npm run kb:sync --prefix api` once to load the résumé guide. Without a key the analysis endpoints answer 503 and the rest of the app works |

`npm run dev:api` runs with `NODE_ENV=dev`. Anything else behaves like production: rate limiting is on, errors carry no stack traces, and the password-reset code is **never** returned in a response (email delivery is not built, see below).

## Testing

```bash
npm test                 # API and web
npm test --prefix api    # 131 tests
npm test --prefix web    # 126 tests
npm run lint && npm run build
```

- **API:** integration tests run the real Express app against an in-memory MongoDB. They cover auth, ownership rules (someone else's data is always a 404), pagination and search, the upload checks, and the whole analysis flow with the AI call replaced by a stub. The AI modules have their own unit tests: prompt building, the verification checks, retrieval ranking, guide syncing, and the guide's own content (sizes, unique ids).
- **Web:** tests render the whole app and fake only the network, so they exercise routing, auth, forms, validation, and error states the way a person would. The analysis page's polling is tested with fake timers; the modal's focus trap and keyboard handling are tested too.
- **CI** runs both suites, the type-check, the linter and a production build on every push (`.github/workflows/ci.yml`).

## Project structure

```
api/
  src/
    auth/ users/ resumes/ upload/   accounts, files, S3 helpers
    jobs/ applications/ stats/      the job-search data
    analyses/                       start, poll and store AI analyses
    ai/                             prompt, schema, verification, PDF text
      guide/                        chunking, embeddings, sync, retrieval
      knowledge/                    the résumé guide (markdown)
    middleware/ utils/ exceptions/  shared plumbing, swagger spec
  scripts/                          seed, kb:sync, kb:eval
web/
  src/
    app/                            router, shell, route guards
    pages/                          one folder per screen
    components/ui/                  buttons, fields, modal, table, pagination
    lib/                            typed API client, auth, uploads, validation
    test/                           fake network and render helpers
```

## API

Interactive docs are served at `/api-docs` (OpenAPI 3.1, 40 operations). The main groups:

| | |
| --- | --- |
| `/v1/auth` | register, login, forgot / verify / reset password |
| `/v1/users` | current user, avatar, password; admin list, create, view, delete |
| `/v1/jobs`, `/v1/applications` | create, list with search and paging, read, update, delete |
| `/v1/upload`, `/v1/resumes` | signed upload forms and download links; résumé records |
| `/v1/analyses` | start an analysis, poll it, list and delete |
| `/v1/stats` | the dashboard numbers |

## Security notes

- Passwords are hashed with bcrypt (cost 12), checked against the last five, and validated with the same rule on client and server.
- Every job, application, résumé and analysis belongs to one user and is scoped in every query. Another user's id returns 404, so it does not reveal that the item exists.
- Uploads use short-lived signed forms with size and content-type conditions. The server then reads the stored object and checks its type, size and magic bytes before recording it.
- Password reset answers the same way whether or not an email exists, and the code is only returned in dev and test.
- Errors in production carry no stack traces. Requests are validated with zod, rate limited, and sent through helmet.

## Design decisions and trade-offs

- **Retrieval is deliberately small.** 64 tips fit comfortably in memory, so similarity is computed in Node rather than in a vector database. That is the right size for this guide; a larger corpus would want a vector index. With a guide this small, putting every tip in the prompt would also work; `kb:eval` measures whether retrieval finds the right tips, so the choice can be made on evidence.
- **Analyses run in the background.** The request returns at once and the page polls. A run that never finishes (a restart, say) is marked failed after five minutes.
- **No UI library.** The components are small and accessible by construction (labelled fields, focus-trapped dialogs, keyboard handling). That is more code than using a kit, but it is code that is tested.
- **Server state lives in TanStack Query**, not in a global store. The only global state is the signed-in user.

## Known limitations

- **Password-reset email is not implemented.** In dev and test the code is returned in the API response so the flow can be exercised; in production nothing is sent, so the flow cannot complete.
- **Text-based PDFs only.** A scanned résumé has no text to read, and the app says so rather than guessing (no OCR).
- **The résumé guide is English only.** Résumés in other languages are analysed, but retrieval quality for them has not been measured.
- **The analysis quality depends on the model.** Small models make more mistakes; the checks above reduce the damage but do not remove it. Retrieval was checked with `kb:eval` against a small embedding model and an in-house test set, not a benchmark.
- **No browser end-to-end tests.** The web tests fake the network. The real flows were checked by hand against a running stack instead.
- **S3 behaviour was tested against a stand-in server**, not a real bucket. The bucket also needs a CORS rule that allows browser `POST` uploads from the web origin.

## Notes

- The résumé guide is original text written for this project.

## License

[MIT](LICENSE)
