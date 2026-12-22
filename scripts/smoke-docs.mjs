#!/usr/bin/env node
// Live smoke test for the published Mintlify docs site.
// Usage: node scripts/smoke-docs.mjs https://your-docs-domain

import { readFileSync } from "node:fs";

const base = (process.argv[2] ?? process.env.DOCS_URL ?? "").replace(/\/+$/, "");
if (!base) {
  console.error("Usage: node scripts/smoke-docs.mjs <docs-base-url> (or DOCS_URL)");
  process.exit(2);
}

const failures = [];
const checks = [];

function check(name, ok, detail = "") {
  checks.push({ name, ok, detail });
  if (!ok) failures.push(`${name}${detail ? `: ${detail}` : ""}`);
}

async function request(path, init = {}) {
  const res = await fetch(`${base}${path}`, {
    redirect: "follow",
    ...init,
  });
  const body = await res.text();
  return { res, body };
}

try {
  // HTML metadata and structured data.
  const home = await request("/");
  check("home: 200", home.res.status === 200, `status ${home.res.status}`);
  const title = /<title>([^<]*)<\/title>/i.exec(home.body)?.[1] ?? "";
  const description =
    /<meta[^>]+name="description"[^>]+content="([^"]*)"/i.exec(home.body)?.[1] ?? "";
  check("home: title present", title.length > 0 && title.length <= 90, title);
  check(
    "home: title not duplicated",
    !/^(.+?) - \1$/.test(title),
    title,
  );
  check("home: description present", description.length >= 60, `${description.length} chars`);
  check(
    "home: canonical present",
    /rel="canonical"/i.test(home.body),
  );
  for (const type of ["Organization", "WebSite", "WebPage", "TechArticle"]) {
    check(`home: JSON-LD ${type}`, home.body.includes(`"@type":"${type}"`) || home.body.includes(`"@type": "${type}"`));
  }

  // Core discovery files.
  const discovery = [
    ["/robots.txt", "Content-Signal"],
    ["/sitemap.xml", "/api-reference/"],
    ["/llms.txt", "Agent Instructions"],
    ["/.well-known/llms.txt", "Agent Instructions"],
    ["/llms-full.txt", "Quickstart"],
    ["/skill.md", "economic-knowledge-engine-api"],
    ["/openapi.json", '"openapi": "3.1.0"'],
    ["/.well-known/api-catalog", "linkset"],
    ["/.well-known/mcp", '"transport":"http"'],
    ["/.well-known/mcp/server-card.json", '"tools"'],
    ["/.well-known/agent-card.json", '"protocolVersion"'],
    ["/.well-known/agent-skills/index.json", '"skills"'],
  ];
  for (const [path, marker] of discovery) {
    const r = await request(path);
    check(`${path}: 200`, r.res.status === 200, `status ${r.res.status}`);
    check(`${path}: content`, r.body.includes(marker));
  }

  const robots = await request("/robots.txt");
  check("robots: AI crawlers allowed", !/^Disallow:\s*\/\s*$/m.test(robots.body) && robots.body.includes("Content-Signal"));

  const sitemap = await request("/sitemap.xml");
  const locCount = (sitemap.body.match(/<loc>/g) ?? []).length;
  check("sitemap: has REST and GraphQL pages", locCount >= 60 && sitemap.body.includes("/api/graphql/"));

  const openapi = JSON.parse((await request("/openapi.json")).body);
  check("openapi: 3.1", String(openapi.openapi).startsWith("3.1"));
  check("openapi: servers present", Array.isArray(openapi.servers) && openapi.servers.length > 0);
  check(
    "openapi: paths present",
    Object.keys(openapi.paths ?? {}).length >= 60,
    `${Object.keys(openapi.paths ?? {}).length} paths`,
  );

  // Markdown negotiation.
  const md = await request("/quickstart.md");
  check("markdown: .md content type", (md.res.headers.get("content-type") ?? "").includes("text/markdown"));
  check("markdown: .md noindex", (md.res.headers.get("x-robots-tag") ?? "").includes("noindex"));
  const acceptMd = await request("/quickstart", { headers: { Accept: "text/markdown" } });
  check(
    "markdown: Accept negotiation",
    (acceptMd.res.headers.get("content-type") ?? "").includes("text/markdown") &&
      acceptMd.body.includes("#") === true,
  );

  // GraphQL generated reference page.
  const gql = await request("/api/graphql/queries/company");
  check("graphql: generated company page", gql.res.status === 200, `status ${gql.res.status}`);

  // Docs MCP initialize handshake.
  const mcp = await request("/mcp", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-03-26",
        capabilities: {},
        clientInfo: { name: "smoke-docs", version: "1.0" },
      },
    }),
  });
  check(
    "docs MCP: initialize",
    mcp.res.status === 200 && /serverInfo|protocolVersion/.test(mcp.body),
    `status ${mcp.res.status}`,
  );
} catch (error) {
  failures.push(`smoke crashed: ${String(error)}`);
}

for (const c of checks) {
  console.log(`${c.ok ? "OK  " : "FAIL"} ${c.name}${!c.ok && c.detail ? ` (${c.detail})` : ""}`);
}
if (failures.length > 0) {
  console.error(`\nSmoke test failed (${failures.length}):`);
  for (const f of failures) console.error(`  ${f}`);
  process.exit(1);
}
console.log(`\nSmoke test OK: ${checks.length} checks passed for ${base}`);
