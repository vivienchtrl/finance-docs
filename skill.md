---
name: economic-knowledge-engine-api
description: Query traceable company identity, financial statements, filings, FX rates, knowledge graphs and allowlisted text-to-query data from the Economic Knowledge Engine API.
license: MIT
compatibility: Any HTTPS client or agent runtime that can call REST or GraphQL.
metadata:
  author: Economic Knowledge Engine
  version: "1.0.0"
---

# Economic Knowledge Engine API

Use the API to read financial facts and provenance for listed companies. The public base URL is configured in the OpenAPI server entry when published. Examples use `API_BASE_URL`.

## Choose a surface

- REST `/api/*`: core resources for companies, statements, filings, FX, knowledge, axes, ask and probes.
- REST `/v1/*`: versioned nested company routes, compound profiles (`?include=`) and `POST /v1/batch`.
- GraphQL `GET|POST /v1/graphql`: read-only queries over companies, statements, filings, FX and knowledge. There is no mutation type.

## Authentication

- Anonymous: omit credentials. Limited to the latest annual year, empty breakdown and no mapping rules.
- Free: send a Supabase Auth JWT with `Authorization: Bearer $SUPABASE_JWT`.
- API: send `x-api-key: $API_KEY` or `Authorization: Bearer api_...`.

Never hardcode credentials. Treat `login_required` (401) and `payment_required` (402) as access limits, not missing data.

## Rules for factual answers

1. Treat missing or unknown values as `null`. Never replace them with 0 or an estimate.
2. In GraphQL, `Decimal` scalars are strings. Keep them as strings and do not convert them to floating point.
3. Preserve provenance fields such as `document_id`, `doc_type`, periods, units, `source` and `method`.
4. Use only allowlisted operations and filters. Never invent SQL, tables, columns, mappings or relationships.
5. Cite the endpoint path and API version (`v1`) when reporting data.

## Common workflows

1. Resolve a company: `GET /api/companies?scheme=cik&value=...` or `GET /api/companies?q=...`. Follow HTTP `308` redirects for merged entities.
2. Read identity: `GET /api/companies/by-slug/{slug}` or `GET /v1/companies/{slug}`.
3. Read statements: `GET /api/statements?entityId=...&frequency=annual&slugs=revenue,net_income`. Use nested `/api/companies/{id}/{bs|pl|cf|eq|ps|count}` routes for fixed statements.
4. Read many sections at once: `GET /v1/companies/{slug}?include=statements,ratios,equity,filings`.
5. Read independent resources in one call: `POST /v1/batch` with 1 to 10 allowlisted `/api/*` GET paths.
6. Use GraphQL when you need selected nested fields in one query. Keep depth, complexity, aliases and resolver calls inside the documented limits.
7. Use `POST /api/ask` only for allowlisted natural-language queries over listed companies. Inspect `resolution`, `plan`, `data` and `provenance`, and choose a candidate explicitly when `resolution.status` is `candidates`.

## Limits and errors

- Defaults: 300 requests/minute (`anon`), 1,200 (`free`), 6,000 (`api`). Respect `Retry-After` on `429`.
- Public fiscal window: 2007 through 2025.
- REST errors use `{ "error": { "code", "message"? } }`.
- GraphQL errors use `{ "errors": [{ "message", "path"?, "extensions": { "code" } }] }` and may accompany partial `data`.

## Discovery

- REST contract: `/openapi.json` and `/.well-known/api-catalog`
- Docs index: `/llms.txt` and `/llms-full.txt`
- Docs MCP server: `/mcp`, discovery at `/.well-known/mcp`
- Full guides: REST reference tab and GraphQL reference tab on the documentation site
