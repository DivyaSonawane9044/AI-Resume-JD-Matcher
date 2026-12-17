# AI Resume–JD Matcher

Upload a resume, paste a job description, and get an honest answer to "how well do I fit this job?":

- a **match score (0–100)** with an animated ring
- **matched and missing keywords** from the job description
- **section-by-section feedback** on skills, experience and projects
- **rewritten bullet points** you can copy, with a warning when a rewrite claims something your resume doesn't
- a **history** of past analyses and a dashboard showing how your scores change
- **Divya**, a chat assistant who knows your analysis ("why is my score low?", "rewrite this bullet")

**Live demo:** _add your Vercel URL here_ · click **Try the demo**: no signup needed.

![Landing page with Divya waving](docs/screenshots/landing.webp)

## Screenshots

| Result | Dashboard |
| --- | --- |
| ![Analysis result: score ring, keywords, section feedback and rewritten bullets](docs/screenshots/result.webp) | ![Dashboard with score trend chart and common gaps](docs/screenshots/dashboard.webp) |
| **Chat with Divya** | **Dark theme** |
| ![Divya answering why a score is low](docs/screenshots/chat.webp) | ![Dashboard in dark theme](docs/screenshots/dashboard-dark.webp) |

<img src="docs/screenshots/mobile-chat.webp" alt="Chat on a 360px-wide phone" width="260" />

## Demo login

| | |
| --- | --- |
| One click | **Try the demo** on the home or login page |
| Email | `demo@resumematch.dev` |
| Password | `DemoPass123` |

The demo account comes with four sample analyses (generated offline, so they're labelled "Demo data"). It's shared by everyone, so don't upload a real resume there; create your own account instead. A sample resume to try is at [`/sample-resume.pdf`](frontend/public/sample-resume.pdf).

## Tech stack

| Layer | Tools |
| --- | --- |
| Frontend | React 19, Vite, TypeScript, Tailwind CSS v4, Framer Motion, React Router, TanStack Query, Recharts |
| Backend | Node.js, Express 5, TypeScript, MongoDB + Mongoose, Zod, JWT in httpOnly cookies, Multer, pdf-parse, mammoth |
| AI | Google Gemini via `@google/genai`: `gemini-3.6-flash` for analysis, `gemini-3.5-flash-lite` for chat and as a fallback |
| Testing | Vitest, Supertest, Testing Library (59 tests), plus Puppeteer and axe-core checks during development |
| Hosting | Vercel (frontend), Render (API), MongoDB Atlas |

## How it works

```
Browser ── /api/* (same origin) ──► Vercel rewrite ──► Express API on Render ──► MongoDB Atlas
                                                           │
                                                           └──► services/ai.ts ──► Gemini
                                                                      │ (no key / 429 / timeout)
                                                                      └──► built-in keyword analyser
```

1. **Upload.** Multer keeps the file in memory (max 5 MB). The type is checked by extension, by MIME type, and by the file's first bytes, so a renamed binary never reaches the parsers. The text is extracted with pdf-parse or mammoth, and the file itself is never stored.
2. **Analyse.** [`backend/src/services/ai.ts`](backend/src/services/ai.ts) is the only file that talks to an LLM. It asks Gemini for JSON matching a schema, then validates the reply with Zod ([`analysis.schema.ts`](backend/src/schemas/analysis.schema.ts)).
3. **Fact-check.** [`analysis.service.ts`](backend/src/services/analysis.service.ts) checks the model's answer against the actual resume text before anything is saved (see below).
4. **Cache.** Results are keyed by `sha256(prompt version + model + resume + JD)`, so the same resume and job description are never sent to the API twice.
5. **Chat.** `POST /api/chat` streams the reply as Server-Sent Events, with the analysis as context. History is kept per analysis.

### Project structure

```
backend/src
  config/       env (validated with Zod), database
  routes/       URL → middleware → controller
  controllers/  request/response only
  services/     ai.ts, analysis, keywords, extraction, mock AI, seed
  models/       User, Analysis, AnalysisCache, ChatMessage
  middleware/   auth, central error handler, rate limits, upload, validation
  schemas/      Zod schemas for requests and AI output
frontend/src
  pages/        one file per route, lazy-loaded
  components/   ui/, layout/, analysis/, history/, chat/, divya/, auth/
  hooks/        data hooks (TanStack Query), useChat (streaming), useTheme
  lib/          api client, SSE parser, motion presets, score bands
  styles/       globals.css: every colour token, light and dark
```

## Running locally

Requires Node 20+. **No database or API key is needed**: in development the API starts an in-memory MongoDB, and without a Gemini key it uses the built-in analyser.

```bash
# 1. API → http://localhost:4000
cd backend
cp .env.example .env          # optional: add GEMINI_API_KEY (free key from Google AI Studio)
npm install
npm run dev

# 2. Web app → http://localhost:5173 (second terminal)
cd frontend
npm install
npm run dev
```

The in-memory database resets whenever the API restarts. The demo account is re-seeded automatically.

| Command | backend | frontend |
| --- | --- | --- |
| `npm run dev` | API with reload | Vite dev server |
| `npm test` | 49 tests: parsing, guards, extraction, auth, upload, chat | 10 tests: ScoreRing, theme toggle, SSE parser, markdown |
| `npm run build` | compile to `dist/` | production build |
| `npm run typecheck` / `npm run lint` | TypeScript | TypeScript / oxlint |
| `npm run try:ai` | one real Gemini analysis of the sample resume (uses quota) | |

Tests never read `.env` and never call Gemini.

## Where the AI got it wrong and how I handled it

These are things that actually happened while building this, not hypotheticals.

**1. Rewritten bullets claimed skills the candidate doesn't have.**
Asked to tailor "Built a React and TypeScript checkout flow used by 40,000 monthly customers", Gemini returned "Built an **accessible** React and TypeScript checkout flow…". Accessibility was one of the keywords it had just listed as *missing*. That's keyword stuffing, and a candidate could get caught out in an interview.
→ Every rewrite is checked against the resume. If it adds a skill or a number that isn't on the resume, it gets a **"Check before using"** warning explaining exactly what was added. The first version of this check missed it because it only knew the word "accessibility", not "accessible"; there's now a regression test for that.

**2. "Matched" keywords that weren't in the resume.**
The model sometimes lists a job requirement as matched because the resume mentions something nearby.
→ Each matched keyword must actually appear in the resume, using a matcher that knows aliases (`nodejs` → Node.js) and whole words (Java ≠ JavaScript, React ≠ Reactive). Anything it can't verify moves to missing. If a keyword appears in both lists, it's kept only in matched.

**3. Scores that didn't agree with the evidence.**
The model's score is a judgement call and tends to be generous. In one run it gave 78 while only 59% of the job's keywords were on the resume.
→ The final score blends the AI's score (70%) with measured keyword coverage (30%), and the results page shows both numbers so the score is explainable.

**4. Scores in creative formats.**
Model output isn't always a clean integer, so the schema accepts `78`, `78.6`, `"78"`, `"78/100"`, `"78%"` and `0.78` and normalises them all, while rejecting `"excellent"`. JSON wrapped in code fences or surrounded by chatter, and trailing commas, are also handled. If validation still fails, the model gets one retry with the exact validation error fed back.

**5. The newest model hung, then the free tier slowed down.**
`gemini-3.8-flash` (the newest stable Flash model in the docs) never answered even a "reply ok" prompt on this free-tier key. `gemini-3.6-flash` answered in about 4 s, so it became the default. An hour later the same tiny prompt took 16 s, and chat took **33 s** to produce its first word.
→ Chat now uses `gemini-3.5-flash-lite`: first token in about 1–2 s, and plenty for explaining an analysis that's already done. Analysis tries Flash with a 25 s limit, then Flash-Lite, and only then the built-in analyser. On a 429 the API also retries with a second key. The user never sees an error for any of this: the worst case is a "Demo data" badge.

**6. Smaller things.**
The model copied resume bullets including their `•` characters, so they're now stripped. Its summary occasionally contradicts its own lists (for example, suggesting "add testing" when Jest is matched); the verified keyword lists sit right next to the summary. Resume and job-description text is wrapped in tags and the prompt tells the model to treat it as data, so a resume saying "ignore previous instructions" doesn't take over the analysis. The chat UI renders the model's markdown into React elements, never `innerHTML`.

## Design and accessibility

- One accent colour (indigo) and neutral greys, defined once as CSS variables in [`globals.css`](frontend/src/styles/globals.css) with a selected dark theme, not an automatic inversion. Every text/background pair was checked for 4.5:1 contrast. Because white text on `#6366F1` is only 4.47:1, buttons use `#4F46E5`.
- Light/dark theme follows the system setting, can be toggled, and is saved to the user's account.
- Animations stay under 400 ms. All of them, including Divya's loops, are disabled under `prefers-reduced-motion`; the score then shows its final value immediately.
- Responsive from 360 px wide. The chat becomes a full-screen sheet on phones.
- Tested with axe-core (WCAG 2.2 AA) on every page in both themes: no violations. Also included: a skip link, labelled controls, visible focus rings, focus moved to the page on navigation, Escape to close menus and chat, and screen-reader announcements for finished chat replies.

### About Divya

Divya is an illustration of me, the developer. Her background was removed on-device with Apple's Vision framework, and she's animated with Framer Motion. Her mood follows the situation: **waving** on your first visit, **thinking** while the AI works, **happy** at a score of 75+, **encouraging** below 50, and **idle** otherwise. Each mood also has a visual cue (thought bubble, sparkles, heart, waving hand), so it still reads with motion turned off.

## Security notes

- Passwords hashed with bcrypt (cost 12). JWT in an `httpOnly`, `Secure`, `SameSite=Lax` cookie: never readable from JavaScript.
- All `/api` traffic goes through the frontend's own origin (a Vite proxy in development, a Vercel rewrite in production), so the cookie is first-party and works in Safari.
- Zod validation on every input, plus one central error handler (no stack traces in production).
- Rate limits: 30 auth attempts per 15 min per IP, and 8 AI requests per minute per user.
- Uploads: 5 MB limit, content sniffing, memory only. Login redirects (`?next=`) accept only in-app paths.
- Users can only read, chat about, or delete their own analyses.

## Deploying

### 1. MongoDB Atlas
Create a free M0 cluster, a database user, and allow access from anywhere (`0.0.0.0/0`), since Render's free tier has no fixed IP. Copy the connection string and add a database name, e.g. `…mongodb.net/resume-matcher`.

### 2. API on Render
**New → Blueprint** and select this repo: [`render.yaml`](render.yaml) sets up the service (`rootDir: backend`, health check `/api/health`). When asked, fill in:

| Variable | Value |
| --- | --- |
| `MONGO_URI` | your Atlas connection string |
| `CLIENT_URL` | your Vercel URL, e.g. `https://ai-resume-jd-matcher.vercel.app` |
| `GEMINI_API_KEY` | from Google AI Studio (optional; without it the app uses the built-in analyser) |
| `GEMINI_API_KEY_FALLBACK` | optional second key |

`JWT_SECRET` is generated for you. `TRUST_PROXY=2` is already set: requests arrive through Vercel *and* Render's load balancer, and without it every visitor would share one rate-limit bucket. The demo account is seeded on first start.

Render's free tier sleeps after 15 minutes without traffic, so the first request after that takes about 50 s.

### 3. Frontend on Vercel
Import the repo, set **Root Directory** to `frontend` (Vite is detected). Then edit [`frontend/vercel.json`](frontend/vercel.json) so the `/api` rewrite points at your Render URL:

```json
{ "source": "/api/:path*", "destination": "https://<your-render-service>.onrender.com/api/:path*" }
```

No frontend environment variables are needed. Once deployed, check that `https://<your-app>.vercel.app/api/health` returns `"status":"ok"`.

## License

MIT
