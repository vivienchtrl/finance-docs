#!/usr/bin/env node
// Static checks for the Mintlify docs repository.
// Mintlify validates MDX, OpenAPI and links; this script adds SEO, navigation
// and generated-artifact guards that CI can run before mint validate.

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];
const warnings = [];

function err(message) {
  errors.push(message);
}

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    if (entry === ".git" || entry === "node_modules") continue;
    const p = join(dir, entry);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

function parseFrontmatter(text) {
  if (!text.startsWith("---\n")) return null;
  const end = text.indexOf("\n---", 4);
  if (end === -1) return null;
  const block = text.slice(4, end);
  const data = {};
  for (const line of block.split("\n")) {
    const match = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
    if (!match) continue;
    let value = match[2].trim();
    if (value.startsWith('"') && value.endsWith('"')) {
      try {
        value = JSON.parse(value);
      } catch {
        value = value.slice(1, -1);
      }
    } else if (value.startsWith("'") && value.endsWith("'")) {
      value = value.slice(1, -1);
    }
    data[match[1]] = value;
  }
  return data;
}

function collectPages(node, inPages = false, out = []) {
  if (typeof node === "string") {
    if (!inPages) return out;
    const s = node.trim();
    if (!s) return out;
    if (s.startsWith("QUERY ") || s.startsWith("TYPE ") || s.startsWith("MUTATION ")) return out;
    if (s.startsWith("http://") || s.startsWith("https://")) return out;
    out.push(s.replace(/\.mdx$/, ""));
    return out;
  }
  if (Array.isArray(node)) {
    for (const item of node) collectPages(item, inPages, out);
    return out;
  }
  if (node && typeof node === "object") {
    for (const [key, value] of Object.entries(node)) {
      if (key === "pages") collectPages(value, true, out);
      else if (
        ["groups", "tabs", "anchors", "dropdowns", "languages", "versions", "products", "menu", "global"].includes(key)
      ) {
        collectPages(value, false, out);
      } else if (value && typeof value === "object") {
        collectPages(value, false, out);
      }
    }
  }
  return out;
}

function normalizeRouteList(pages) {
  return pages.map((p) => (p === "api-reference" ? p : p));
}

// ---------------------------------------------------------------- docs.json
const docsJsonPath = join(ROOT, "docs.json");
if (!existsSync(docsJsonPath)) {
  err("docs.json is missing");
} else {
  let docs;
  try {
    docs = JSON.parse(readFileSync(docsJsonPath, "utf8"));
  } catch (e) {
    err(`docs.json is not valid JSON: ${String(e)}`);
  }
  if (docs) {
    if (!docs.name) err("docs.json: name is required");
    if (!docs.description || docs.description.length < 60) {
      err("docs.json: description should explain the site in at least 60 characters");
    }
    const navPages = normalizeRouteList(collectPages(docs.navigation, false));
    if (navPages.length === 0) err("docs.json: no navigation pages found");
    for (const page of navPages) {
      const file = join(ROOT, `${page}.mdx`);
      if (!existsSync(file)) err(`NAV_MISSING_FILE\t${page}.mdx`);
    }
    if (!docs.seo || docs.seo.indexing !== "navigable") {
      err("docs.json: seo.indexing should be navigable");
    }
    if (!docs.seo?.organization?.name) {
      err("docs.json: seo.organization.name is missing");
    }
    if (!docs.markdown || typeof docs.markdown.instructions === "undefined") {
      err("docs.json: markdown.instructions should describe agent rules");
    }
    if (docs.seo?.metatags?.robots?.includes("noindex")) {
      err("docs.json: global robots noindex is forbidden for public API docs");
    }
  }
}

// ------------------------------------------------------------------ openapi
const openapiPath = join(ROOT, "openapi.json");
if (!existsSync(openapiPath)) {
  err("openapi.json is missing; run pnpm api-docs:sync from the source repository");
} else {
  try {
    const spec = JSON.parse(readFileSync(openapiPath, "utf8"));
    if (!String(spec.openapi ?? "").startsWith("3.1")) err("openapi.json: expected OpenAPI 3.1");
    if (!spec.paths || Object.keys(spec.paths).length === 0) err("openapi.json: no paths");
    if (!Array.isArray(spec.servers) || spec.servers.length === 0) err("openapi.json: servers missing");
    if (!spec.components?.securitySchemes) err("openapi.json: securitySchemes missing");
  } catch (e) {
    err(`openapi.json is invalid: ${String(e)}`);
  }
}

// ------------------------------------------------------------------ graphql
const sdlPath = join(ROOT, "schema.graphql");
if (!existsSync(sdlPath)) {
  err("schema.graphql is missing; run pnpm api-docs:sync from the source repository");
} else {
  const sdl = readFileSync(sdlPath, "utf8");
  if (!/type\s+Query\s*\{/.test(sdl)) err("schema.graphql: Query type missing");
  if (/^\s*type\s+Mutation\b/m.test(sdl)) err("schema.graphql: Mutation type is forbidden (read-only pilot)");
}

// --------------------------------------------------------------------- skill
const skillPath = join(ROOT, "skill.md");
if (!existsSync(skillPath)) {
  err("skill.md is missing");
} else if (!parseFrontmatter(readFileSync(skillPath, "utf8"))) {
  err("skill.md: YAML frontmatter is required");
}

// ---------------------------------------------------------------------- MDX
const mdxFiles = walk(ROOT).filter((f) => f.endsWith(".mdx"));
const titles = new Map();
const descriptions = new Map();
const placeholders = [
  "Mintlify Starter Kit",
  "Welcome to your project",
  "Write a short description of your product here",
  "Describe how someone begins using your product",
  "your-package",
  "Welcome to Mintlify",
];
for (const file of mdxFiles) {
  const rel = relative(ROOT, file);
  const text = readFileSync(file, "utf8");
  const fm = parseFrontmatter(text);
  if (!fm) {
    err(`MDX_NO_FRONTMATTER\t${rel}`);
    continue;
  }
  if (!fm.title) err(`MDX_NO_TITLE\t${rel}`);
  if (!fm.description) err(`MDX_NO_DESCRIPTION\t${rel}`);
  if (fm.title) {
    if (String(fm.title).length > 70) warnings.push(`MDX_TITLE_LONG\t${rel}: ${fm.title}`);
    if (titles.has(fm.title)) err(`MDX_DUP_TITLE\t${rel} duplicates ${titles.get(fm.title)}`);
    else titles.set(fm.title, rel);
  }
  if (fm.description) {
    if (String(fm.description).length > 180) {
      warnings.push(`MDX_DESC_LONG\t${rel}: ${String(fm.description).length} chars`);
    }
    if (descriptions.has(fm.description)) {
      err(`MDX_DUP_DESCRIPTION\t${rel} duplicates ${descriptions.get(fm.description)}`);
    } else descriptions.set(fm.description, rel);
  }
  if (fm.noindex === "true") err(`MDX_NOINDEX\t${rel}: public docs pages must stay indexable`);
  if (!text.includes("\n") || text.trim().split("\n").length < 12) {
    warnings.push(`MDX_THIN\t${rel}: page body looks short`);
  }
  for (const token of placeholders) {
    if (text.includes(token)) err(`MDX_PLACEHOLDER\t${rel}: contains "${token}"`);
  }
  if (/\b(client_[A-Za-z0-9]{10,}|sk-[A-Za-z0-9]{20,})\b/.test(text)) {
    err(`MDX_SECRET_LIKE\t${rel}: possible secret value`);
  }
}

for (const w of warnings) console.warn(`WARN ${w}`);
if (errors.length > 0) {
  console.error(`Docs check failed (${errors.length}):`);
  for (const e of errors) console.error(`  ${e}`);
  process.exit(1);
}
console.log(
  `Docs check OK: ${mdxFiles.length} MDX pages, ${titles.size} unique titles, openapi.json + schema.graphql present`,
);
