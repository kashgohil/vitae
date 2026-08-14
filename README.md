# Vitae

A resume workspace that compiles a parser-safe page from facts you attested — not a chatbot rewrite. You keep a profile of roles and facts, tailor an application from a posting, and export PDF or DOCX only after the checks are clear.

## Run it

```bash
bun install
bun run dev          # http://localhost:3024
```

Set these in `.env` or `.env.local`:

- `DATABASE_URL` — Postgres
- `BETTER_AUTH_SECRET` — session signing (16+ characters)
- `BETTER_AUTH_URL` — origin the app is served from, e.g. `http://localhost:3024`
- `OPENROUTER_API_KEY` — optional; import and job analysis fall back to heuristics without it

Then:

```bash
bun run db:migrate
```

## Scripts

```bash
bun run check        # biome lint + format
bunx tsc --noEmit
bun run test
```

## Architecture

TanStack Start (file-based routes, server functions) with Drizzle/Postgres. The profile is the source of truth. An application stores a posting, a brief, and a compiled draft; every draft line cites a confirmed fact. Layout, typeface, and section order are independent axes. One pagination engine drives the preview and the PDF, so line breaks match.

Design notes live in [`docs/design/`](docs/design/).
