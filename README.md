# EinsITS Client Portal

A client portal for an IT managed services company: tickets with SLA timers, device inventory and a service dashboard.

React, Redux Toolkit and TypeScript on the front end, a Node and Express API, Vitest and Playwright tests, GitHub Actions CI.

Live demo: https://einsits-portal-concept.vercel.app

Concept build. Sample data. Not affiliated with EinsITS.

## Run it

```
npm install
npm run dev        # Vite on :5173 with the Express API on :4511 behind /api
npm test           # Vitest: SLA maths, slices, selectors, components, API routes (supertest)
npm run test:e2e   # builds, then Playwright against the built app
npm run preview    # build and serve app + API together on :4510
```

Open `/tickets?as=tech-priya` (or `u-marit`, `u-dustin`, `u-rachel`) to land signed in as a demo person.

## Deploy (Vercel)

One project from this folder: framework preset Vite, build `npm run build`, output `dist`. `api/index.ts` exports the Express app as a serverless function; `vercel.json` rewrites `/api/*` to it and everything else to `index.html`, and sends `X-Robots-Tag: noindex`. Data lives in memory per visitor (httpOnly cookie) and reseeds itself when an instance restarts.
