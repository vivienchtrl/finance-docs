# Economic Knowledge Engine API docs

Mintlify documentation site for the Economic Knowledge Engine REST and GraphQL APIs.

## Source of truth

The API code and contracts live in the source repository:

- Routes: `apps/edge/src/`
- Shared Zod contracts: `packages/shared/src/contracts/`
- GraphQL SDL: `packages/shared/src/contracts/graphql/schema.ts`

This repository contains the published documentation, including generated artifacts:

- `openapi.json`: generated from the Hono route manifest and Zod contracts
- `schema.graphql`: generated from `GRAPHQL_SCHEMA_SDL`

Do not edit `openapi.json` or `schema.graphql` by hand. Regenerate them from the source repository:

```bash
# From the source repository root
API_DOCS_DIR=../finance-docs pnpm api-docs:sync
API_DOCS_DIR=../finance-docs pnpm api-docs:check
```

## Local development

Requires Node.js 22.20 or newer.

```bash
npm i -g mint
mint dev
```

Preview runs at `http://localhost:3000`.

## Checks

```bash
node scripts/check-docs.mjs
mint validate
mint broken-links --check-anchors --check-redirects --check-snippets
mint a11y
mint format
```

CI runs the same checks on pushes and pull requests. After a deployment, run
the live smoke test against the published URL:

```bash
node scripts/smoke-docs.mjs https://your-docs-domain
```

A scheduled GitHub Actions workflow also runs the smoke test weekly and on
manual dispatch.

## Publishing

The `main` branch is connected to the Mintlify deployment. Merging a pull request to `main` publishes automatically. Use the Mintlify Admin MCP server for editor flows and check deployment status after publishing.

## Configuration notes

- The public API base URL is not configured yet. The OpenAPI server entry is a placeholder and the interactive playground stays hidden until the real URL is set.
- No custom domain is configured yet. Add `seo.metatags.canonical` and submit `sitemap.xml` after attaching the final docs domain.
- Site content is written in English.
