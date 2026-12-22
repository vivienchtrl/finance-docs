# Documentation project instructions

## About this project

- This is the public API documentation site for the Economic Knowledge Engine, built on Mintlify.
- Pages are English MDX files with YAML frontmatter in `docs.json` navigation.
- Configuration lives in `docs.json`.
- `openapi.json` and `schema.graphql` are generated from the source repository contracts. Never edit them by hand.
- The source repository keeps contracts in `packages/shared/src/contracts/` and routes in `apps/edge/src/`.

## Terminology

- Use "company" for an entity with a published company profile.
- Use "statement points" for financial statement rows.
- Use "filing" for legal source documents.
- Use "tier" for `anon`, `free` and `api` access levels.
- Use "Decimal" for the GraphQL scalar that serializes amounts and ratios as strings.
- Use "public window" for fiscal years 2007 through 2025.

## Style preferences

- Write in English, active voice and second person ("you").
- Keep sentences concise, one idea per sentence.
- Use sentence case for headings.
- Code formatting for file names, commands, paths, parameters and values.
- Do not use em dashes or en dashes as punctuation.
- Every page needs a unique `title` and `description`; add `keywords` on important guides.

## Content boundaries

- Document only public REST and GraphQL endpoints. Do not document internal database tables, credentials or deployment secrets.
- Missing values are `null`, never `0` or an estimate.
- Do not invent financial examples presented as real facts; label illustrative values when needed.
- GraphQL is read-only: never document mutations or subscriptions.
- Do not hardcode a public API base URL or docs domain until they are configured by the site owner.

## Checks

Run locally before pushing:

```bash
node scripts/check-docs.mjs
mint validate
mint broken-links --check-anchors --check-redirects --check-snippets
mint a11y
mint format
node scripts/smoke-docs.mjs https://scanno.mintlify.app
```

The generated files come from the source repository:

```bash
API_DOCS_DIR=../finance-docs pnpm api-docs:sync
API_DOCS_DIR=../finance-docs pnpm api-docs:check
```
