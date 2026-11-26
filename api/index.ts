import { createApp } from './_lib/app.js';

/** Vercel serverless entry: every /api/* request is rewritten here (see vercel.json). */
const app = createApp();
export default app;
